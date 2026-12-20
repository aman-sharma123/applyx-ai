import { listCurrentUserResumes } from "@/features/resumes/server/queries";

export default async function ResumesPage() {
  const resumes = await listCurrentUserResumes();

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <span /> YOUR CAREER MATERIALS
          </p>
          <h1>Resumes</h1>
          <p className="page-description">
            A private place to keep the resume versions you use for different
            roles.
          </p>
        </div>
        <span className="page-count">
          <strong>{resumes.length}</strong> saved
        </span>
      </header>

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
            <p className="eyebrow eyebrow-muted">Ready when you are</p>
            <h2>Your resume library is empty.</h2>
            <p>
              Resume records will appear here when secure document storage is
              available. No files are uploaded or stored by this page.
            </p>
          </div>
          <span className="resume-storage-note">
            <span className="status-dot" /> Private storage not connected
          </span>
        </section>
      ) : (
        <section aria-label="Your resumes" className="resume-list">
          {resumes.map((resume) => (
            <article className="resume-card panel" key={resume.id}>
              <span aria-hidden="true" className="resume-card-icon">
                ▧
              </span>
              <div>
                <h2>{resume.title}</h2>
                <p>Updated {resume.updatedAt.toLocaleDateString()}</p>
              </div>
            </article>
          ))}
          <p className="resume-storage-note">
            <span className="status-dot" /> Resume files are not available for
            download yet.
          </p>
        </section>
      )}
    </div>
  );
}
