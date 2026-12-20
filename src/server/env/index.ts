import "server-only";

import { formatServerEnvIssues, parseServerEnv } from "@/server/env/schema";

export function getServerEnv() {
  const result = parseServerEnv(process.env);

  if (!result.success) {
    throw new Error(
      `Invalid server environment variables: ${formatServerEnvIssues(result.error.issues)}`,
    );
  }

  return result.data;
}
