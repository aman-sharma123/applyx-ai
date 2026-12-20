import Link from "next/link";
import { getCurrentUserDashboardSummary } from "@/features/dashboard/server/queries";

export default async function DashboardPage() {
  const summary = await getCurrentUserDashboardSummary();

  const metrics = [
    {
      label: "Opportunities",
      value: summary.opportunityCount,
      note: "roles saved to your workspace",
      href: "/opportunities",
      icon: "◈",
    },
    {
      label: "Applications",
      value: summary.applicationCount,
      note: "roles in your tracker",
      href: "/applications",
      icon: "▤",
    },
    {
      label: "Resumes",
      value: summary.resumeCount,
      note: "resume records in your account",
      href: "/resumes",
      icon: "▧",
    },
  ];

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <span /> YOUR WORKSPACE
          </p>
          <h1>Keep your next move in view.</h1>
          <p className="page-description">
            Your saved roles, application progress, and career materials in one
            place.
          </p>
        </div>
        <Link className="button button-primary" href="/opportunities">
          Add an opportunity <span aria-hidden="true">↗</span>
        </Link>
      </header>

      <section aria-label="Workspace totals" className="metric-grid">
        {metrics.map((metric) => (
          <Link className="metric-card" href={metric.href} key={metric.label}>
            <div className="metric-card-top">
              <span className="metric-icon" aria-hidden="true">
                {metric.icon}
              </span>
              <span className="metric-arrow" aria-hidden="true">
                ↗
              </span>
            </div>
            <p className="metric-label">{metric.label}</p>
            <p className="metric-value">{metric.value}</p>
            <p className="metric-note">{metric.note}</p>
          </Link>
        ))}
      </section>

      <section className="dashboard-lower-grid">
        <div className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow eyebrow-muted">A steady view</p>
              <h2>Your workspace, your pace.</h2>
            </div>
            <span aria-hidden="true" className="panel-orbit">
              ✳
            </span>
          </div>
          {summary.opportunityCount +
            summary.applicationCount +
            summary.resumeCount ===
          0 ? (
            <div className="empty-inline">
              <span aria-hidden="true" className="empty-mark">
                ✦
              </span>
              <div>
                <h3>Your workspace is ready.</h3>
                <p>
                  Start by saving a role you want to explore. It will appear
                  here with the rest of your career activity.
                </p>
              </div>
              <Link className="text-link" href="/opportunities">
                Save a role <span aria-hidden="true">→</span>
              </Link>
            </div>
          ) : (
            <div className="activity-summary">
              <p>
                You have <strong>{summary.opportunityCount}</strong> saved{" "}
                {summary.opportunityCount === 1
                  ? "opportunity"
                  : "opportunities"}{" "}
                and <strong>{summary.applicationCount}</strong>{" "}
                {summary.applicationCount === 1
                  ? "application"
                  : "applications"}{" "}
                in your tracker.
              </p>
              <Link className="text-link" href="/applications">
                Review your tracker <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}
        </div>

        <aside className="panel privacy-card">
          <span className="privacy-glyph" aria-hidden="true">
            ⌑
          </span>
          <p className="eyebrow">Your information</p>
          <h2>Private to your account.</h2>
          <p>
            Your opportunities, applications, and resume records are loaded for
            your signed-in account only.
          </p>
          <Link className="text-link" href="/resumes">
            View resume records <span aria-hidden="true">→</span>
          </Link>
        </aside>
      </section>

      <section className="workspace-note">
        <span aria-hidden="true">✳</span>
        <p>
          ApplyX AI is built to make career decisions clearer. No match analysis
          is shown until an AI provider is configured.
        </p>
      </section>
    </div>
  );
}
