"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  resumeProfileSchema,
  type ResumeProfile,
} from "@/features/resumes/contracts";

export function ResumeProfileEditor({
  versionId,
  profile,
  revisionNumber,
  source,
}: {
  versionId: string;
  profile: ResumeProfile;
  revisionNumber: number;
  source: "parser" | "user_edit";
}) {
  const router = useRouter();
  const [json, setJson] = useState(() => JSON.stringify(profile, null, 2));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function saveProfile() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      let candidate: unknown;
      try {
        candidate = JSON.parse(json) as unknown;
      } catch {
        throw new Error(
          "The profile JSON is not valid. Fix the syntax and try again.",
        );
      }
      const parsed = resumeProfileSchema.safeParse(candidate);
      if (!parsed.success) {
        throw new Error(
          "The profile does not match the required fields and limits.",
        );
      }

      const response = await fetch(
        `/api/resumes/versions/${versionId}/profile`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        },
      );
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          body &&
            typeof body === "object" &&
            "error" in body &&
            body.error === "unauthorized"
            ? "Your session expired. Sign in and try again."
            : "The profile could not be saved. Try again.",
        );
      }

      setMessage("Saved as a new reviewed profile revision.");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The profile could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="resume-profile-review">
      <summary>
        Review structured data <span>revision {revisionNumber}</span>
      </summary>
      <p className="resume-profile-review-note">
        {source === "parser"
          ? "Review the extracted values before relying on them. Missing details are left blank."
          : "This is your latest reviewed profile revision."}
      </p>
      <label className="resume-form-field">
        <span>Structured profile</span>
        <textarea
          autoCapitalize="off"
          autoCorrect="off"
          className="resume-profile-json"
          onChange={(event) => setJson(event.target.value)}
          spellCheck={false}
          value={json}
        />
      </label>
      <button
        className="button-secondary resume-profile-save"
        disabled={busy}
        onClick={saveProfile}
        type="button"
      >
        {busy ? "Saving…" : "Save reviewed profile"}
      </button>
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
    </details>
  );
}
