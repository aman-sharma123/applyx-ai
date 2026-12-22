import "server-only";

import { and, desc, eq, gt, inArray, max } from "drizzle-orm";
import {
  applications,
  resumeProfileRevisions,
  resumeVersions,
  resumes,
} from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";
import {
  resumeProfileSchema,
  type ResumeProfile,
  type startResumeUploadSchema,
} from "@/features/resumes/contracts";
import type { z } from "zod";

export type StartResumeUploadInput = z.infer<typeof startResumeUploadSchema>;

export type ResumeVersionRecord = {
  id: string;
  userId: string;
  resumeId: string;
  versionNumber: number;
  storageKey: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  sha256: string;
  uploadStatus: "pending" | "ready" | "failed";
  parseStatus: "pending" | "ready" | "failed";
  parseErrorCode: string | null;
  extractedText: string | null;
  parsedProfile: ResumeProfile | null;
};

export async function listResumesForOwner(ownerId: string) {
  const database = getDatabase();
  const resumeRows = await database
    .select({
      id: resumes.id,
      title: resumes.title,
      createdAt: resumes.createdAt,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(eq(resumes.userId, ownerId))
    .orderBy(desc(resumes.updatedAt));

  if (resumeRows.length === 0) return [];
  const resumeIds = resumeRows.map((resume) => resume.id);
  const versionRows = await database
    .select({
      id: resumeVersions.id,
      resumeId: resumeVersions.resumeId,
      versionNumber: resumeVersions.versionNumber,
      fileName: resumeVersions.fileName,
      contentType: resumeVersions.contentType,
      fileSizeBytes: resumeVersions.fileSizeBytes,
      uploadStatus: resumeVersions.uploadStatus,
      parseStatus: resumeVersions.parseStatus,
      parseErrorCode: resumeVersions.parseErrorCode,
      createdAt: resumeVersions.createdAt,
    })
    .from(resumeVersions)
    .where(
      and(
        eq(resumeVersions.userId, ownerId),
        inArray(resumeVersions.resumeId, resumeIds),
      ),
    )
    .orderBy(desc(resumeVersions.versionNumber));

  const versionIds = versionRows.map((version) => version.id);
  const profileRows =
    versionIds.length === 0
      ? []
      : await database
          .select({
            id: resumeProfileRevisions.id,
            resumeVersionId: resumeProfileRevisions.resumeVersionId,
            revisionNumber: resumeProfileRevisions.revisionNumber,
            source: resumeProfileRevisions.source,
            profile: resumeProfileRevisions.profile,
            reviewedAt: resumeProfileRevisions.reviewedAt,
          })
          .from(resumeProfileRevisions)
          .where(
            and(
              eq(resumeProfileRevisions.userId, ownerId),
              inArray(resumeProfileRevisions.resumeVersionId, versionIds),
            ),
          )
          .orderBy(desc(resumeProfileRevisions.revisionNumber));

  const latestProfiles = new Map<
    string,
    {
      id: string;
      revisionNumber: number;
      source: "parser" | "user_edit";
      profile: ResumeProfile | null;
      reviewedAt: Date | null;
    }
  >();
  for (const revision of profileRows) {
    if (latestProfiles.has(revision.resumeVersionId)) continue;
    const parsed = resumeProfileSchema.safeParse(revision.profile);
    latestProfiles.set(revision.resumeVersionId, {
      id: revision.id,
      revisionNumber: revision.revisionNumber,
      source: revision.source,
      profile: parsed.success ? parsed.data : null,
      reviewedAt: revision.reviewedAt,
    });
  }

  const versionsByResume = new Map<string, typeof versionRows>();
  for (const version of versionRows) {
    const versions = versionsByResume.get(version.resumeId) ?? [];
    versions.push(version);
    versionsByResume.set(version.resumeId, versions);
  }

  return resumeRows.map((resume) => ({
    ...resume,
    versions: (versionsByResume.get(resume.id) ?? []).map((version) => ({
      ...version,
      latestProfile: latestProfiles.get(version.id) ?? null,
    })),
  }));
}

export async function createResumeUploadIntent(
  ownerId: string,
  input: StartResumeUploadInput,
  versionId: string,
  storageKey: string,
) {
  const database = getDatabase();
  return database.transaction(async (transaction) => {
    const recentPendingVersions = await transaction
      .select({ id: resumeVersions.id })
      .from(resumeVersions)
      .where(
        and(
          eq(resumeVersions.userId, ownerId),
          eq(resumeVersions.uploadStatus, "pending"),
          gt(resumeVersions.createdAt, new Date(Date.now() - 15 * 60 * 1_000)),
        ),
      )
      .limit(3);
    if (recentPendingVersions.length >= 3) {
      return { error: "too_many_pending" as const };
    }

    let resumeId = input.resumeId;
    let title = input.title;

    if (resumeId) {
      const [ownedResume] = await transaction
        .select({ id: resumes.id, title: resumes.title })
        .from(resumes)
        .where(and(eq(resumes.id, resumeId), eq(resumes.userId, ownerId)))
        .for("update")
        .limit(1);
      if (!ownedResume) return null;
      title = ownedResume.title;
    } else {
      resumeId = crypto.randomUUID();
      const [newResume] = await transaction
        .insert(resumes)
        .values({ id: resumeId, userId: ownerId, title: title! })
        .returning({ id: resumes.id, title: resumes.title });
      if (!newResume) throw new Error("Resume record could not be created.");
      title = newResume.title;
    }

    const [currentVersion] = await transaction
      .select({ value: max(resumeVersions.versionNumber) })
      .from(resumeVersions)
      .where(
        and(
          eq(resumeVersions.resumeId, resumeId),
          eq(resumeVersions.userId, ownerId),
        ),
      );
    const versionNumber = (currentVersion?.value ?? 0) + 1;

    await transaction.insert(resumeVersions).values({
      id: versionId,
      userId: ownerId,
      resumeId,
      versionNumber,
      storageKey,
      fileName: input.fileName,
      contentType: input.contentType,
      fileSizeBytes: input.fileSizeBytes,
      sha256: input.sha256.toLowerCase(),
      uploadStatus: "pending",
      parseStatus: "pending",
    });

    return {
      resumeId,
      resumeTitle: title,
      versionId,
      versionNumber,
      storageKey,
    };
  });
}

export async function getResumeVersionForOwner(
  ownerId: string,
  versionId: string,
): Promise<ResumeVersionRecord | null> {
  const database = getDatabase();
  const [row] = await database
    .select({
      id: resumeVersions.id,
      userId: resumeVersions.userId,
      resumeId: resumeVersions.resumeId,
      versionNumber: resumeVersions.versionNumber,
      storageKey: resumeVersions.storageKey,
      fileName: resumeVersions.fileName,
      contentType: resumeVersions.contentType,
      fileSizeBytes: resumeVersions.fileSizeBytes,
      sha256: resumeVersions.sha256,
      uploadStatus: resumeVersions.uploadStatus,
      parseStatus: resumeVersions.parseStatus,
      parseErrorCode: resumeVersions.parseErrorCode,
      extractedText: resumeVersions.extractedText,
      parsedProfile: resumeVersions.parsedProfile,
    })
    .from(resumeVersions)
    .where(
      and(eq(resumeVersions.id, versionId), eq(resumeVersions.userId, ownerId)),
    )
    .limit(1);

  if (!row) return null;
  const profile = resumeProfileSchema.safeParse(row.parsedProfile);
  return { ...row, parsedProfile: profile.success ? profile.data : null };
}

export async function updateProcessingStorageKey(
  ownerId: string,
  versionId: string,
  expectedKey: string,
  processingKey: string,
) {
  const [updated] = await getDatabase()
    .update(resumeVersions)
    .set({ storageKey: processingKey })
    .where(
      and(
        eq(resumeVersions.id, versionId),
        eq(resumeVersions.userId, ownerId),
        eq(resumeVersions.storageKey, expectedKey),
        eq(resumeVersions.uploadStatus, "pending"),
      ),
    )
    .returning({ id: resumeVersions.id });
  return Boolean(updated);
}

export async function markResumeUploadFailed(
  ownerId: string,
  versionId: string,
  expectedKey: string,
  errorCode: string,
) {
  const [updated] = await getDatabase()
    .update(resumeVersions)
    .set({
      uploadStatus: "failed",
      parseStatus: "failed",
      parseErrorCode: errorCode.slice(0, 80),
    })
    .where(
      and(
        eq(resumeVersions.id, versionId),
        eq(resumeVersions.userId, ownerId),
        eq(resumeVersions.storageKey, expectedKey),
        eq(resumeVersions.uploadStatus, "pending"),
      ),
    )
    .returning({ id: resumeVersions.id });
  return Boolean(updated);
}

export async function completeResumeUpload(
  ownerId: string,
  input: {
    versionId: string;
    processingKey: string;
    permanentKey: string;
    fileSizeBytes: number;
    sha256: string;
    extractedText: string | null;
    profile: ResumeProfile | null;
    parseErrorCode: string | null;
  },
) {
  const database = getDatabase();
  return database.transaction(async (transaction) => {
    const [current] = await transaction
      .select({
        id: resumeVersions.id,
        storageKey: resumeVersions.storageKey,
        uploadStatus: resumeVersions.uploadStatus,
      })
      .from(resumeVersions)
      .where(
        and(
          eq(resumeVersions.id, input.versionId),
          eq(resumeVersions.userId, ownerId),
        ),
      )
      .for("update")
      .limit(1);

    if (
      !current ||
      current.uploadStatus !== "pending" ||
      current.storageKey !== input.processingKey
    ) {
      return false;
    }

    await transaction
      .update(resumeVersions)
      .set({
        storageKey: input.permanentKey,
        fileSizeBytes: input.fileSizeBytes,
        sha256: input.sha256,
        uploadStatus: "ready",
        parseStatus: input.profile ? "ready" : "failed",
        parseErrorCode: input.parseErrorCode,
        extractedText: input.extractedText,
        parsedProfile: input.profile,
      })
      .where(
        and(
          eq(resumeVersions.id, input.versionId),
          eq(resumeVersions.userId, ownerId),
        ),
      );

    if (input.profile) {
      await transaction.insert(resumeProfileRevisions).values({
        userId: ownerId,
        resumeVersionId: input.versionId,
        revisionNumber: 1,
        schemaVersion: "resume-profile-v1",
        source: "parser",
        profile: input.profile,
      });
    }

    return true;
  });
}

export async function saveParsedResumeProfile(
  ownerId: string,
  versionId: string,
  extractedText: string,
  profile: ResumeProfile,
) {
  const database = getDatabase();
  return database.transaction(async (transaction) => {
    const [version] = await transaction
      .select({
        id: resumeVersions.id,
        uploadStatus: resumeVersions.uploadStatus,
      })
      .from(resumeVersions)
      .where(
        and(
          eq(resumeVersions.id, versionId),
          eq(resumeVersions.userId, ownerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!version || version.uploadStatus !== "ready") return false;

    const [currentRevision] = await transaction
      .select({ value: max(resumeProfileRevisions.revisionNumber) })
      .from(resumeProfileRevisions)
      .where(
        and(
          eq(resumeProfileRevisions.userId, ownerId),
          eq(resumeProfileRevisions.resumeVersionId, versionId),
        ),
      );
    const revisionNumber = (currentRevision?.value ?? 0) + 1;

    await transaction.insert(resumeProfileRevisions).values({
      userId: ownerId,
      resumeVersionId: versionId,
      revisionNumber,
      schemaVersion: "resume-profile-v1",
      source: "parser",
      profile,
    });
    await transaction
      .update(resumeVersions)
      .set({
        extractedText,
        parsedProfile: profile,
        parseStatus: "ready",
        parseErrorCode: null,
      })
      .where(
        and(
          eq(resumeVersions.id, versionId),
          eq(resumeVersions.userId, ownerId),
        ),
      );
    return true;
  });
}

export async function markResumeParseFailed(
  ownerId: string,
  versionId: string,
  errorCode: string,
) {
  await getDatabase()
    .update(resumeVersions)
    .set({ parseStatus: "failed", parseErrorCode: errorCode.slice(0, 80) })
    .where(
      and(
        eq(resumeVersions.id, versionId),
        eq(resumeVersions.userId, ownerId),
        eq(resumeVersions.uploadStatus, "ready"),
      ),
    );
}

export async function saveUserResumeProfile(
  ownerId: string,
  versionId: string,
  profile: ResumeProfile,
) {
  const database = getDatabase();
  return database.transaction(async (transaction) => {
    const [version] = await transaction
      .select({
        id: resumeVersions.id,
        uploadStatus: resumeVersions.uploadStatus,
      })
      .from(resumeVersions)
      .where(
        and(
          eq(resumeVersions.id, versionId),
          eq(resumeVersions.userId, ownerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!version || version.uploadStatus !== "ready") return false;

    const [currentRevision] = await transaction
      .select({ value: max(resumeProfileRevisions.revisionNumber) })
      .from(resumeProfileRevisions)
      .where(
        and(
          eq(resumeProfileRevisions.userId, ownerId),
          eq(resumeProfileRevisions.resumeVersionId, versionId),
        ),
      );
    const revisionNumber = (currentRevision?.value ?? 0) + 1;

    await transaction.insert(resumeProfileRevisions).values({
      userId: ownerId,
      resumeVersionId: versionId,
      revisionNumber,
      schemaVersion: "resume-profile-v1",
      source: "user_edit",
      profile,
      reviewedAt: new Date(),
    });
    await transaction
      .update(resumeVersions)
      .set({ parsedProfile: profile })
      .where(
        and(
          eq(resumeVersions.id, versionId),
          eq(resumeVersions.userId, ownerId),
        ),
      );
    return true;
  });
}

export async function deleteResumeWithFilesForOwner(
  ownerId: string,
  resumeId: string,
  deleteStoredObjects: (keys: string[]) => Promise<void>,
) {
  const database = getDatabase();
  return database.transaction(async (transaction) => {
    const [ownedResume] = await transaction
      .select({ id: resumes.id })
      .from(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, ownerId)))
      .for("update")
      .limit(1);
    if (!ownedResume) return false;

    const versionRows = await transaction
      .select({ id: resumeVersions.id, storageKey: resumeVersions.storageKey })
      .from(resumeVersions)
      .where(
        and(
          eq(resumeVersions.resumeId, resumeId),
          eq(resumeVersions.userId, ownerId),
        ),
      )
      .for("update");
    const versionIds = versionRows.map((version) => version.id);
    await deleteStoredObjects(versionRows.map((version) => version.storageKey));

    if (versionIds.length > 0) {
      await transaction
        .update(applications)
        .set({ resumeVersionId: null })
        .where(
          and(
            eq(applications.userId, ownerId),
            inArray(applications.resumeVersionId, versionIds),
          ),
        );
    }

    const [deleted] = await transaction
      .delete(resumes)
      .where(and(eq(resumes.id, resumeId), eq(resumes.userId, ownerId)))
      .returning({ id: resumes.id });
    return Boolean(deleted);
  });
}
