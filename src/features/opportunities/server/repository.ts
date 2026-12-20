import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { jobOpportunities } from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";

export async function listOpportunitiesForOwner(ownerId: string) {
  return getDatabase()
    .select({
      id: jobOpportunities.id,
      company: jobOpportunities.company,
      roleTitle: jobOpportunities.roleTitle,
      createdAt: jobOpportunities.createdAt,
      updatedAt: jobOpportunities.updatedAt,
    })
    .from(jobOpportunities)
    .where(eq(jobOpportunities.userId, ownerId))
    .orderBy(desc(jobOpportunities.updatedAt));
}

export async function findOpportunityForOwner(
  ownerId: string,
  opportunityId: string,
) {
  const [opportunity] = await getDatabase()
    .select({
      id: jobOpportunities.id,
      company: jobOpportunities.company,
      roleTitle: jobOpportunities.roleTitle,
      description: jobOpportunities.description,
      createdAt: jobOpportunities.createdAt,
      updatedAt: jobOpportunities.updatedAt,
    })
    .from(jobOpportunities)
    .where(
      and(
        eq(jobOpportunities.userId, ownerId),
        eq(jobOpportunities.id, opportunityId),
      ),
    )
    .limit(1);

  return opportunity ?? null;
}
