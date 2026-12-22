"use client";

import { useState } from "react";

export function ResumeTextViewer({ versionId }: { versionId: string }) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadText(event: React.SyntheticEvent<HTMLDetailsElement>) {
    if (!event.currentTarget.open || text !== null || loading) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/resumes/versions/${versionId}/text`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Extracted text is unavailable.");
      setText(await response.text());
    } catch {
      setError("Extracted text could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <details className="resume-extracted-text" onToggle={loadText}>
      <summary>View preserved extracted text</summary>
      {loading && <p>Loading extracted text…</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {text !== null && <pre>{text}</pre>}
    </details>
  );
}
