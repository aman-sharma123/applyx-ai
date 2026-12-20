import "server-only";

import { Output, generateText, type LanguageModel } from "ai";
import type { z } from "zod";

export interface StructuredGenerationRequest<T> {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  maxOutputTokens: number;
  abortSignal?: AbortSignal;
}

export interface StructuredTextModel {
  generateStructured<T>(request: StructuredGenerationRequest<T>): Promise<T>;
}

export class VercelAiStructuredTextModel implements StructuredTextModel {
  constructor(private readonly model: LanguageModel) {}

  async generateStructured<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<T> {
    const result = await generateText({
      model: this.model,
      system: request.system,
      prompt: request.prompt,
      output: Output.object({ schema: request.schema }),
      maxOutputTokens: request.maxOutputTokens,
      abortSignal: request.abortSignal,
    });

    return request.schema.parse(result.output);
  }
}
