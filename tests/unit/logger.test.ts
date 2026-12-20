import { describe, expect, it } from "vitest";
import { createLogRecord } from "@/server/observability/logger";

describe("privacy-conscious log records", () => {
  it("keeps records to the explicit safe context fields", () => {
    const record = createLogRecord("error", "ai_generation_failed", {
      code: "invalid_output",
      durationMs: 40.4,
    });

    expect(record).toMatchObject({
      level: "error",
      event: "ai_generation_failed",
      code: "invalid_output",
      durationMs: 40,
    });
    expect(JSON.stringify(record)).not.toContain("resume");
  });
});
