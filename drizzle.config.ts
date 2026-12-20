import { config as loadDotEnv } from "dotenv";

loadDotEnv({ path: [".env.local", ".env"] });

import { defineConfig } from "drizzle-kit";
import { databaseUrlSchema } from "./src/server/env/schema";

const databaseUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;

if (!databaseUrl || !databaseUrlSchema.safeParse(databaseUrl).success) {
  throw new Error(
    "Drizzle requires a valid DATABASE_URL or DIRECT_DATABASE_URL. Values are not included in this message.",
  );
}

export default defineConfig({
  schema: "./src/server/db/schema/index.ts",
  out: "./src/server/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: databaseUrl },
});
