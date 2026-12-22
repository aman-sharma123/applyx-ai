import "server-only";

import { createOpenAI } from "@ai-sdk/openai";
import { ApplyxAiService } from "@/server/ai/service";
import { VercelAiStructuredTextModel } from "@/server/ai/model";
import { getServerEnv } from "@/server/env";

export class AiProviderNotConfiguredError extends Error {
  constructor() {
    super("ai_provider_not_configured");
    this.name = "AiProviderNotConfiguredError";
  }
}

let aiService: ApplyxAiService | undefined;

export function isAiConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.AI_PROVIDER &&
    env.AI_MODEL &&
    env.OPENAI_API_KEY &&
    env.AI_INPUT_COST_PER_MILLION_USD !== undefined &&
    env.AI_OUTPUT_COST_PER_MILLION_USD !== undefined,
  );
}

export function getAiService(): ApplyxAiService {
  if (aiService) return aiService;

  const env = getServerEnv();
  if (
    env.AI_PROVIDER !== "openai" ||
    !env.AI_MODEL ||
    !env.OPENAI_API_KEY ||
    env.AI_INPUT_COST_PER_MILLION_USD === undefined ||
    env.AI_OUTPUT_COST_PER_MILLION_USD === undefined
  ) {
    throw new AiProviderNotConfiguredError();
  }

  const openai = createOpenAI({ apiKey: env.OPENAI_API_KEY });

  aiService = new ApplyxAiService(
    new VercelAiStructuredTextModel(openai(env.AI_MODEL), {
      provider: env.AI_PROVIDER,
      model: env.AI_MODEL,
      providerOptions: { openai: { store: false } },
    }),
    {
      inputUsdPerMillionTokens: env.AI_INPUT_COST_PER_MILLION_USD,
      outputUsdPerMillionTokens: env.AI_OUTPUT_COST_PER_MILLION_USD,
    },
  );

  return aiService;
}
