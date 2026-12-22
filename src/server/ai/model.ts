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

export interface StructuredGenerationMetadata<T> {
  output: T;
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface StructuredTextModel {
  generateStructured<T>(request: StructuredGenerationRequest<T>): Promise<T>;
  generateStructuredWithMetadata?<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<StructuredGenerationMetadata<T>>;
}

export class VercelAiStructuredTextModel implements StructuredTextModel {
  constructor(
    private readonly model: LanguageModel,
    private readonly metadata: {
      provider: string;
      model: string;
      providerOptions?: Record<
        string,
        Record<string, boolean | number | string>
      >;
    },
  ) {}

  async generateStructured<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<T> {
    const generated = await this.generateStructuredWithMetadata(request);
    return generated.output;
  }

  async generateStructuredWithMetadata<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<StructuredGenerationMetadata<T>> {
    const result = await generateText({
      model: this.model,
      system: request.system,
      prompt: request.prompt,
      output: Output.object({ schema: request.schema }),
      maxOutputTokens: request.maxOutputTokens,
      abortSignal: request.abortSignal,
      ...(this.metadata.providerOptions
        ? { providerOptions: this.metadata.providerOptions }
        : {}),
    });

    return {
      output: request.schema.parse(result.output),
      provider: this.metadata.provider,
      model: this.metadata.model,
      inputTokens: result.usage.inputTokens ?? null,
      outputTokens: result.usage.outputTokens ?? null,
    };
  }
}
