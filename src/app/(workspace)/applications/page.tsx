import Link from "next/link";
import { ApplicationStatusForm } from "@/components/applications/application-actions";
import { applicationStatusLabels } from "@/features/applications/status";
import { listCurrentUserApplications } from "@/features/applications/server/queries";

export default async function ApplicationsPage() {
  const applications = await listCurrentUserApplications();

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <span /> KEEP YOUR MOMENTUM
          </p>
          <h1>Application tracker</h1>
          <p className="page-description">
            A clear record of the roles you have chosen to pursue.
          </p>
        </div>
        <span className="page-count">
          <strong>{applications.length}</strong> tracked
        </span>
      </header>

      {applications.length === 0 ? (
        <section className="empty-state panel">
          <span aria-hidden="true" className="empty-mark">
            ▤
          </span>
          <h2>Your tracker is ready.</h2>
          <p>
            Track an opportunity when you are ready to pursue it. Your saved
            roles stay in your opportunity library.
          </p>
          <Link className="button button-primary" href="/opportunities">
            View opportunities <span aria-hidden="true">↗</span>
          </Link>
        </section>
      ) : (
        <section aria-label="Your applications" className="application-list">
          {applications.map((application) => (
            <article className="application-card panel" key={application.id}>
              <div className="application-card-heading">
                <div className="opportunity-card-main">
                  <span aria-hidden="true" className="opportunity-symbol">
                    ▤
                  </span>
                  <div className="opportunity-copy">
                    <div className="card-kicker">
                      {application.company || "Company not added"}
                    </div>
                    <h2>{application.roleTitle}</h2>
                    <p>Updated {application.updatedAt.toLocaleDateString()}</p>
                  </div>
                </div>
                <span className={`status-pill status-${application.status}`}>
                  {applicationStatusLabels[application.status]}
                </span>
              </div>
              <div className="application-card-footer">
                <p>Saved {application.createdAt.toLocaleDateString()}</p>
                <ApplicationStatusForm
                  applicationId={application.id}
                  currentStatus={application.status}
                />
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
