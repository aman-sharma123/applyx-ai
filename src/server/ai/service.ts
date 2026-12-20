import "server-only";

import {
  analyzeJobMatchInputSchema,
  assertGroundedEvidence,
  jobMatchResultSchema,
  type AnalyzeJobMatchInput,
  type JobMatchResult,
} from "@/features/job-matching/contracts";
import { jobMatchPromptV1 } from "@/server/ai/prompts/job-match/v1";
import type { StructuredTextModel } from "@/server/ai/model";

export interface AiService {
  analyzeJobMatch(
    input: AnalyzeJobMatchInput,
    options?: { signal?: AbortSignal },
  ): Promise<JobMatchResult>;
}

export class ApplyxAiService implements AiService {
  constructor(private readonly model: StructuredTextModel) {}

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
}
