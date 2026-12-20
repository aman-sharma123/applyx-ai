import "server-only";

import { desc, eq } from "drizzle-orm";
import { resumes } from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";

export async function listResumesForOwner(ownerId: string) {
  return getDatabase()
    .select({
      id: resumes.id,
      title: resumes.title,
      createdAt: resumes.createdAt,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(eq(resumes.userId, ownerId))
    .orderBy(desc(resumes.updatedAt));
}
