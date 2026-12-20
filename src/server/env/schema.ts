import { z } from "zod";

export const databaseUrlSchema = z
  .string()
  .url()
  .refine(
    (value) =>
      value.startsWith("postgres://") || value.startsWith("postgresql://"),
    "Expected a PostgreSQL connection URL",
  );

export const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: databaseUrlSchema,
  DIRECT_DATABASE_URL: databaseUrlSchema.optional(),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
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
