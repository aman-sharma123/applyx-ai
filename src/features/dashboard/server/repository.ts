import "server-only";

import { count, eq } from "drizzle-orm";
import { applications, jobOpportunities, resumes } from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";

export async function getDashboardSummaryForOwner(ownerId: string) {
  const database = getDatabase();
  const [opportunityRows, applicationRows, resumeRows] = await Promise.all([
    database
      .select({ value: count() })
      .from(jobOpportunities)
      .where(eq(jobOpportunities.userId, ownerId)),
    database
      .select({ value: count() })
      .from(applications)
      .where(eq(applications.userId, ownerId)),
    database
      .select({ value: count() })
      .from(resumes)
      .where(eq(resumes.userId, ownerId)),
  ]);

  return {
    opportunityCount: opportunityRows[0]?.value ?? 0,
    applicationCount: applicationRows[0]?.value ?? 0,
    resumeCount: resumeRows[0]?.value ?? 0,
  };
}
