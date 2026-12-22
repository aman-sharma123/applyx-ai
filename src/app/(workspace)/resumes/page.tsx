import { ResumeDeleteButton } from "@/components/resumes/resume-delete-button";
import { ResumeUploadForm } from "@/components/resumes/resume-upload-form";
import { ResumeVersionCard } from "@/components/resumes/resume-version-card";
import { listCurrentUserResumes } from "@/features/resumes/server/queries";
import { isResumeStorageConfigured } from "@/server/storage/s3-private-storage";

export default async function ResumesPage() {
  const [resumes, storageConfigured] = await Promise.all([
    listCurrentUserResumes(),
    Promise.resolve(isResumeStorageConfigured()),
  ]);

  const versionCount = resumes.reduce(
    (count, resume) => count + resume.versions.length,
    0,
  );

  return (
    <div className="page-stack resume-workspace">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <span /> YOUR CAREER MATERIALS
          </p>
          <h1>Resume intelligence</h1>
          <p className="page-description">
            Keep private document versions, review the extracted profile, and
            correct details before using them.
          </p>
        </div>
        <span className="page-count">
          <strong>{versionCount}</strong> versions
        </span>
      </header>

      <section
        aria-labelledby="resume-upload-heading"
        className="resume-upload-panel panel"
      >
        <div className="resume-upload-intro">
          <div>
            <p className="eyebrow eyebrow-muted">PRIVATE DOCUMENTS</p>
            <h2 id="resume-upload-heading">Add a resume</h2>
            <p>
              PDF and DOCX files up to 10 MiB. Text extraction runs on the
              application server; resume content is not sent to an AI provider.
            </p>
          </div>
          <span className="resume-storage-indicator">
            <i
              className={
                storageConfigured
                  ? "resume-storage-ready"
                  : "resume-storage-missing"
              }
            />
            {storageConfigured
              ? "Private storage configured"
              : "Storage setup required"}
          </span>
        </div>
        {!storageConfigured && (
          <p className="resume-config-note" role="status">
            Uploads are unavailable until the administrator configures the
            private S3-compatible storage settings.
          </p>
        )}
        <ResumeUploadForm />
      </section>

      {resumes.length === 0 ? (
        <section className="resume-empty panel">
          <div aria-hidden="true" className="resume-empty-art">
            <span className="resume-art-sheet">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className="resume-art-spark">✳</span>
          </div>
          <div className="resume-empty-copy">
            <p className="eyebrow eyebrow-muted">Your private library</p>
            <h2>No resumes uploaded yet.</h2>
            <p>
              Add a source document to begin a reviewable, locally parsed
              profile. Missing details remain blank.
            </p>
          </div>
        </section>
      ) : (
        <section aria-label="Your resumes" className="resume-library">
          {resumes.map((resume) => (
            <article className="resume-library-card panel" key={resume.id}>
              <header className="resume-library-heading">
                <div>
                  <p className="eyebrow eyebrow-muted">RESUME</p>
                  <h2>{resume.title}</h2>
                  <p className="resume-version-meta">
                    {resume.versions.length}{" "}
                    {resume.versions.length === 1 ? "version" : "versions"} ·
                    Updated {resume.updatedAt.toLocaleDateString()}
                  </p>
                </div>
                <ResumeDeleteButton resumeId={resume.id} title={resume.title} />
              </header>

              {resume.versions.length === 0 ? (
                <p className="resume-version-meta">No document versions yet.</p>
              ) : (
                <div className="resume-version-list">
                  {resume.versions.map((version) => (
                    <ResumeVersionCard key={version.id} version={version} />
                  ))}
                </div>
              )}

              {storageConfigured && (
                <div className="resume-new-version">
                  <ResumeUploadForm compact resumeId={resume.id} />
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
