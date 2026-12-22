import "server-only";

import { createHash, randomUUID } from "node:crypto";
import {
  MAX_RESUME_FILE_SIZE_BYTES,
  RESUME_PROFILE_SCHEMA_VERSION,
  type ResumeProfile,
} from "@/features/resumes/contracts";
import {
  completeResumeUpload,
  createResumeUploadIntent,
  deleteResumeWithFilesForOwner,
  getResumeVersionForOwner,
  markResumeParseFailed,
  markResumeUploadFailed,
  saveParsedResumeProfile,
  saveUserResumeProfile,
  type StartResumeUploadInput,
  updateProcessingStorageKey,
} from "@/features/resumes/server/repository";
import {
  ResumeFileValidationError,
  sanitizeResumeFileName,
  validateResumeDocument,
} from "@/features/resumes/server/file-validation";
import {
  normalizeResumeProfile,
  extractResumeText,
  ResumeParseError,
} from "@/features/resumes/server/parser";
import {
  StorageNotConfiguredError,
  StorageObjectNotFoundError,
  type PrivateObjectStorage,
} from "@/server/storage/object-storage";
import { getPrivateObjectStorage } from "@/server/storage/s3-private-storage";
import { logger } from "@/server/observability/logger";

export class ResumeServiceError extends Error {
  constructor(
    readonly code:
      | "invalid_request"
      | "not_found"
      | "upload_conflict"
      | "upload_rejected"
      | "upload_limit"
      | "storage_unavailable"
      | "resume_parse_failed",
    readonly status: 400 | 404 | 409 | 422 | 429 | 503,
  ) {
    super(code);
    this.name = "ResumeServiceError";
  }
}

const UPLOAD_URL_TTL_SECONDS = 5 * 60;
const DOWNLOAD_URL_TTL_SECONDS = 60;

export async function startResumeUpload(
  ownerId: string,
  input: StartResumeUploadInput,
) {
  const storage = getStorage();
  const versionId = randomUUID();
  const storageKey = `staging/${versionId}/${randomUUID()}`;
  const sanitizedInput = {
    ...input,
    fileName: sanitizeResumeFileName(input.fileName),
  };
  const upload = await createResumeUploadIntent(
    ownerId,
    sanitizedInput,
    versionId,
    storageKey,
  );
  if (!upload) throw new ResumeServiceError("not_found", 404);
  if ("error" in upload) throw new ResumeServiceError("upload_limit", 429);

  try {
    const uploadUrl = await storage.createUploadUrl({
      key: storageKey,
      contentType: input.contentType,
      contentLength: input.fileSizeBytes,
      expiresInSeconds: UPLOAD_URL_TTL_SECONDS,
    });
    return {
      ...upload,
      uploadUrl,
      expiresInSeconds: UPLOAD_URL_TTL_SECONDS,
    };
  } catch {
    await markResumeUploadFailed(
      ownerId,
      versionId,
      storageKey,
      "storage_unavailable",
    );
    throw new ResumeServiceError("storage_unavailable", 503);
  }
}

export async function finalizeResumeUpload(ownerId: string, versionId: string) {
  const storage = getStorage();
  const version = await getResumeVersionForOwner(ownerId, versionId);
  if (!version) throw new ResumeServiceError("not_found", 404);
  if (version.uploadStatus === "ready") {
    return {
      versionId,
      uploadStatus: version.uploadStatus,
      parseStatus: version.parseStatus,
      parseErrorCode: version.parseErrorCode,
    };
  }
  if (version.uploadStatus === "failed") {
    throw new ResumeServiceError("upload_conflict", 409);
  }

  let processingKey = version.storageKey;
  if (processingKey.startsWith("staging/")) {
    const newProcessingKey = `processing/${versionId}/${randomUUID()}`;
    try {
      await storage.copy(processingKey, newProcessingKey);
    } catch {
      throw new ResumeServiceError("upload_rejected", 422);
    }

    const claimed = await updateProcessingStorageKey(
      ownerId,
      versionId,
      processingKey,
      newProcessingKey,
    );
    if (!claimed) {
      await safeDelete(storage, newProcessingKey);
      const latest = await getResumeVersionForOwner(ownerId, versionId);
      if (latest?.uploadStatus === "ready") {
        return {
          versionId,
          uploadStatus: latest.uploadStatus,
          parseStatus: latest.parseStatus,
          parseErrorCode: latest.parseErrorCode,
        };
      }
      throw new ResumeServiceError("upload_conflict", 409);
    }

    try {
      await storage.delete(processingKey);
    } catch {
      logger.warn("resume_upload_failed", { code: "unavailable" });
    }
    processingKey = newProcessingKey;
  } else if (!processingKey.startsWith("processing/")) {
    throw new ResumeServiceError("upload_conflict", 409);
  }

  const metadata = await storage.head(processingKey);
  if (
    !metadata ||
    metadata.contentLength === null ||
    metadata.contentLength < 1 ||
    metadata.contentLength > MAX_RESUME_FILE_SIZE_BYTES ||
    metadata.contentLength !== version.fileSizeBytes ||
    metadata.contentType !== version.contentType
  ) {
    await markResumeUploadFailed(
      ownerId,
      versionId,
      processingKey,
      "upload_metadata_invalid",
    );
    await safeDelete(storage, processingKey);
    throw new ResumeServiceError("upload_rejected", 422);
  }

  let bytes: Uint8Array;
  try {
    bytes = await storage.read(processingKey, MAX_RESUME_FILE_SIZE_BYTES);
  } catch (error) {
    if (!(error instanceof StorageObjectNotFoundError)) {
      logger.error("resume_upload_failed", { code: "unavailable" });
    }
    await markResumeUploadFailed(
      ownerId,
      versionId,
      processingKey,
      "upload_read_failed",
    );
    throw new ResumeServiceError("upload_rejected", 422);
  }

  try {
    await validateResumeDocument(bytes, version.contentType);
  } catch (error) {
    const code =
      error instanceof ResumeFileValidationError
        ? error.code
        : "invalid_file_signature";
    await markResumeUploadFailed(ownerId, versionId, processingKey, code);
    await safeDelete(storage, processingKey);
    throw new ResumeServiceError("upload_rejected", 422);
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  let extractedText: string | null = null;
  let profile: ResumeProfile | null = null;
  let parseErrorCode: string | null = null;
  try {
    extractedText = await extractResumeText(bytes, version.contentType);
    profile = normalizeResumeProfile(extractedText);
  } catch (error) {
    parseErrorCode =
      error instanceof ResumeParseError ? error.code : "malformed_document";
    logger.warn("resume_parse_failed", {
      code:
        parseErrorCode === "resource_limit" ? "unavailable" : "invalid_output",
    });
  }

  const permanentKey = `resumes/${versionId}/${randomUUID()}`;
  try {
    await storage.copy(processingKey, permanentKey);
  } catch {
    logger.error("resume_upload_failed", { code: "unavailable" });
    throw new ResumeServiceError("storage_unavailable", 503);
  }

  try {
    const saved = await completeResumeUpload(ownerId, {
      versionId,
      processingKey,
      permanentKey,
      fileSizeBytes: bytes.byteLength,
      sha256,
      extractedText,
      profile,
      parseErrorCode,
    });
    if (!saved) {
      await safeDelete(storage, permanentKey);
      const latest = await getResumeVersionForOwner(ownerId, versionId);
      if (latest?.uploadStatus === "ready") {
        return {
          versionId,
          uploadStatus: latest.uploadStatus,
          parseStatus: latest.parseStatus,
          parseErrorCode: latest.parseErrorCode,
        };
      }
      throw new ResumeServiceError("upload_conflict", 409);
    }

    await safeDelete(storage, processingKey);
    return {
      versionId,
      uploadStatus: "ready" as const,
      parseStatus: profile ? ("ready" as const) : ("failed" as const),
      parseErrorCode,
    };
  } catch (error) {
    if (error instanceof ResumeServiceError) throw error;
    await safeDelete(storage, permanentKey);
    throw new ResumeServiceError("storage_unavailable", 503);
  }
}

export async function retryResumeParsing(ownerId: string, versionId: string) {
  const storage = getStorage();
  const version = await getResumeVersionForOwner(ownerId, versionId);
  if (!version) throw new ResumeServiceError("not_found", 404);
  if (version.uploadStatus !== "ready") {
    throw new ResumeServiceError("upload_conflict", 409);
  }

  try {
    const bytes = await storage.read(
      version.storageKey,
      MAX_RESUME_FILE_SIZE_BYTES,
    );
    await validateResumeDocument(bytes, version.contentType);
    const extractedText = await extractResumeText(bytes, version.contentType);
    const profile = normalizeResumeProfile(extractedText);
    const saved = await saveParsedResumeProfile(
      ownerId,
      versionId,
      extractedText,
      profile,
    );
    if (!saved) throw new ResumeServiceError("not_found", 404);
    return { versionId, parseStatus: "ready" as const };
  } catch (error) {
    const code =
      error instanceof ResumeParseError ||
      error instanceof ResumeFileValidationError
        ? error.code
        : "malformed_document";
    await markResumeParseFailed(ownerId, versionId, code);
    if (error instanceof ResumeServiceError) throw error;
    throw new ResumeServiceError("resume_parse_failed", 422);
  }
}

export async function cancelResumeUpload(ownerId: string, versionId: string) {
  const storage = getStorage();
  const version = await getResumeVersionForOwner(ownerId, versionId);
  if (!version) throw new ResumeServiceError("not_found", 404);
  if (version.uploadStatus !== "pending") {
    throw new ResumeServiceError("upload_conflict", 409);
  }

  const canceled = await markResumeUploadFailed(
    ownerId,
    versionId,
    version.storageKey,
    "upload_cancelled",
  );
  if (!canceled) throw new ResumeServiceError("upload_conflict", 409);
  await safeDelete(storage, version.storageKey);
}

export async function createResumeDownloadUrl(
  ownerId: string,
  versionId: string,
) {
  const version = await getResumeVersionForOwner(ownerId, versionId);
  if (!version || version.uploadStatus !== "ready") {
    throw new ResumeServiceError("not_found", 404);
  }
  return getStorage().createDownloadUrl({
    key: version.storageKey,
    expiresInSeconds: DOWNLOAD_URL_TTL_SECONDS,
  });
}

export async function saveReviewedResumeProfile(
  ownerId: string,
  versionId: string,
  profile: ResumeProfile,
) {
  const saved = await saveUserResumeProfile(ownerId, versionId, profile);
  if (!saved) throw new ResumeServiceError("not_found", 404);
  return { versionId, schemaVersion: RESUME_PROFILE_SCHEMA_VERSION };
}

export async function deleteResumeForOwner(ownerId: string, resumeId: string) {
  const storage = getStorage();
  const deleted = await deleteResumeWithFilesForOwner(
    ownerId,
    resumeId,
    async (keys) => {
      await Promise.all(keys.map((key) => storage.delete(key)));
    },
  );
  if (!deleted) throw new ResumeServiceError("not_found", 404);
}

function getStorage(): PrivateObjectStorage {
  try {
    return getPrivateObjectStorage();
  } catch (error) {
    if (error instanceof StorageNotConfiguredError) {
      throw new ResumeServiceError("storage_unavailable", 503);
    }
    throw new ResumeServiceError("storage_unavailable", 503);
  }
}

async function safeDelete(storage: PrivateObjectStorage, key: string) {
  try {
    await storage.delete(key);
  } catch {
    logger.warn("resume_upload_failed", { code: "unavailable" });
  }
}
