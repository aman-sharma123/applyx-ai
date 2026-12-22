"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResumeDeleteButton({
  resumeId,
  title,
}: {
  resumeId: string;
  title: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function removeResume() {
    if (!window.confirm(`Delete “${title}” and all of its stored versions?`))
      return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/resumes/${resumeId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("The resume could not be deleted.");
      router.refresh();
    } catch {
      setError(
        "Deletion did not finish. Retry; stored files are removed before records.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="resume-delete-control">
      <button
        className="resume-delete-button"
        disabled={busy}
        onClick={removeResume}
        type="button"
      >
        {busy ? "Deleting…" : "Delete resume"}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
