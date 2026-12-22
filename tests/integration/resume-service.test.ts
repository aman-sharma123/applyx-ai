import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  resumeFileTypes,
  type ResumeProfile,
} from "@/features/resumes/contracts";

const mocks = vi.hoisted(() => {
  const storage = {
    createUploadUrl: vi.fn(),
    createDownloadUrl: vi.fn(),
    head: vi.fn(),
    read: vi.fn(),
    copy: vi.fn(),
    delete: vi.fn(),
  };
  return {
    storage,
    createResumeUploadIntent: vi.fn(),
    getResumeVersionForOwner: vi.fn(),
    updateProcessingStorageKey: vi.fn(),
    markResumeUploadFailed: vi.fn(),
    completeResumeUpload: vi.fn(),
    saveParsedResumeProfile: vi.fn(),
    markResumeParseFailed: vi.fn(),
    saveUserResumeProfile: vi.fn(),
    deleteResumeWithFilesForOwner: vi.fn(),
    extractResumeText: vi.fn(),
    normalizeResumeProfile: vi.fn(),
  };
});

vi.mock("@/features/resumes/server/repository", () => ({
  createResumeUploadIntent: mocks.createResumeUploadIntent,
  getResumeVersionForOwner: mocks.getResumeVersionForOwner,
  updateProcessingStorageKey: mocks.updateProcessingStorageKey,
  markResumeUploadFailed: mocks.markResumeUploadFailed,
  completeResumeUpload: mocks.completeResumeUpload,
  saveParsedResumeProfile: mocks.saveParsedResumeProfile,
  markResumeParseFailed: mocks.markResumeParseFailed,
  saveUserResumeProfile: mocks.saveUserResumeProfile,
  deleteResumeWithFilesForOwner: mocks.deleteResumeWithFilesForOwner,
}));

vi.mock("@/server/storage/s3-private-storage", () => ({
  getPrivateObjectStorage: () => mocks.storage,
}));

vi.mock("@/features/resumes/server/parser", () => ({
  extractResumeText: mocks.extractResumeText,
  normalizeResumeProfile: mocks.normalizeResumeProfile,
  ResumeParseError: class ResumeParseError extends Error {
    code = "malformed_pdf";
  },
}));

import {
  createResumeDownloadUrl,
  deleteResumeForOwner,
  finalizeResumeUpload,
  ResumeServiceError,
} from "@/features/resumes/server/service";

const profile: ResumeProfile = {
  personalInfo: {
    fullName: "Alex Morgan",
    email: "alex@example.com",
    phone: null,
    location: null,
    links: [],
  },
  professionalSummary: "Product designer.",
  skills: ["Figma"],
  workExperience: [],
  education: [],
  projects: [],
  certifications: [],
};

const pdfBytes = Buffer.from("%PDF-1.7\nminimal fixture");

describe("resume file service ownership and storage integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getResumeVersionForOwner.mockResolvedValue({
      id: "version-a",
      userId: "owner-a",
      resumeId: "resume-a",
      versionNumber: 1,
      storageKey: "staging/version-a/object-a",
      fileName: "resume.pdf",
      contentType: resumeFileTypes.pdf.contentType,
      fileSizeBytes: pdfBytes.byteLength,
      sha256: "0".repeat(64),
      uploadStatus: "pending",
      parseStatus: "pending",
      parseErrorCode: null,
      extractedText: null,
      parsedProfile: null,
    });
    mocks.storage.head.mockResolvedValue({
      contentLength: pdfBytes.byteLength,
      contentType: resumeFileTypes.pdf.contentType,
    });
    mocks.storage.read.mockResolvedValue(pdfBytes);
    mocks.storage.createDownloadUrl.mockResolvedValue(
      "https://private.example/signed",
    );
    mocks.updateProcessingStorageKey.mockResolvedValue(true);
    mocks.completeResumeUpload.mockResolvedValue(true);
    mocks.extractResumeText.mockResolvedValue("Alex Morgan\nSkills\nFigma");
    mocks.normalizeResumeProfile.mockReturnValue(profile);
    mocks.deleteResumeWithFilesForOwner.mockImplementation(
      async (
        _ownerId: string,
        _resumeId: string,
        deleteObjects: (keys: string[]) => Promise<void>,
      ) => {
        await deleteObjects(["resumes/version-a/object-a"]);
        return true;
      },
    );
  });

  it("finalizes only after private storage checks and parsing", async () => {
    const result = await finalizeResumeUpload("owner-a", "version-a");

    expect(result).toMatchObject({
      uploadStatus: "ready",
      parseStatus: "ready",
    });
    expect(mocks.storage.copy).toHaveBeenCalledTimes(2);
    expect(mocks.updateProcessingStorageKey).toHaveBeenCalledWith(
      "owner-a",
      "version-a",
      "staging/version-a/object-a",
      expect.stringMatching(/^processing\/version-a\//),
    );
    expect(mocks.completeResumeUpload).toHaveBeenCalledWith(
      "owner-a",
      expect.objectContaining({
        versionId: "version-a",
        sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        profile,
      }),
    );
    expect(mocks.storage.delete).toHaveBeenCalledTimes(2);
  });

  it("denies cross-user finalization before reading or changing a file", async () => {
    mocks.getResumeVersionForOwner.mockResolvedValueOnce(null);

    await expect(
      finalizeResumeUpload("owner-b", "version-a"),
    ).rejects.toMatchObject({ code: "not_found", status: 404 });
    expect(mocks.storage.head).not.toHaveBeenCalled();
    expect(mocks.storage.read).not.toHaveBeenCalled();
    expect(mocks.storage.copy).not.toHaveBeenCalled();
    expect(mocks.completeResumeUpload).not.toHaveBeenCalled();
  });

  it("denies cross-user downloads before signing a URL", async () => {
    mocks.getResumeVersionForOwner.mockResolvedValueOnce(null);

    await expect(
      createResumeDownloadUrl("owner-b", "version-a"),
    ).rejects.toBeInstanceOf(ResumeServiceError);
    expect(mocks.storage.createDownloadUrl).not.toHaveBeenCalled();
  });

  it("deletes stored objects before the owner-scoped database transaction removes records", async () => {
    const events: string[] = [];
    mocks.storage.delete.mockImplementation(async () => {
      events.push("object deleted");
    });
    mocks.deleteResumeWithFilesForOwner.mockImplementationOnce(
      async (
        _ownerId: string,
        _resumeId: string,
        deleteObjects: (keys: string[]) => Promise<void>,
      ) => {
        await deleteObjects(["resumes/version-a/object-a"]);
        events.push("database records deleted");
        return true;
      },
    );

    await deleteResumeForOwner("owner-a", "resume-a");
    expect(events).toEqual(["object deleted", "database records deleted"]);
  });

  it("keeps the database transaction from deleting records if object deletion fails", async () => {
    mocks.deleteResumeWithFilesForOwner.mockImplementationOnce(
      async (
        _ownerId: string,
        _resumeId: string,
        deleteObjects: (keys: string[]) => Promise<void>,
      ) => {
        await deleteObjects(["resumes/version-a/object-a"]);
        return true;
      },
    );
    mocks.storage.delete.mockRejectedValueOnce(
      new Error("private storage unavailable"),
    );

    await expect(deleteResumeForOwner("owner-a", "resume-a")).rejects.toThrow(
      "private storage unavailable",
    );
  });
});
