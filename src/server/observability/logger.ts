export type LogEvent =
  | "request_completed"
  | "authentication_rejected"
  | "database_operation_failed"
  | "ai_generation_failed"
  | "resume_upload_failed"
  | "resume_parse_failed";

export type SafeLogContext = {
  requestId?: string;
  durationMs?: number;
  code?: "unauthorized" | "unavailable" | "invalid_output" | "timeout";
};

export function createLogRecord(
  level: "info" | "warn" | "error",
  event: LogEvent,
  context: SafeLogContext = {},
) {
  return {
    level,
    event,
    timestamp: new Date().toISOString(),
    ...(context.requestId && { requestId: context.requestId }),
    ...(typeof context.durationMs === "number" &&
      Number.isFinite(context.durationMs) && {
        durationMs: Math.max(0, Math.round(context.durationMs)),
      }),
    ...(context.code && { code: context.code }),
  };
}

export const logger = {
  info(event: LogEvent, context: SafeLogContext = {}) {
    console.info(JSON.stringify(createLogRecord("info", event, context)));
  },
  warn(event: LogEvent, context: SafeLogContext = {}) {
    console.warn(JSON.stringify(createLogRecord("warn", event, context)));
  },
  error(event: LogEvent, context: SafeLogContext = {}) {
    console.error(JSON.stringify(createLogRecord("error", event, context)));
  },
};
