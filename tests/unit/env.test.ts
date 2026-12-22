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

  it("requires all private storage settings together", () => {
    const result = parseServerEnv({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://local:local@localhost:5432/applyx_test",
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET: "a-test-only-secret-with-more-than-32-characters",
      RESUME_STORAGE_ENDPOINT: "https://storage.example.invalid",
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    const message = formatServerEnvIssues(result.error.issues);
    expect(message).toContain("RESUME_STORAGE_REGION");
    expect(message).toContain("RESUME_STORAGE_BUCKET");
    expect(message).toContain("RESUME_STORAGE_ACCESS_KEY_ID");
    expect(message).toContain("RESUME_STORAGE_SECRET_ACCESS_KEY");
    expect(message).not.toContain("storage.example.invalid");
  });

  it("accepts a complete private storage configuration", () => {
    const result = parseServerEnv({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://local:local@localhost:5432/applyx_test",
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET: "a-test-only-secret-with-more-than-32-characters",
      RESUME_STORAGE_ENDPOINT: "https://storage.example.invalid",
      RESUME_STORAGE_REGION: "auto",
      RESUME_STORAGE_BUCKET: "resume-test-bucket",
      RESUME_STORAGE_ACCESS_KEY_ID: "test-access-key",
      RESUME_STORAGE_SECRET_ACCESS_KEY: "test-secret-key",
    });

    expect(result.success).toBe(true);
  });

  it("requires a complete AI provider and pricing configuration", () => {
    const result = parseServerEnv({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://local:local@localhost:5432/applyx_test",
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET: "a-test-only-secret-with-more-than-32-characters",
      AI_PROVIDER: "openai",
      AI_MODEL: "gpt-5.4-mini",
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    const message = formatServerEnvIssues(result.error.issues);
    expect(message).toContain("OPENAI_API_KEY");
    expect(message).toContain("AI_INPUT_COST_PER_MILLION_USD");
    expect(message).toContain("AI_OUTPUT_COST_PER_MILLION_USD");
    expect(message).not.toContain("gpt-5.4-mini");
  });

  it("accepts complete server-side AI settings without echoing the key", () => {
    const result = parseServerEnv({
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://local:local@localhost:5432/applyx_test",
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET: "a-test-only-secret-with-more-than-32-characters",
      AI_PROVIDER: "openai",
      AI_MODEL: "gpt-5.4-mini",
      OPENAI_API_KEY: "test-provider-key",
      AI_INPUT_COST_PER_MILLION_USD: "1.50",
      AI_OUTPUT_COST_PER_MILLION_USD: "9.00",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.OPENAI_API_KEY).toBe("test-provider-key");
      expect(result.data.AI_INPUT_COST_PER_MILLION_USD).toBe(1.5);
    }
  });
});
