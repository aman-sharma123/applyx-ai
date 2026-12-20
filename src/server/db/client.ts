import "server-only";

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/server/db/schema";
import { getServerEnv } from "@/server/env";

function createDatabase() {
  const env = getServerEnv();
  const client = postgres(env.DATABASE_URL, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });

  return drizzle({ client, schema });
}

type Database = ReturnType<typeof createDatabase>;
let database: Database | undefined;

export function getDatabase(): Database {
  database ??= createDatabase();
  return database;
}
