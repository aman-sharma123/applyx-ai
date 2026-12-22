import "server-only";

import {
  analyzeJobDescriptionInputSchema,
  assertJobDescriptionGrounded,
  assertJobMatchGrounded,
  createJobRequirementIds,
  createResumeEvidenceUnits,
  jobDescriptionAnalysisSchema,
  jobMatchModelOutputSchema,
  matchResumeToJobInputSchema,
  type AnalyzeJobDescriptionInput,
  type JobDescriptionAnalysis,
  type MatchResumeToJobInput,
  type JobMatchReport,
} from "@/features/job-intelligence/contracts";
import {
  analyzeJobMatchInputSchema,
  assertGroundedEvidence,
  jobMatchResultSchema,
  type AnalyzeJobMatchInput,
  type JobMatchResult,
} from "@/features/job-matching/contracts";
import { jobDescriptionPromptV1 } from "@/server/ai/prompts/job-description/v1";
import { jobMatchPromptV1 } from "@/server/ai/prompts/job-match/v1";
import { jobMatchPromptV2 } from "@/server/ai/prompts/job-match/v2";
import type {
  StructuredGenerationMetadata,
  StructuredGenerationRequest,
  StructuredTextModel,
} from "@/server/ai/model";

export interface AiPricingConfiguration {
  inputUsdPerMillionTokens: number;
  outputUsdPerMillionTokens: number;
}

export interface AiAnalysisExecution<T> {
  output: T;
  promptVersion: string;
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  estimatedCostMicros: number | null;
}

export interface AiService {
  analyzeJobDescription(
    input: AnalyzeJobDescriptionInput,
    options?: { signal?: AbortSignal },
  ): Promise<AiAnalysisExecution<JobDescriptionAnalysis>>;
  matchResumeToJob(
    input: MatchResumeToJobInput,
    options?: { signal?: AbortSignal },
  ): Promise<AiAnalysisExecution<JobMatchReport>>;
  analyzeJobMatch(
    input: AnalyzeJobMatchInput,
    options?: { signal?: AbortSignal },
  ): Promise<JobMatchResult>;
}

export class ApplyxAiService implements AiService {
  constructor(
    private readonly model: StructuredTextModel,
    private readonly pricing?: AiPricingConfiguration,
  ) {}

  async analyzeJobDescription(
    rawInput: AnalyzeJobDescriptionInput,
    options: { signal?: AbortSignal } = {},
  ): Promise<AiAnalysisExecution<JobDescriptionAnalysis>> {
    const input = analyzeJobDescriptionInputSchema.parse(rawInput);
    const generated = await this.generate({
      system: jobDescriptionPromptV1.system,
      prompt: jobDescriptionPromptV1.buildPrompt(input.jobDescription),
      schema: jobDescriptionAnalysisSchema,
      maxOutputTokens: 2_000,
      abortSignal: options.signal,
    });
    const output = assertJobDescriptionGrounded(
      jobDescriptionAnalysisSchema.parse(generated.output),
      input.jobDescription,
    );

    return this.execution(output, jobDescriptionPromptV1.version, generated);
  }

  async matchResumeToJob(
    rawInput: MatchResumeToJobInput,
    options: { signal?: AbortSignal } = {},
  ): Promise<AiAnalysisExecution<JobMatchReport>> {
    const input = matchResumeToJobInputSchema.parse(rawInput);
    const evidenceUnits = createResumeEvidenceUnits(input.resumeProfile);
    const generated = await this.generate({
      system: jobMatchPromptV2.system,
      prompt: jobMatchPromptV2.buildPrompt({
        requirements: createJobRequirementIds(input.jobAnalysis),
        resumeEvidence: evidenceUnits,
      }),
      schema: jobMatchModelOutputSchema,
      maxOutputTokens: 2_800,
      abortSignal: options.signal,
    });
    const modelOutput = jobMatchModelOutputSchema.parse(generated.output);
    const output = assertJobMatchGrounded(
      modelOutput,
      input.jobAnalysis,
      evidenceUnits,
    );

    return this.execution(output, jobMatchPromptV2.version, generated);
  }

  async analyzeJobMatch(
    rawInput: AnalyzeJobMatchInput,
    options: { signal?: AbortSignal } = {},
  ): Promise<JobMatchResult> {
    const input = analyzeJobMatchInputSchema.parse(rawInput);
    const generated = await this.model.generateStructured({
      system: jobMatchPromptV1.system,
      prompt: jobMatchPromptV1.buildPrompt(input),
      schema: jobMatchResultSchema,
      maxOutputTokens: 2_000,
      abortSignal: options.signal,
    });

    const validated = jobMatchResultSchema.parse(generated);
    return assertGroundedEvidence(validated, input);
  }

  private async generate<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<StructuredGenerationMetadata<T>> {
    if (this.model.generateStructuredWithMetadata) {
      return this.model.generateStructuredWithMetadata(request);
    }

    return {
      output: await this.model.generateStructured(request),
      provider: "test",
      model: "test",
      inputTokens: null,
      outputTokens: null,
    };
  }

  private execution<T>(
    output: T,
    promptVersion: string,
    generated: StructuredGenerationMetadata<unknown>,
  ): AiAnalysisExecution<T> {
    return {
      output,
      promptVersion,
      provider: generated.provider,
      model: generated.model,
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
      estimatedCostMicros: estimateCostMicros(generated, this.pricing),
    };
  }
}

function estimateCostMicros(
  generated: Pick<
    StructuredGenerationMetadata<unknown>,
    "inputTokens" | "outputTokens"
  >,
  pricing: AiPricingConfiguration | undefined,
): number | null {
  if (
    !pricing ||
    generated.inputTokens === null ||
    generated.outputTokens === null
  ) {
    return null;
  }

  return Math.round(
    generated.inputTokens * pricing.inputUsdPerMillionTokens +
      generated.outputTokens * pricing.outputUsdPerMillionTokens,
  );
}
