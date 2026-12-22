import "server-only";

import * as yauzl from "yauzl";
import {
  MAX_RESUME_FILE_SIZE_BYTES,
  resumeFileTypes,
} from "@/features/resumes/contracts";

const MAX_DOCX_ENTRIES = 500;
const MAX_DOCX_UNCOMPRESSED_BYTES = 30 * 1024 * 1024;
const MAX_DOCX_SINGLE_ENTRY_BYTES = 20 * 1024 * 1024;

export type ResumeFileErrorCode =
  | "invalid_file_type"
  | "invalid_file_signature"
  | "invalid_docx_archive"
  | "document_too_large"
  | "archive_resource_limit";

export class ResumeFileValidationError extends Error {
  constructor(readonly code: ResumeFileErrorCode) {
    super(code);
    this.name = "ResumeFileValidationError";
  }
}

export function sanitizeResumeFileName(fileName: string): string {
  const withoutPath = fileName.replaceAll("\\", "/").split("/").at(-1) ?? "";
  const cleaned = withoutPath
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .slice(0, 255);

  return cleaned || "resume";
}

export async function validateResumeDocument(
  bytes: Uint8Array,
  contentType: string,
): Promise<void> {
  if (bytes.byteLength > MAX_RESUME_FILE_SIZE_BYTES) {
    throw new ResumeFileValidationError("document_too_large");
  }
  if (bytes.byteLength < 4) {
    throw new ResumeFileValidationError("invalid_file_signature");
  }

  if (contentType === resumeFileTypes.pdf.contentType) {
    const header = Buffer.from(
      bytes.subarray(0, Math.min(bytes.length, 1_024)),
    ).toString("latin1");
    if (!header.includes("%PDF-")) {
      throw new ResumeFileValidationError("invalid_file_signature");
    }
    return;
  }

  if (contentType !== resumeFileTypes.docx.contentType) {
    throw new ResumeFileValidationError("invalid_file_type");
  }

  if (
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    throw new ResumeFileValidationError("invalid_file_signature");
  }

  await validateDocxArchive(Buffer.from(bytes));
}

function validateDocxArchive(buffer: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(
      buffer,
      {
        autoClose: true,
        lazyEntries: true,
        strictFileNames: true,
        validateEntrySizes: true,
      },
      (openError, zipFile) => {
        if (openError || !zipFile) {
          reject(new ResumeFileValidationError("invalid_docx_archive"));
          return;
        }

        if (zipFile.entryCount > MAX_DOCX_ENTRIES) {
          zipFile.close();
          reject(new ResumeFileValidationError("archive_resource_limit"));
          return;
        }

        let totalUncompressedBytes = 0;
        let hasContentTypes = false;
        let hasDocumentXml = false;
        let settled = false;

        const fail = (code: ResumeFileErrorCode) => {
          if (settled) return;
          settled = true;
          zipFile.close();
          reject(new ResumeFileValidationError(code));
        };

        zipFile.on("error", () => fail("invalid_docx_archive"));
        zipFile.on("entry", (entry: yauzl.Entry) => {
          if (entry.isEncrypted() || !entry.canDecodeFileData()) {
            fail("invalid_docx_archive");
            return;
          }

          const entryName = entry.fileName.replaceAll("\\", "/");
          const fileType = (entry.externalFileAttributes >>> 16) & 0o170000;
          if (
            entryName.startsWith("/") ||
            entryName.split("/").some((segment) => segment === "..") ||
            fileType === 0o120000 ||
            entry.uncompressedSize > MAX_DOCX_SINGLE_ENTRY_BYTES
          ) {
            fail("archive_resource_limit");
            return;
          }

          totalUncompressedBytes += entry.uncompressedSize;
          if (totalUncompressedBytes > MAX_DOCX_UNCOMPRESSED_BYTES) {
            fail("archive_resource_limit");
            return;
          }

          if (entryName === "[Content_Types].xml") hasContentTypes = true;
          if (entryName === "word/document.xml") hasDocumentXml = true;

          if (entryName.endsWith("/")) {
            zipFile.readEntry();
            return;
          }

          zipFile.openReadStream(entry, (streamError, stream) => {
            if (streamError || !stream) {
              fail("invalid_docx_archive");
              return;
            }

            let actualEntryBytes = 0;
            stream.on("data", (chunk: Buffer) => {
              actualEntryBytes += chunk.byteLength;
              if (
                actualEntryBytes > MAX_DOCX_SINGLE_ENTRY_BYTES ||
                actualEntryBytes > entry.uncompressedSize ||
                totalUncompressedBytes +
                  actualEntryBytes -
                  entry.uncompressedSize >
                  MAX_DOCX_UNCOMPRESSED_BYTES
              ) {
                stream.destroy();
                fail("archive_resource_limit");
              }
            });
            stream.on("error", () => fail("invalid_docx_archive"));
            stream.on("end", () => {
              if (settled) return;
              if (actualEntryBytes !== entry.uncompressedSize) {
                fail("invalid_docx_archive");
                return;
              }
              zipFile.readEntry();
            });
          });
        });

        zipFile.on("end", () => {
          if (settled) return;
          settled = true;
          if (!hasContentTypes || !hasDocumentXml) {
            reject(new ResumeFileValidationError("invalid_docx_archive"));
            return;
          }
          resolve();
        });

        zipFile.readEntry();
      },
    );
  });
}
