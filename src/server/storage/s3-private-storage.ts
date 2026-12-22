import "server-only";

import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/server/env";
import {
  StorageNotConfiguredError,
  StorageObjectNotFoundError,
  type PrivateObjectStorage,
} from "@/server/storage/object-storage";

const COPY_SOURCE_ENCODING = (bucket: string, key: string) =>
  `/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

export class S3PrivateObjectStorage implements PrivateObjectStorage {
  private readonly client: S3Client;

  constructor(
    private readonly config: {
      endpoint: string;
      region: string;
      bucket: string;
      accessKeyId: string;
      secretAccessKey: string;
    },
  ) {
    this.client = new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  createUploadUrl(input: {
    key: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds: number;
  }) {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: input.key,
        ContentType: input.contentType,
        ContentLength: input.contentLength,
        CacheControl: "private, no-store",
      }),
      { expiresIn: input.expiresInSeconds },
    );
  }

  createDownloadUrl(input: { key: string; expiresInSeconds: number }) {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: input.key,
        ResponseContentDisposition: "attachment",
        ResponseCacheControl: "private, no-store",
      }),
      { expiresIn: input.expiresInSeconds },
    );
  }

  async head(key: string) {
    try {
      const result = await this.client.send(
        new HeadObjectCommand({ Bucket: this.config.bucket, Key: key }),
      );
      return {
        contentLength: result.ContentLength ?? null,
        contentType: result.ContentType ?? null,
      };
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  }

  async read(key: string, maxBytes: number) {
    const response = await this.client.send(
      new GetObjectCommand({ Bucket: this.config.bucket, Key: key }),
    );
    if (!response.Body) throw new StorageObjectNotFoundError();
    if (
      response.ContentLength !== undefined &&
      response.ContentLength > maxBytes
    ) {
      throw new Error("Stored document exceeds the configured size limit.");
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
      totalBytes += chunk.byteLength;
      if (totalBytes > maxBytes) {
        throw new Error("Stored document exceeds the configured size limit.");
      }
      chunks.push(chunk);
    }

    const result = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return result;
  }

  async copy(sourceKey: string, destinationKey: string) {
    await this.client.send(
      new CopyObjectCommand({
        Bucket: this.config.bucket,
        Key: destinationKey,
        CopySource: COPY_SOURCE_ENCODING(this.config.bucket, sourceKey),
        MetadataDirective: "COPY",
      }),
    );
  }

  async delete(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }),
    );
  }
}

function isNotFound(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "NotFound" ||
    error.name === "NoSuchKey" ||
    ("$metadata" in error &&
      typeof error.$metadata === "object" &&
      error.$metadata !== null &&
      "httpStatusCode" in error.$metadata &&
      error.$metadata.httpStatusCode === 404)
  );
}

let storage: S3PrivateObjectStorage | undefined;

export function getPrivateObjectStorage(): PrivateObjectStorage {
  if (storage) return storage;
  const env = getServerEnv();
  const endpoint = env.RESUME_STORAGE_ENDPOINT;
  const region = env.RESUME_STORAGE_REGION;
  const bucket = env.RESUME_STORAGE_BUCKET;
  const accessKeyId = env.RESUME_STORAGE_ACCESS_KEY_ID;
  const secretAccessKey = env.RESUME_STORAGE_SECRET_ACCESS_KEY;

  if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
    throw new StorageNotConfiguredError();
  }

  storage = new S3PrivateObjectStorage({
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
  });
  return storage;
}

export function isResumeStorageConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.RESUME_STORAGE_ENDPOINT &&
    env.RESUME_STORAGE_REGION &&
    env.RESUME_STORAGE_BUCKET &&
    env.RESUME_STORAGE_ACCESS_KEY_ID &&
    env.RESUME_STORAGE_SECRET_ACCESS_KEY,
  );
}
