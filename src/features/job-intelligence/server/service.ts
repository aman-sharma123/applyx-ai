import "server-only";

import { createHash } from "node:crypto";
import {
  createAndAnalyzeOpportunityInputSchema,
  createResumeEvidenceUnits,
  reanalyzeOpportunityInputSchema,
  type CreateAndAnalyzeOpportunityInput,
  type ReanalyzeOpportunityInput,
} from "@/features/job-intelligence/contracts";
import { AI_PROCESSING_POLICY_VERSION } from "@/features/job-intelligence/privacy";
import {
  createAiRunForOwner,
  createOpportunityForIntelligence,
  countRecentAiRunsForOwner,
  failAiRunForOwner,
  findOpportunityForIntelligence,
  findResumeVersionForIntelligence,
  completeAiRunForOwner,
  type NewAiRunInput,
} from "@/features/job-intelligence/server/repository";
import type { CreateOpportunityInput } from "@/features/opportunities/contracts";
import type { ResumeVersionRecord } from "@/features/resumes/server/repository";
import type { AiAnalysisExecution, AiService } from "@/server/ai/service";
import { jobDescriptionPromptV1 } from "@/server/ai/prompts/job-description/v1";
import { jobMatchPromptV2 } from "@/server/ai/prompts/job-match/v2";
import { logger } from "@/server/observability/logger";

const MAX_AI_RUNS_PER_USER_PER_DAY = 20;
const AI_RUN_WINDOW_MS = 24 * 60 * 60 * 1_000;

export class JobIntelligenceServiceError extends Error {
  constructor(
    readonly code:
      | "invalid_request"
      | "not_found"
      | "resume_not_ready"
      | "rate_limited"
      | "ai_unavailable"
      | "analysis_failed",
    readonly status: 400 | 404 | 409 | 429 | 502 | 503,
    readonly opportunityId?: string,
  ) {
    super(code);
    this.name = "JobIntelligenceServiceError";
  }
}

export interface JobIntelligenceStore {
  createOpportunity(
    ownerId: string,
    input: CreateOpportunityInput,
  ): ReturnType<typeof createOpportunityForIntelligence>;
  findOpportunity(
    ownerId: string,
    opportunityId: string,
  ): ReturnType<typeof findOpportunityForIntelligence>;
  findResumeVersion(
    ownerId: string,
    resumeVersionId: string,
  ): ReturnType<typeof findResumeVersionForIntelligence>;
  countRecentRuns(ownerId: string, since: Date): Promise<number>;
  createRun(ownerId: string, input: NewAiRunInput): Promise<string | null>;
  completeRun<T>(
    ownerId: string,
    runId: string,
    execution: AiAnalysisExecution<T>,
  ): Promise<boolean>;
  failRun(
    ownerId: string,
    runId: string,
    failureCode: string,
  ): Promise<boolean>;
}

const defaultStore: JobIntelligenceStore = {
  createOpportunity: createOpportunityForIntelligence,
  findOpportunity: findOpportunityForIntelligence,
  findResumeVersion: findResumeVersionForIntelligence,
  countRecentRuns: countRecentAiRunsForOwner,
  createRun: createAiRunForOwner,
  completeRun: completeAiRunForOwner,
  failRun: failAiRunForOwner,
};

export interface JobIntelligenceAnalysisResult {
  opportunityId: string;
  jobAnalysis: AiAnalysisExecution<
    Awaited<ReturnType<AiService["analyzeJobDescription"]>>["output"]
  >["output"];
  matchReport:
    | AiAnalysisExecution<
        Awaited<ReturnType<AiService["matchResumeToJob"]>>["output"]
      >["output"]
    | null;
  analysisRunId: string;
  matchRunId: string | null;
}

export class JobIntelligenceService {
  constructor(
    private readonly aiService: AiService,
    private readonly store: JobIntelligenceStore = defaultStore,
  ) {}

  async createAndAnalyzeOpportunity(
    ownerId: string,
    rawInput: CreateAndAnalyzeOpportunityInput,
    options: { signal?: AbortSignal } = {},
  ): Promise<JobIntelligenceAnalysisResult> {
    const input = createAndAnalyzeOpportunityInputSchema.parse(rawInput);
    this.assertConsent(input.privacyPolicyVersion);
    const resumeVersion = await this.getReadyResume(
      ownerId,
      input.resumeVersionId,
    );
    await this.assertUsageLimit(ownerId, resumeVersion ? 2 : 1);

    const opportunity = await this.store.createOpportunity(ownerId, {
      roleTitle: input.roleTitle,
      company: input.company,
      description: input.jobDescription,
    });
    if (!opportunity)
      throw new JobIntelligenceServiceError("ai_unavailable", 503);

    return this.analyzeOpportunity(
      ownerId,
      opportunity.id,
      input.privacyPolicyVersion,
      resumeVersion,
      options.signal,
    );
  }

  async reanalyzeOpportunity(
    ownerId: string,
    opportunityId: string,
    rawInput: ReanalyzeOpportunityInput,
    options: { signal?: AbortSignal } = {},
  ): Promise<JobIntelligenceAnalysisResult> {
    const input = reanalyzeOpportunityInputSchema.parse(rawInput);
    this.assertConsent(input.privacyPolicyVersion);
    const opportunity = await this.store.findOpportunity(
      ownerId,
      opportunityId,
    );
    if (!opportunity) throw new JobIntelligenceServiceError("not_found", 404);
    const resumeVersion = await this.getReadyResume(
      ownerId,
      input.resumeVersionId,
    );
    await this.assertUsageLimit(ownerId, resumeVersion ? 2 : 1);

    return this.analyzeOpportunity(
      ownerId,
      opportunity.id,
      input.privacyPolicyVersion,
      resumeVersion,
      options.signal,
    );
  }

  private async analyzeOpportunity(
    ownerId: string,
    opportunityId: string,
    privacyPolicyVersion: string,
    resumeVersion: ResumeVersionRecord | null,
    signal?: AbortSignal,
  ): Promise<JobIntelligenceAnalysisResult> {
    const opportunity = await this.store.findOpportunity(
      ownerId,
      opportunityId,
    );
    if (!opportunity) throw new JobIntelligenceServiceError("not_found", 404);

    const consentedAt = new Date();
    const analysisInputHash = hashInput("job_description_analysis", {
      jobDescription: opportunity.description,
    });
    const analysisRunId = await this.createRun(ownerId, {
      opportunityId,
      task: "job_description_analysis",
      promptVersion: jobDescriptionPromptV1.version,
      inputHash: analysisInputHash,
      privacyPolicyVersion,
      consentedAt,
    });

    let analysisExecution: Awaited<
      ReturnType<AiService["analyzeJobDescription"]>
    >;
    try {
      analysisExecution = await this.aiService.analyzeJobDescription(
        { jobDescription: opportunity.description },
        { signal },
      );
      await this.completeRun(ownerId, analysisRunId, analysisExecution);
    } catch (error) {
      await this.failRun(ownerId, analysisRunId, error);
      throw this.analysisError(opportunityId, error);
    }

    if (!resumeVersion) {
      return {
        opportunityId,
        jobAnalysis: analysisExecution.output,
        matchReport: null,
        analysisRunId,
        matchRunId: null,
      };
    }

    const resumeProfile = resumeVersion.parsedProfile;
    if (resumeProfile === null) {
      throw new JobIntelligenceServiceError("resume_not_ready", 409);
    }
    const resumeEvidence = createResumeEvidenceUnits(resumeProfile);
    const matchRunId = await this.createRun(ownerId, {
      opportunityId,
      resumeVersionId: resumeVersion.id,
      task: "job_match",
      promptVersion: jobMatchPromptV2.version,
      inputHash: hashInput("job_match", {
        analysis: analysisExecution.output,
        evidence: resumeEvidence,
      }),
      privacyPolicyVersion,
      consentedAt,
    });

    try {
      const matchExecution = await this.aiService.matchResumeToJob(
        {
          jobAnalysis: analysisExecution.output,
          resumeProfile,
        },
        { signal },
      );
      await this.completeRun(ownerId, matchRunId, matchExecution);
      return {
        opportunityId,
        jobAnalysis: analysisExecution.output,
        matchReport: matchExecution.output,
        analysisRunId,
        matchRunId,
      };
    } catch (error) {
      await this.failRun(ownerId, matchRunId, error);
      throw this.analysisError(opportunityId, error);
    }
  }

  private async getReadyResume(
    ownerId: string,
    resumeVersionId: string | null,
  ): Promise<ResumeVersionRecord | null> {
    if (!resumeVersionId) return null;
    const resume = await this.store.findResumeVersion(ownerId, resumeVersionId);
    if (!resume) throw new JobIntelligenceServiceError("not_found", 404);
    if (
      resume.uploadStatus !== "ready" ||
      resume.parseStatus !== "ready" ||
      resume.parsedProfile === null
    ) {
      throw new JobIntelligenceServiceError("resume_not_ready", 409);
    }
    try {
      createResumeEvidenceUnits(resume.parsedProfile);
    } catch {
      throw new JobIntelligenceServiceError("resume_not_ready", 409);
    }
    return resume;
  }

  private async assertUsageLimit(ownerId: string, runsRequired: number) {
    const recentRuns = await this.store.countRecentRuns(
      ownerId,
      new Date(Date.now() - AI_RUN_WINDOW_MS),
    );
    if (recentRuns + runsRequired > MAX_AI_RUNS_PER_USER_PER_DAY) {
      throw new JobIntelligenceServiceError("rate_limited", 429);
    }
  }

  private assertConsent(policyVersion: string) {
    if (policyVersion !== AI_PROCESSING_POLICY_VERSION) {
      throw new JobIntelligenceServiceError("invalid_request", 400);
    }
  }

  private async createRun(
    ownerId: string,
    input: Omit<NewAiRunInput, "provider" | "model">,
  ) {
    const runId = await this.store.createRun(ownerId, input);
    if (!runId) throw new JobIntelligenceServiceError("ai_unavailable", 503);
    return runId;
  }

  private async completeRun<T>(
    ownerId: string,
    runId: string,
    execution: AiAnalysisExecution<T>,
  ) {
    const completed = await this.store.completeRun(ownerId, runId, execution);
    if (!completed)
      throw new JobIntelligenceServiceError("ai_unavailable", 503);
  }

  private async failRun(ownerId: string, runId: string, error: unknown) {
    const failureCode = safeFailureCode(error);
    try {
      await this.store.failRun(ownerId, runId, failureCode);
    } catch {
      logger.error("database_operation_failed", { code: "unavailable" });
    }
    logger.error("ai_generation_failed", {
      code: failureCode === "invalid_output" ? "invalid_output" : "unavailable",
    });
  }

  private analysisError(opportunityId: string, error: unknown) {
    if (error instanceof JobIntelligenceServiceError) return error;
    return new JobIntelligenceServiceError(
      "analysis_failed",
      502,
      opportunityId,
    );
  }
}

function hashInput(task: string, value: unknown): string {
  return createHash("sha256")
    .update(`${task}\0${JSON.stringify(value)}`)
    .digest("hex");
}

function safeFailureCode(error: unknown): string {
  if (
    error instanceof Error &&
    (error.name === "ZodError" ||
      error.name === "JobIntelligenceGroundingError")
  ) {
    return "invalid_output";
  }
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return "timeout";
  }
  return "provider_unavailable";
}
