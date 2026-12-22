"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  jobIntelligenceAnalysisResultSchema,
  type JobDescriptionAnalysis,
  type JobIntelligenceAnalysisResult,
  type JobMatchReport,
} from "@/features/job-intelligence/contracts";
import {
  OPENAI_DATA_CONTROLS_URL,
  OPENAI_PROCESSING_DISCLOSURE,
} from "@/features/job-intelligence/privacy";

type ResumeChoice = { id: string; label: string };
type HistoryEntry = {
  id: string;
  task: "job_description_analysis" | "job_match";
  status: "queued" | "running" | "succeeded" | "failed";
  promptVersion: string;
  provider: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  estimatedCostMicros: number | null;
  failureCode: string | null;
  createdAt: Date;
  completedAt: Date | null;
  result: JobDescriptionAnalysis | JobMatchReport | null;
};
type Opportunity = {
  id: string;
  roleTitle: string;
  company: string | null;
  createdAt: Date;
  updatedAt: Date;
  history: HistoryEntry[];
};

export function JobIntelligenceWorkspace({
  aiConfigured,
  privacyPolicyVersion,
  resumeVersions,
  opportunities,
}: {
  aiConfigured: boolean;
  privacyPolicyVersion: string;
  resumeVersions: ResumeChoice[];
  opportunities: Opportunity[];
}) {
  const router = useRouter();
  const [roleTitle, setRoleTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeVersionId, setResumeVersionId] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JobIntelligenceAnalysisResult | null>(
    null,
  );

  async function submitNewOpportunity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAnalysis("/api/job-intelligence/analyze", {
      roleTitle,
      company,
      jobDescription,
      resumeVersionId: resumeVersionId || null,
      consent,
      privacyPolicyVersion,
    });
  }

  async function rerunOpportunity(opportunityId: string) {
    await runAnalysis(
      `/api/job-intelligence/opportunities/${opportunityId}/reanalyze`,
      {
        resumeVersionId: resumeVersionId || null,
        consent,
        privacyPolicyVersion,
      },
    );
  }

  async function runAnalysis(url: string, body: Record<string, unknown>) {
    if (!aiConfigured) {
      setError(
        "AI analysis is unavailable until the server provider is configured.",
      );
      return;
    }
    if (!consent) {
      setError("Review the provider notice and consent before analysis.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const errorCode =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "job_intelligence_unavailable";
        setError(errorMessage(errorCode));
        router.refresh();
        return;
      }

      const parsed = jobIntelligenceAnalysisResultSchema.safeParse(payload);
      if (!parsed.success) {
        setError("The analysis response could not be validated. Try again.");
        return;
      }
      setResult(parsed.data);
      setJobDescription("");
      router.refresh();
    } catch {
      setError("The analysis could not be completed. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="page-stack job-intelligence-page">
      <header className="page-heading">
        <div>
          <p className="eyebrow">
            <span /> EVIDENCE-BASED ANALYSIS
          </p>
          <h1>Job intelligence</h1>
          <p className="page-description">
            Understand role requirements and see where your documented
            experience supports them.
          </p>
        </div>
      </header>

      {!aiConfigured && (
        <aside className="ai-configuration-notice" role="status">
          <strong>AI provider setup required</strong>
          <p>
            Add the server-side OpenAI settings in the deployment environment to
            enable analysis. Your resume profile will not be sent until a
            configured analysis is submitted with consent.
          </p>
        </aside>
      )}

      <section
        className="panel job-intelligence-form-panel"
        aria-labelledby="job-analysis-heading"
      >
        <div className="panel-heading form-panel-heading">
          <div>
            <p className="eyebrow eyebrow-muted">Start with a role</p>
            <h2 id="job-analysis-heading">Analyze a job description</h2>
          </div>
          <span aria-hidden="true" className="panel-orbit">
            ✦
          </span>
        </div>

        <form className="job-intelligence-form" onSubmit={submitNewOpportunity}>
          <div className="form-grid-two">
            <label className="field-label" htmlFor="job-role-title">
              Role title for your library
              <input
                autoComplete="off"
                id="job-role-title"
                maxLength={200}
                minLength={2}
                onChange={(event) => setRoleTitle(event.target.value)}
                placeholder="Senior product designer"
                required
                value={roleTitle}
              />
            </label>
            <label className="field-label" htmlFor="job-company">
              Company <span className="field-optional">Optional</span>
              <input
                autoComplete="organization"
                id="job-company"
                maxLength={200}
                onChange={(event) => setCompany(event.target.value)}
                placeholder="Company name"
                value={company}
              />
            </label>
          </div>

          <label className="field-label" htmlFor="job-description">
            Job description
            <textarea
              id="job-description"
              maxLength={30_000}
              minLength={80}
              onChange={(event) => setJobDescription(event.target.value)}
              placeholder="Paste the role requirements and responsibilities."
              required
              rows={8}
              value={jobDescription}
            />
          </label>

          <label className="field-label" htmlFor="job-resume-version">
            Resume profile to compare
            <select
              id="job-resume-version"
              onChange={(event) => setResumeVersionId(event.target.value)}
              value={resumeVersionId}
            >
              <option value="">Analyze the job description only</option>
              {resumeVersions.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.label}
                </option>
              ))}
            </select>
            {resumeVersions.length === 0 && (
              <span className="field-hint">
                Upload and review a resume profile before matching a role.
              </span>
            )}
          </label>

          <div className="ai-processing-consent">
            <p>{OPENAI_PROCESSING_DISCLOSURE}</p>
            <a href={OPENAI_DATA_CONTROLS_URL} rel="noreferrer" target="_blank">
              Read OpenAI API data controls <span aria-hidden="true">↗</span>
            </a>
            <label className="consent-checkbox">
              <input
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                type="checkbox"
              />
              <span>
                I agree to send this job description and, if selected, the
                profile sections described above for this analysis.
              </span>
            </label>
          </div>

          {error && (
            <p
              aria-live="polite"
              className="form-message form-message-error"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="form-footer">
            <p className="form-message">
              No hiring probability or overall ATS score is produced.
            </p>
            <button
              className="button button-primary"
              disabled={!aiConfigured || pending}
              type="submit"
            >
              {pending ? "Analyzing…" : "Analyze and save role"}
              {!pending && <span aria-hidden="true">↗</span>}
            </button>
          </div>
        </form>
      </section>

      {result && (
        <section
          aria-labelledby="latest-analysis-heading"
          className="list-section"
        >
          <div className="section-line-heading">
            <div>
              <p className="eyebrow eyebrow-muted">Latest result</p>
              <h2 id="latest-analysis-heading">Evidence report</h2>
            </div>
          </div>
          <AnalysisReport
            analysis={result.jobAnalysis}
            match={result.matchReport}
          />
        </section>
      )}

      <section
        aria-labelledby="analysis-history-heading"
        className="list-section"
      >
        <div className="section-line-heading">
          <div>
            <p className="eyebrow eyebrow-muted">Saved to your workspace</p>
            <h2 id="analysis-history-heading">Analysis history</h2>
          </div>
          <span className="page-count">
            <strong>{opportunities.length}</strong> roles
          </span>
        </div>

        {opportunities.length === 0 ? (
          <div className="empty-state panel">
            <span aria-hidden="true" className="empty-mark">
              ◈
            </span>
            <h3>No role analysis saved yet.</h3>
            <p>
              Analyze a job description to keep its requirements and reports
              here.
            </p>
          </div>
        ) : (
          <div className="job-analysis-history-list">
            {opportunities.map((opportunity) => (
              <article
                className="panel job-analysis-history-card"
                key={opportunity.id}
              >
                <div className="job-analysis-history-heading">
                  <div>
                    <p className="card-kicker">
                      {opportunity.company || "Company not added"}
                    </p>
                    <h3>{opportunity.roleTitle}</h3>
                    <p className="history-timestamp">
                      Saved {opportunity.createdAt.toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    className="button button-subtle"
                    disabled={!aiConfigured || pending || !consent}
                    onClick={() => void rerunOpportunity(opportunity.id)}
                    type="button"
                  >
                    {pending ? "Analyzing…" : "Run again"}
                  </button>
                </div>
                {opportunity.history.length === 0 ? (
                  <p className="history-empty">
                    No analysis run has been recorded yet.
                  </p>
                ) : (
                  <div className="job-analysis-runs">
                    {opportunity.history.map((run) => (
                      <section className="job-analysis-run" key={run.id}>
                        <header className="job-analysis-run-heading">
                          <div>
                            <span
                              className={`run-status run-status-${run.status}`}
                            >
                              {run.status === "succeeded"
                                ? "Complete"
                                : run.status}
                            </span>
                            <h4>
                              {run.task === "job_description_analysis"
                                ? "Job description analysis"
                                : "Resume match report"}
                            </h4>
                            <p>
                              {run.promptVersion}
                              {run.model ? ` · ${run.model}` : ""}
                              {run.createdAt.toLocaleString() &&
                                ` · ${run.createdAt.toLocaleString()}`}
                            </p>
                          </div>
                          <UsageSummary run={run} />
                        </header>
                        {run.status === "failed" ? (
                          <p className="history-empty">
                            This run failed. Use Run again to retry with the
                            current profile.
                          </p>
                        ) : run.result ? (
                          run.task === "job_description_analysis" ? (
                            <JobDescriptionResult
                              analysis={run.result as JobDescriptionAnalysis}
                            />
                          ) : (
                            <MatchResult
                              report={run.result as JobMatchReport}
                            />
                          )
                        ) : null}
                      </section>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AnalysisReport({
  analysis,
  match,
}: {
  analysis: JobDescriptionAnalysis;
  match: JobMatchReport | null;
}) {
  return (
    <div className="analysis-report-stack">
      <article className="panel analysis-report-card">
        <div className="analysis-report-title">
          <div>
            <p className="card-kicker">Extracted from the description</p>
            <h3>{analysis.jobTitle.value || "Role title not identified"}</h3>
            <p>{analysis.company.value || "Company not identified"}</p>
          </div>
          <span className="evidence-label">Source-backed</span>
        </div>
        <JobDescriptionResult analysis={analysis} />
      </article>
      {match ? (
        <MatchResult report={match} />
      ) : (
        <aside className="panel no-match-notice">
          <strong>Job analysis complete</strong>
          <p>
            Select a reviewed resume profile and run the analysis again to add
            an evidence-based match report.
          </p>
        </aside>
      )}
    </div>
  );
}

function JobDescriptionResult({
  analysis,
}: {
  analysis: JobDescriptionAnalysis;
}) {
  return (
    <div className="job-description-result-grid">
      <RequirementList
        title="Required skills"
        items={analysis.requiredSkills}
      />
      <RequirementList
        title="Preferred skills"
        items={analysis.preferredSkills}
      />
      {analysis.unclearSkills.length > 0 && (
        <RequirementList
          title="Unclear priority"
          items={analysis.unclearSkills}
        />
      )}
      {analysis.experienceRequirements.length > 0 && (
        <RequirementList
          title="Experience requirements"
          items={analysis.experienceRequirements}
        />
      )}
      {analysis.educationRequirements.length > 0 && (
        <RequirementList
          title="Education requirements"
          items={analysis.educationRequirements}
        />
      )}
      {analysis.responsibilities.length > 0 && (
        <RequirementList
          title="Responsibilities"
          items={analysis.responsibilities}
        />
      )}
    </div>
  );
}

function RequirementList({
  title,
  items,
}: {
  title: string;
  items: Array<{ text: string; sourceQuote: string }>;
}) {
  return (
    <section className="analysis-detail-group">
      <h4>{title}</h4>
      {items.length === 0 ? (
        <p className="muted-copy">None identified.</p>
      ) : (
        <ul>
          {items.map((item, index) => (
            <li key={`${item.text}-${index}`}>
              <strong>{item.text}</strong>
              <blockquote>“{item.sourceQuote}”</blockquote>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MatchResult({ report }: { report: JobMatchReport }) {
  const categories = Object.entries(report.categoryAssessments);
  return (
    <article className="panel match-report-card">
      <div className="analysis-report-title">
        <div>
          <p className="card-kicker">No aggregate score</p>
          <h3>Resume match</h3>
          <p>{report.summary}</p>
        </div>
        <span className="evidence-label">Evidence-based</span>
      </div>

      <div className="match-category-grid">
        {categories.map(([category, assessment]) => (
          <section className="match-category" key={category}>
            <div className="match-category-heading">
              <h4>{category.replaceAll(/([A-Z])/g, " $1")}</h4>
              <span
                className={`assessment-badge assessment-${assessment.status}`}
              >
                {assessment.status.replaceAll("_", " ")}
              </span>
            </div>
            <p>{assessment.explanation}</p>
            <EvidenceList evidence={assessment.resumeEvidence} />
          </section>
        ))}
      </div>

      <div className="match-items-grid">
        <section className="analysis-detail-group">
          <h4>Matched skills</h4>
          {report.matchedSkills.length === 0 ? (
            <p className="muted-copy">
              No required or preferred skills have profile evidence.
            </p>
          ) : (
            <ul className="match-list">
              {report.matchedSkills.map((skill, index) => (
                <li key={`${skill.requirementId}-${index}`}>
                  <div className="match-list-title">
                    <strong>{skill.skill}</strong>
                    <span
                      className={`assessment-badge assessment-${skill.status}`}
                    >
                      {skill.status}
                    </span>
                  </div>
                  <p>{skill.explanation}</p>
                  <EvidenceList evidence={skill.resumeEvidence} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="analysis-detail-group">
          <h4>Missing skills</h4>
          {report.missingSkills.length === 0 ? (
            <p className="muted-copy">
              No missing skill evidence was identified.
            </p>
          ) : (
            <ul className="match-list">
              {report.missingSkills.map((skill) => (
                <li key={skill.requirementId}>
                  <div className="match-list-title">
                    <strong>{skill.skill}</strong>
                    <span className="assessment-badge assessment-not_evidenced">
                      {skill.priority}
                    </span>
                  </div>
                  <p>{skill.explanation}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {report.experienceGaps.length > 0 && (
        <section className="analysis-detail-group">
          <h4>Experience gaps</h4>
          <ul className="match-list">
            {report.experienceGaps.map((gap) => (
              <li key={gap.requirementId}>
                <div className="match-list-title">
                  <strong>{gap.requirement}</strong>
                  <span className={`assessment-badge assessment-${gap.status}`}>
                    {gap.status.replaceAll("_", " ")}
                  </span>
                </div>
                <p>{gap.explanation}</p>
                <EvidenceList evidence={gap.resumeEvidence} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {report.educationGaps.length > 0 && (
        <section className="analysis-detail-group">
          <h4>Education requirements</h4>
          <ul className="match-list">
            {report.educationGaps.map((gap) => (
              <li key={gap.requirementId}>
                <div className="match-list-title">
                  <strong>{gap.requirement}</strong>
                  <span className={`assessment-badge assessment-${gap.status}`}>
                    {gap.status.replaceAll("_", " ")}
                  </span>
                </div>
                <p>{gap.explanation}</p>
                <EvidenceList evidence={gap.resumeEvidence} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="analysis-detail-group recommendations-group">
        <h4>Suggested next steps</h4>
        {report.recommendations.length === 0 ? (
          <p className="muted-copy">No recommendations were generated.</p>
        ) : (
          <ul>
            {report.recommendations.map((recommendation, index) => (
              <li
                key={`${recommendation.relatedRequirementIds.join("-")}-${index}`}
              >
                <strong>{recommendation.action}</strong>
                <p>{recommendation.rationale}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}

function EvidenceList({
  evidence,
}: {
  evidence: Array<{ section: string; label: string; text: string }>;
}) {
  if (evidence.length === 0) return null;
  return (
    <ul className="resume-evidence-list">
      {evidence.map((item, index) => (
        <li key={`${item.section}-${index}`}>
          <span>{item.label}</span>
          <blockquote>“{item.text}”</blockquote>
        </li>
      ))}
    </ul>
  );
}

function UsageSummary({ run }: { run: HistoryEntry }) {
  const totalTokens = (run.inputTokens ?? 0) + (run.outputTokens ?? 0);
  const cost =
    run.estimatedCostMicros === null
      ? null
      : new Intl.NumberFormat(undefined, {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: 4,
          maximumFractionDigits: 4,
        }).format(run.estimatedCostMicros / 1_000_000);
  return (
    <p className="ai-usage-summary">
      {totalTokens > 0
        ? `${totalTokens.toLocaleString()} tokens`
        : "Usage unavailable"}
      {cost ? ` · ${cost}` : ""}
    </p>
  );
}

function errorMessage(code: string) {
  switch (code) {
    case "ai_not_configured":
      return "AI analysis is not configured on the server.";
    case "resume_not_ready":
      return "That resume profile is not ready. Review its parsing status and try again.";
    case "rate_limited":
      return "You have reached the daily analysis limit. Try again later.";
    case "analysis_failed":
      return "The opportunity was saved, but analysis failed. Use Run again to retry.";
    case "invalid_request":
      return "Review the role description and consent before trying again.";
    default:
      return "The analysis could not be completed. Try again.";
  }
}
