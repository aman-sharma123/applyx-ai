"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResumeVersionActions({
  versionId,
  uploadStatus,
  parseStatus,
}: {
  versionId: string;
  uploadStatus: "pending" | "ready" | "failed";
  parseStatus: "pending" | "ready" | "failed";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function retryParsing() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/resumes/versions/${versionId}/retry-parse`,
        { method: "POST" },
      );
      if (!response.ok) throw new Error("Parsing could not be retried.");
      router.refresh();
    } catch {
      setError("Parsing could not be retried. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="resume-version-actions">
      {uploadStatus === "ready" && (
        <a
          className="resume-action-link"
          href={`/api/resumes/versions/${versionId}/download`}
        >
          Download original
        </a>
      )}
      {uploadStatus === "pending" && (
        <span className="resume-status resume-status-pending">
          Upload needs attention
        </span>
      )}
      {uploadStatus === "failed" && (
        <span className="resume-status resume-status-failed">
          Upload failed
        </span>
      )}
      {uploadStatus === "ready" && parseStatus === "pending" && (
        <span className="resume-status resume-status-pending">
          Parsing queued
        </span>
      )}
      {uploadStatus === "ready" && parseStatus === "failed" && (
        <button
          className="resume-action-button"
          disabled={busy}
          onClick={retryParsing}
          type="button"
        >
          {busy ? "Retrying…" : "Retry extraction"}
        </button>
      )}
      {error && (
        <span className="form-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
