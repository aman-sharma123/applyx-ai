import "server-only";

import { ZodError } from "zod";
import { isSameOriginMutation } from "@/features/resumes/server/http";
import { JobIntelligenceServiceError } from "@/features/job-intelligence/server/service";
import { AiProviderNotConfiguredError } from "@/server/ai/provider";
import { UnauthorizedError } from "@/server/dal/errors";
import { logger } from "@/server/observability/logger";

export { isSameOriginMutation };

const MAX_JOB_INTELLIGENCE_REQUEST_BYTES = 132 * 1024;

export class JobIntelligenceRequestError extends Error {
  constructor(readonly code: "invalid_request" | "request_too_large") {
    super(code);
    this.name = "JobIntelligenceRequestError";
  }
}

export async function readJobIntelligenceJson(
  request: Request,
): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_JOB_INTELLIGENCE_REQUEST_BYTES
  ) {
    throw new JobIntelligenceRequestError("request_too_large");
  }

  if (!request.body) throw new JobIntelligenceRequestError("invalid_request");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_JOB_INTELLIGENCE_REQUEST_BYTES) {
        await reader.cancel();
        throw new JobIntelligenceRequestError("request_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    throw new JobIntelligenceRequestError("invalid_request");
  }
}

export function jobIntelligenceApiErrorResponse(error: unknown) {
  if (error instanceof UnauthorizedError) {
    logger.warn("authentication_rejected", { code: "unauthorized" });
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (error instanceof JobIntelligenceRequestError) {
    return Response.json(
      { error: error.code },
      {
        status: error.code === "request_too_large" ? 413 : 400,
      },
    );
  }
  if (error instanceof JobIntelligenceServiceError) {
    return Response.json(
      {
        error: error.code,
        ...(error.opportunityId ? { opportunityId: error.opportunityId } : {}),
      },
      {
        status: error.status,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
  if (error instanceof ZodError) {
    return Response.json(
      { error: "invalid_request" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (error instanceof AiProviderNotConfiguredError) {
    return Response.json(
      { error: "ai_not_configured" },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  logger.error("ai_generation_failed", { code: "unavailable" });
  return Response.json(
    { error: "job_intelligence_unavailable" },
    { status: 500, headers: { "Cache-Control": "private, no-store" } },
  );
}
