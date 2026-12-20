import Link from "next/link";
import { TrackOpportunityForm } from "@/components/applications/application-actions";
import { OpportunityForm } from "@/components/opportunities/opportunity-form";
import { listCurrentUserOpportunities } from "@/features/opportunities/server/queries";

export default async function OpportunitiesPage() {
  const opportunities = await listCurrentUserOpportunities();

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <span /> YOUR ROLE LIBRARY
          </p>
          <h1>Opportunities</h1>
          <p className="page-description">
            Save role details and keep the opportunities you care about close.
          </p>
        </div>
        <span className="page-count">
          <strong>{opportunities.length}</strong> saved
        </span>
      </header>

      <section
        aria-labelledby="add-opportunity-title"
        className="panel form-panel"
      >
        <div className="panel-heading form-panel-heading">
          <div>
            <p className="eyebrow eyebrow-muted">Capture the details</p>
            <h2 id="add-opportunity-title">Save an opportunity</h2>
          </div>
          <span aria-hidden="true" className="panel-orbit">
            ＋
          </span>
        </div>
        <OpportunityForm />
      </section>

      <section
        aria-labelledby="saved-opportunities-title"
        className="list-section"
      >
        <div className="section-line-heading">
          <div>
            <p className="eyebrow eyebrow-muted">Your saved roles</p>
            <h2 id="saved-opportunities-title">Opportunity library</h2>
          </div>
        </div>

        {opportunities.length === 0 ? (
          <div className="empty-state panel">
            <span aria-hidden="true" className="empty-mark">
              ◈
            </span>
            <h3>No opportunities saved yet.</h3>
            <p>
              Add a role above to keep its description with your career
              workspace.
            </p>
          </div>
        ) : (
          <div className="opportunity-list">
            {opportunities.map((opportunity) => (
              <article className="opportunity-card panel" key={opportunity.id}>
                <div className="opportunity-card-main">
                  <span aria-hidden="true" className="opportunity-symbol">
                    ◈
                  </span>
                  <div className="opportunity-copy">
                    <div className="card-kicker">
                      {opportunity.company || "Company not added"}
                    </div>
                    <h3>{opportunity.roleTitle}</h3>
                    <p>Saved {opportunity.createdAt.toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="opportunity-card-actions">
                  {opportunity.isTracked ? (
                    <Link className="button button-subtle" href="/applications">
                      In your tracker <span aria-hidden="true">↗</span>
                    </Link>
                  ) : (
                    <TrackOpportunityForm opportunityId={opportunity.id} />
                  )}
                </div>
                <details className="opportunity-details">
                  <summary>View saved role description</summary>
                  <p>{opportunity.description}</p>
                </details>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
