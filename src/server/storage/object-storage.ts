export type StoredObjectMetadata = {
  contentLength: number | null;
  contentType: string | null;
};

export interface PrivateObjectStorage {
  createUploadUrl(input: {
    key: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds: number;
  }): Promise<string>;
  createDownloadUrl(input: {
    key: string;
    expiresInSeconds: number;
  }): Promise<string>;
  head(key: string): Promise<StoredObjectMetadata | null>;
  read(key: string, maxBytes: number): Promise<Uint8Array>;
  copy(sourceKey: string, destinationKey: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Private resume storage is not configured.");
    this.name = "StorageNotConfiguredError";
  }
}

export class StorageObjectNotFoundError extends Error {
  constructor() {
    super("The private object was not found.");
    this.name = "StorageObjectNotFoundError";
  }
}
