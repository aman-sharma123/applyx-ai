import { describe, expect, it } from "vitest";
import { formatServerEnvIssues, parseServerEnv } from "@/server/env/schema";

describe("server environment validation", () => {
  it("accepts the required server settings", () => {
    const result = parseServerEnv({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://local:local@localhost:5432/applyx_test",
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET: "a-test-only-secret-with-more-than-32-characters",
    });

    expect(result.success).toBe(true);
  });

  it("reports variable names without echoing their values", () => {
    const result = parseServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "not-a-database-secret-value",
      BETTER_AUTH_URL: "not-a-valid-url",
      BETTER_AUTH_SECRET: "short-secret-value",
    });

    expect(result.success).toBe(false);
    if (result.success) return;

    const message = formatServerEnvIssues(result.error.issues);
    expect(message).toContain("DATABASE_URL");
    expect(message).toContain("BETTER_AUTH_URL");
    expect(message).toContain("BETTER_AUTH_SECRET");
    expect(message).not.toContain("not-a-database-secret-value");
    expect(message).not.toContain("short-secret-value");
  });
});
