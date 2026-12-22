"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  MAX_RESUME_FILE_SIZE_BYTES,
  resumeFileTypes,
} from "@/features/resumes/contracts";

type ResumeUploadFormProps = {
  resumeId?: string;
  compact?: boolean;
};

type StartedUpload = {
  uploadUrl: string;
  versionId: string;
};

export function ResumeUploadForm({
  resumeId,
  compact = false,
}: ResumeUploadFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError("Choose a PDF or DOCX file first.");
      return;
    }

    setBusy(true);
    setProgress(0);
    setError(null);
    setMessage(null);

    try {
      const fileType = await inspectSelectedFile(file);
      const digest = await sha256(file);
      const startResponse = await fetch("/api/resumes/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(resumeId ? { resumeId } : { title }),
          fileName: file.name,
          contentType: fileType,
          fileSizeBytes: file.size,
          sha256: digest,
        }),
      });
      const startBody: unknown = await startResponse.json();
      if (!startResponse.ok || !isStartedUpload(startBody)) {
        throw new Error(getUploadError(startBody));
      }
      try {
        await putFile(startBody.uploadUrl, file, fileType, setProgress);
      } catch (uploadError) {
        await fetch(`/api/resumes/uploads/${startBody.versionId}/cancel`, {
          method: "POST",
        }).catch(() => undefined);
        throw uploadError;
      }
      const finalizeResponse = await fetch(
        `/api/resumes/uploads/${startBody.versionId}/finalize`,
        { method: "POST" },
      );
      const finalizeBody: unknown = await finalizeResponse.json();
      if (!finalizeResponse.ok || !isFinalizedUpload(finalizeBody)) {
        throw new Error(getUploadError(finalizeBody));
      }

      if (finalizeBody.parseStatus === "ready") {
        setMessage("Resume uploaded and structured data extracted.");
      } else {
        setMessage(
          "The private file is stored. Text extraction needs another attempt; you can retry it from the version card.",
        );
      }
      setProgress(100);
      if (inputRef.current) inputRef.current.value = "";
      setTitle("");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Upload failed. Please try again.",
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <form
      className={
        compact ? "resume-upload resume-upload-compact" : "resume-upload"
      }
      onSubmit={onSubmit}
    >
      {!resumeId && (
        <label className="resume-form-field">
          <span>Resume label</span>
          <input
            autoComplete="off"
            maxLength={160}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Product design resume"
            required
            value={title}
          />
        </label>
      )}
      <label className="resume-form-field">
        <span>PDF or DOCX · up to 10 MiB</span>
        <input
          accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx"
          disabled={busy}
          ref={inputRef}
          required
          type="file"
        />
      </label>
      <button
        className="button-primary resume-upload-button"
        disabled={busy}
        type="submit"
      >
        {busy
          ? "Uploading securely…"
          : resumeId
            ? "Upload new version"
            : "Add resume"}
      </button>
      {progress !== null && (
        <div className="resume-upload-progress" aria-live="polite">
          <div
            aria-label={`Upload progress ${progress}%`}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={progress}
            className="resume-progress-track"
            role="progressbar"
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <span>
            {progress < 100 ? `${progress}% uploaded` : "Processing document…"}
          </span>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}
    </form>
  );
}

async function inspectSelectedFile(file: File): Promise<string> {
  if (file.size < 4 || file.size > MAX_RESUME_FILE_SIZE_BYTES) {
    throw new Error("Choose a document between 1 byte and 10 MiB.");
  }
  const lowerName = file.name.toLowerCase();
  const contentType = lowerName.endsWith(resumeFileTypes.pdf.extension)
    ? resumeFileTypes.pdf.contentType
    : lowerName.endsWith(resumeFileTypes.docx.extension)
      ? resumeFileTypes.docx.contentType
      : null;
  if (!contentType) throw new Error("Only PDF and DOCX files are supported.");
  if (file.type && file.type !== contentType) {
    throw new Error("The file name and browser-reported type do not match.");
  }

  const header = new Uint8Array(await file.slice(0, 1_024).arrayBuffer());
  if (contentType === resumeFileTypes.pdf.contentType) {
    const text = new TextDecoder("latin1").decode(header);
    if (!text.includes("%PDF-")) {
      throw new Error("This file does not have a valid PDF signature.");
    }
  } else if (
    header[0] !== 0x50 ||
    header[1] !== 0x4b ||
    header[2] !== 0x03 ||
    header[3] !== 0x04
  ) {
    throw new Error("This file does not have a valid DOCX archive signature.");
  }
  return contentType;
}

async function sha256(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

function putFile(
  url: string,
  file: File,
  contentType: string,
  setProgress: (progress: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.timeout = 120_000;
    request.setRequestHeader("Content-Type", contentType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setProgress(
          Math.min(99, Math.round((event.loaded / event.total) * 100)),
        );
      }
    };
    request.onerror = () =>
      reject(new Error("The private storage upload failed. Try again."));
    request.ontimeout = () =>
      reject(new Error("The upload timed out. Try again."));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else
        reject(
          new Error("The private storage upload was rejected. Try again."),
        );
    };
    request.send(file);
  });
}

function isStartedUpload(value: unknown): value is StartedUpload {
  return (
    typeof value === "object" &&
    value !== null &&
    "uploadUrl" in value &&
    typeof value.uploadUrl === "string" &&
    "versionId" in value &&
    typeof value.versionId === "string"
  );
}

function isFinalizedUpload(
  value: unknown,
): value is { parseStatus: "ready" | "failed" } {
  return (
    typeof value === "object" &&
    value !== null &&
    "parseStatus" in value &&
    (value.parseStatus === "ready" || value.parseStatus === "failed")
  );
}

function getUploadError(value: unknown): string {
  const code =
    typeof value === "object" && value !== null && "error" in value
      ? value.error
      : null;
  if (code === "storage_unavailable") {
    return "Private storage is not configured yet. Contact the administrator.";
  }
  if (code === "invalid_request" || code === "upload_rejected") {
    return "This file could not be accepted. Check that it is a valid PDF or DOCX under 10 MiB.";
  }
  if (code === "upload_conflict") {
    return "This upload is no longer active. Choose the file again to start a fresh version.";
  }
  if (code === "upload_limit") {
    return "You have three recent uploads still processing. Wait briefly, or delete a stalled resume and try again.";
  }
  if (code === "unauthorized")
    return "Your session expired. Sign in and try again.";
  return "Upload failed. Please try again.";
}
