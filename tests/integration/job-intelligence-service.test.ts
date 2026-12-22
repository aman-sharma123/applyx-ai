import { beforeEach, describe, expect, it } from "vitest";
import {
  assertJobMatchGrounded,
  createResumeEvidenceUnits,
} from "@/features/job-intelligence/contracts";
import { AI_PROCESSING_POLICY_VERSION } from "@/features/job-intelligence/privacy";
import {
  JobIntelligenceService,
  JobIntelligenceServiceError,
  type JobIntelligenceStore,
} from "@/features/job-intelligence/server/service";
import type { AiAnalysisExecution, AiService } from "@/server/ai/service";
import type { ResumeVersionRecord } from "@/features/resumes/server/repository";
import {
  syntheticDataAnalystAnalysis,
  syntheticJobDescriptionCases,
  syntheticMatchCases,
} from "@/server/ai/evaluation/job-intelligence-dataset";

const opportunityId = "00000000-0000-4000-8000-000000000101";
const resumeVersionId = "00000000-0000-4000-8000-000000000102";

const syntheticMatchOutput = {
  summary:
    "Python and PostgreSQL are explicitly documented; dbt and the requested duration are not evidenced.",
  matchedSkills: [
    {
      requirementId: "required-skill-0",
      skill: "Python",
      priority: "required" as const,
      status: "explicit" as const,
      evidenceIds: ["skills-2"],
      explanation: "Python appears in the documented skills list.",
    },
    {
      requirementId: "required-skill-1",
      skill: "PostgreSQL",
      priority: "required" as const,
      status: "explicit" as const,
      evidenceIds: ["skills-3"],
      explanation: "PostgreSQL appears in the documented skills list.",
    },
  ],
  missingSkills: [
    {
      requirementId: "preferred-skill-0",
      skill: "dbt",
      priority: "preferred" as const,
      explanation: "The profile contains no dbt evidence.",
    },
  ],
  experienceGaps: [
    {
      requirementId: "experience-0",
      assessment: {
        status: "not_evidenced" as const,
        evidenceIds: [],
        explanation:
          "The available profile does not establish three years in this work.",
      },
    },
  ],
  educationGaps: [],
  categoryAssessments: {
    skills: {
      status: "explicit" as const,
      evidenceIds: ["skills-2", "skills-3"],
      explanation:
        "Two required skills are named directly; dbt is not evidenced.",
    },
    experience: {
      status: "not_evidenced" as const,
      evidenceIds: [],
      explanation: "The profile does not establish the requested duration.",
    },
    responsibilities: {
      status: "explicit" as const,
      evidenceIds: ["work-experience-6"],
      explanation: "The profile mentions delivering monthly product reports.",
    },
    education: {
      status: "not_applicable" as const,
      evidenceIds: [],
      explanation: "No education requirement was listed.",
    },
    projects: {
      status: "not_applicable" as const,
      evidenceIds: [],
      explanation: "No project requirement was listed.",
    },
  },
  recommendations: [
    {
      action:
        "Add relevant dates if they accurately support the requested experience duration.",
      rationale:
        "The job asks for three years of pipeline experience, which the current profile does not establish.",
      relatedRequirementIds: ["experience-0"],
    },
  ],
};

class FixtureStore implements JobIntelligenceStore {
  readonly runs: Array<{
    ownerId: string;
    input: Parameters<JobIntelligenceStore["createRun"]>[1];
    id: string;
  }> = [];
  readonly completed: Array<{
    ownerId: string;
    id: string;
    execution: unknown;
  }> = [];
  readonly failed: Array<{ ownerId: string; id: string; failureCode: string }> =
    [];
  runCount = 0;
  nextRun = 0;

  opportunity: {
    id: string;
    roleTitle: string;
    company: string | null;
    description: string;
    createdAt: Date;
    updatedAt: Date;
  } = {
    id: opportunityId,
    roleTitle: "Data Analyst",
    company: "Acme Health",
    description: syntheticJobDescriptionCases[0]!.jobDescription,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  resume: ResumeVersionRecord = {
    id: resumeVersionId,
    userId: "owner-1",
    resumeId: "00000000-0000-4000-8000-000000000103",
    versionNumber: 1,
    storageKey: "resumes/test-key",
    fileName: "resume.pdf",
    contentType: "application/pdf",
    fileSizeBytes: 1024,
    sha256: "0".repeat(64),
    uploadStatus: "ready",
    parseStatus: "ready",
    parseErrorCode: null,
    extractedText: "Synthetic private content stays in the test database.",
    parsedProfile: syntheticMatchCases[0]!.resumeProfile,
  };

  async createOpportunity(
    ownerId: string,
    input: { roleTitle: string; company: string | null; description: string },
  ) {
    this.opportunity = { ...this.opportunity, ...input };
    return this.opportunity;
  }

  async findOpportunity(ownerId: string, id: string) {
    return ownerId === "owner-1" && id === this.opportunity.id
      ? this.opportunity
      : null;
  }

  async findResumeVersion(ownerId: string, id: string) {
    return ownerId === this.resume.userId && id === this.resume.id
      ? this.resume
      : null;
  }

  async countRecentRuns() {
    return this.runCount;
  }

  async createRun(
    ownerId: string,
    input: Parameters<JobIntelligenceStore["createRun"]>[1],
  ) {
    const id = `00000000-0000-4000-8000-${String(200 + this.nextRun).padStart(12, "0")}`;
    this.nextRun += 1;
    this.runs.push({ ownerId, input, id });
    return id;
  }

  async completeRun(ownerId: string, id: string, execution: unknown) {
    this.completed.push({ ownerId, id, execution });
    return true;
  }

  async failRun(ownerId: string, id: string, failureCode: string) {
    this.failed.push({ ownerId, id, failureCode });
    return true;
  }
}

function createAiService(options: { failMatch?: boolean } = {}): AiService {
  const matchCase = syntheticMatchCases[0]!;
  const report = assertJobMatchGrounded(
    syntheticMatchOutput,
    syntheticDataAnalystAnalysis,
    createResumeEvidenceUnits(matchCase.resumeProfile),
  );
  return {
    async analyzeJobDescription() {
      return {
        output: syntheticDataAnalystAnalysis,
        promptVersion: "job-description.v1",
        provider: "fixture-provider",
        model: "fixture-model",
        inputTokens: 100,
        outputTokens: 20,
        estimatedCostMicros: 330,
      } satisfies AiAnalysisExecution<typeof syntheticDataAnalystAnalysis>;
    },
    async matchResumeToJob() {
      if (options.failMatch) throw new Error("test provider failure");
      return {
        output: report,
        promptVersion: "job-match.v2",
        provider: "fixture-provider",
        model: "fixture-model",
        inputTokens: 160,
        outputTokens: 80,
        estimatedCostMicros: 960,
      } satisfies AiAnalysisExecution<typeof report>;
    },
    async analyzeJobMatch() {
      throw new Error("Legacy job-match method should not be called.");
    },
  };
}

describe("job intelligence service ownership and history", () => {
  let store: FixtureStore;

  beforeEach(() => {
    store = new FixtureStore();
  });

  it("stores analysis and match runs with owner, consent, and usage metadata", async () => {
    const service = new JobIntelligenceService(createAiService(), store);
    const result = await service.createAndAnalyzeOpportunity("owner-1", {
      roleTitle: "Data Analyst",
      company: "Acme Health",
      jobDescription: syntheticJobDescriptionCases[0]!.jobDescription,
      resumeVersionId,
      consent: true,
      privacyPolicyVersion: AI_PROCESSING_POLICY_VERSION,
    });

    expect(result.opportunityId).toBe(opportunityId);
    expect(result.matchReport?.matchedSkills).toHaveLength(2);
    expect(store.runs).toHaveLength(2);
    expect(store.runs.map((run) => run.input.task)).toEqual([
      "job_description_analysis",
      "job_match",
    ]);
    expect(store.runs.every((run) => run.ownerId === "owner-1")).toBe(true);
    expect(
      store.runs.every(
        (run) =>
          run.input.privacyPolicyVersion === AI_PROCESSING_POLICY_VERSION,
      ),
    ).toBe(true);
    expect(
      store.runs.every((run) => run.input.consentedAt instanceof Date),
    ).toBe(true);
    expect(store.runs[1]?.input.resumeVersionId).toBe(resumeVersionId);
    expect(store.completed).toHaveLength(2);
    expect(store.failed).toHaveLength(0);
  });

  it("rejects another user's opportunity before calling the model", async () => {
    const ai = createAiService();
    let called = false;
    const guardedAi: AiService = {
      ...ai,
      async analyzeJobDescription() {
        called = true;
        return ai.analyzeJobDescription({ jobDescription: "" });
      },
    };
    const service = new JobIntelligenceService(guardedAi, store);

    await expect(
      service.reanalyzeOpportunity("owner-2", opportunityId, {
        resumeVersionId: null,
        consent: true,
        privacyPolicyVersion: AI_PROCESSING_POLICY_VERSION,
      }),
    ).rejects.toMatchObject({ code: "not_found", status: 404 });
    expect(called).toBe(false);
    expect(store.runs).toHaveLength(0);
  });

  it("rejects a resume version owned by another user", async () => {
    const service = new JobIntelligenceService(createAiService(), store);
    await expect(
      service.reanalyzeOpportunity("owner-2", opportunityId, {
        resumeVersionId,
        consent: true,
        privacyPolicyVersion: AI_PROCESSING_POLICY_VERSION,
      }),
    ).rejects.toMatchObject({ code: "not_found", status: 404 });
    expect(store.runs).toHaveLength(0);
  });

  it("records a safe recoverable failure when matching fails", async () => {
    const service = new JobIntelligenceService(
      createAiService({ failMatch: true }),
      store,
    );

    await expect(
      service.createAndAnalyzeOpportunity("owner-1", {
        roleTitle: "Data Analyst",
        company: "Acme Health",
        jobDescription: syntheticJobDescriptionCases[0]!.jobDescription,
        resumeVersionId,
        consent: true,
        privacyPolicyVersion: AI_PROCESSING_POLICY_VERSION,
      }),
    ).rejects.toMatchObject({
      code: "analysis_failed",
      status: 502,
      opportunityId,
    });
    expect(store.completed).toHaveLength(1);
    expect(store.failed).toHaveLength(1);
    expect(store.failed[0]?.failureCode).toBe("provider_unavailable");
  });

  it("enforces the per-user daily run limit before saving a role", async () => {
    store.runCount = 19;
    const service = new JobIntelligenceService(createAiService(), store);

    await expect(
      service.createAndAnalyzeOpportunity("owner-1", {
        roleTitle: "Data Analyst",
        company: "Acme Health",
        jobDescription: syntheticJobDescriptionCases[0]!.jobDescription,
        resumeVersionId,
        consent: true,
        privacyPolicyVersion: AI_PROCESSING_POLICY_VERSION,
      }),
    ).rejects.toBeInstanceOf(JobIntelligenceServiceError);
    expect(store.runs).toHaveLength(0);
  });

  it("requires the currently disclosed processing policy version", async () => {
    const service = new JobIntelligenceService(createAiService(), store);
    await expect(
      service.createAndAnalyzeOpportunity("owner-1", {
        roleTitle: "Data Analyst",
        company: "Acme Health",
        jobDescription: syntheticJobDescriptionCases[0]!.jobDescription,
        resumeVersionId: null,
        consent: true,
        privacyPolicyVersion: "old-policy",
      }),
    ).rejects.toMatchObject({ code: "invalid_request", status: 400 });
    expect(store.runs).toHaveLength(0);
  });
});
