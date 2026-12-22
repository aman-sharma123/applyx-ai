import { describe, expect, it } from "vitest";
import { S3PrivateObjectStorage } from "@/server/storage/s3-private-storage";

describe("private S3-compatible resume storage", () => {
  const storage = new S3PrivateObjectStorage({
    endpoint: "https://storage.example.invalid",
    region: "auto",
    bucket: "applyx-private-resumes",
    accessKeyId: "test-access-key",
    secretAccessKey: "test-secret-key",
  });

  it("creates a short-lived upload URL with an exact signed content length", async () => {
    const url = new URL(
      await storage.createUploadUrl({
        key: "staging/version-id/random-id",
        contentType: "application/pdf",
        contentLength: 512,
        expiresInSeconds: 300,
      }),
    );

    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain(
      "content-length",
    );
    expect(url.pathname).toContain("staging/version-id/random-id");
    expect(url.toString()).not.toContain("test-secret-key");
  });

  it("creates a one-minute signed download URL", async () => {
    const url = new URL(
      await storage.createDownloadUrl({
        key: "resumes/version-id/object-id",
        expiresInSeconds: 60,
      }),
    );

    expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
    expect(url.searchParams.get("response-content-disposition")).toBe(
      "attachment",
    );
    expect(url.toString()).not.toContain("test-secret-key");
  });
});
