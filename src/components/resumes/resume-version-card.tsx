import type { listResumesForOwner } from "@/features/resumes/server/repository";
import { ResumeProfileEditor } from "@/components/resumes/resume-profile-editor";
import { ResumeTextViewer } from "@/components/resumes/resume-text-viewer";
import { ResumeVersionActions } from "@/components/resumes/resume-version-actions";

type ResumeVersion = Awaited<
  ReturnType<typeof listResumesForOwner>
>[number]["versions"][number];

export function ResumeVersionCard({ version }: { version: ResumeVersion }) {
  return (
    <article className="resume-version-card">
      <div className="resume-version-heading">
        <div>
          <p className="resume-version-eyebrow">
            VERSION {version.versionNumber}
          </p>
          <h3>{version.fileName}</h3>
          <p className="resume-version-meta">
            {formatBytes(version.fileSizeBytes)} ·{" "}
            {version.createdAt.toLocaleDateString()}
          </p>
        </div>
        <ResumeVersionActions
          versionId={version.id}
          uploadStatus={version.uploadStatus}
          parseStatus={version.parseStatus}
        />
      </div>

      {version.uploadStatus === "ready" && version.parseStatus === "ready" && (
        <div className="resume-version-intelligence">
          {version.latestProfile?.profile ? (
            <>
              <div className="resume-intelligence-summary">
                <span>
                  {version.latestProfile.profile.skills.length} skills
                </span>
                <span>
                  {version.latestProfile.profile.workExperience.length}{" "}
                  experience entries
                </span>
                <span>
                  {version.latestProfile.profile.education.length} education
                  entries
                </span>
              </div>
              {version.latestProfile.profile.professionalSummary && (
                <p className="resume-profile-summary">
                  {version.latestProfile.profile.professionalSummary}
                </p>
              )}
              <ResumeProfileEditor
                versionId={version.id}
                profile={version.latestProfile.profile}
                revisionNumber={version.latestProfile.revisionNumber}
                source={version.latestProfile.source}
              />
            </>
          ) : (
            <p className="resume-version-meta">
              Structured data is unavailable. The original document remains
              private and can be downloaded.
            </p>
          )}
          <ResumeTextViewer versionId={version.id} />
        </div>
      )}

      {version.uploadStatus === "ready" && version.parseStatus === "failed" && (
        <div className="resume-parse-failure" role="status">
          <strong>Text extraction needs review.</strong>
          <span>
            The original file is stored privately. Retry extraction or download
            the original document.
          </span>
          {version.latestProfile?.profile && (
            <ResumeProfileEditor
              versionId={version.id}
              profile={version.latestProfile.profile}
              revisionNumber={version.latestProfile.revisionNumber}
              source={version.latestProfile.source}
            />
          )}
          <ResumeTextViewer versionId={version.id} />
        </div>
      )}
    </article>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1_024) return `${bytes} B`;
  return `${(bytes / 1_024 / 1_024).toFixed(1)} MiB`;
}
