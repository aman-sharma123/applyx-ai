import { z } from "zod";

export const databaseUrlSchema = z
  .string()
  .url()
  .refine(
    (value) =>
      value.startsWith("postgres://") || value.startsWith("postgresql://"),
    "Expected a PostgreSQL connection URL",
  );

export const serverEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: databaseUrlSchema,
    DIRECT_DATABASE_URL: databaseUrlSchema.optional(),
    BETTER_AUTH_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    RESUME_STORAGE_ENDPOINT: z
      .url()
      .refine((value) => ["http:", "https:"].includes(new URL(value).protocol))
      .optional(),
    RESUME_STORAGE_REGION: z.string().trim().min(1).max(80).optional(),
    RESUME_STORAGE_BUCKET: z.string().trim().min(3).max(63).optional(),
    RESUME_STORAGE_ACCESS_KEY_ID: z.string().min(1).optional(),
    RESUME_STORAGE_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    AI_PROVIDER: z.enum(["openai"]).optional(),
    AI_MODEL: z.string().trim().min(1).max(120).optional(),
    OPENAI_API_KEY: z.string().min(1).optional(),
    AI_INPUT_COST_PER_MILLION_USD: z
      .string()
      .regex(/^\d+(?:\.\d{1,6})?$/)
      .transform(Number)
      .refine((value) => value <= 10_000)
      .optional(),
    AI_OUTPUT_COST_PER_MILLION_USD: z
      .string()
      .regex(/^\d+(?:\.\d{1,6})?$/)
      .transform(Number)
      .refine((value) => value <= 10_000)
      .optional(),
  })
  .superRefine((env, context) => {
    const storageNames = [
      "RESUME_STORAGE_ENDPOINT",
      "RESUME_STORAGE_REGION",
      "RESUME_STORAGE_BUCKET",
      "RESUME_STORAGE_ACCESS_KEY_ID",
      "RESUME_STORAGE_SECRET_ACCESS_KEY",
    ] as const;
    const hasAnyStorageSetting = storageNames.some((name) =>
      Boolean(env[name]),
    );

    if (hasAnyStorageSetting) {
      for (const name of storageNames) {
        if (!env[name]) {
          context.addIssue({
            code: "custom",
            path: [name],
            message: "All resume storage settings are required together.",
          });
        }
      }
    }

    const aiNames = [
      "AI_PROVIDER",
      "AI_MODEL",
      "OPENAI_API_KEY",
      "AI_INPUT_COST_PER_MILLION_USD",
      "AI_OUTPUT_COST_PER_MILLION_USD",
    ] as const;
    const hasAnyAiSetting = aiNames.some((name) => env[name] !== undefined);

    if (hasAnyAiSetting) {
      for (const name of aiNames) {
        if (env[name] === undefined || env[name] === "") {
          context.addIssue({
            code: "custom",
            path: [name],
            message: "All AI provider settings are required together.",
          });
        }
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(input: NodeJS.ProcessEnv) {
  return serverEnvSchema.safeParse(input);
}

export function formatServerEnvIssues(
  issues: ReadonlyArray<{ path: PropertyKey[] }>,
): string {
  const names = [...new Set(issues.map((issue) => issue.path.join(".")))];
  return names.length === 0 ? "unknown variables" : names.join(", ");
}
