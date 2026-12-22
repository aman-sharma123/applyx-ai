import "server-only";

import { UnauthorizedError } from "@/server/dal/errors";
import { logger } from "@/server/observability/logger";
import { ResumeServiceError } from "@/features/resumes/server/service";

export function isSameOriginMutation(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return request.headers.get("sec-fetch-site") !== "cross-site";
  }

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function resumeApiErrorResponse(error: unknown) {
  if (error instanceof UnauthorizedError) {
    logger.warn("authentication_rejected", { code: "unauthorized" });
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (error instanceof ResumeServiceError) {
    return Response.json({ error: error.code }, { status: error.status });
  }

  logger.error("resume_upload_failed", { code: "unavailable" });
  return Response.json({ error: "resume_operation_failed" }, { status: 500 });
}
