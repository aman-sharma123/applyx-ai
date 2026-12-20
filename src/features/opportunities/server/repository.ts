import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { applications, jobOpportunities } from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";
import type { CreateOpportunityInput } from "@/features/opportunities/contracts";

export async function listOpportunitiesForOwner(ownerId: string) {
  return getDatabase()
    .select({
      id: jobOpportunities.id,
      company: jobOpportunities.company,
      roleTitle: jobOpportunities.roleTitle,
      description: jobOpportunities.description,
      createdAt: jobOpportunities.createdAt,
      updatedAt: jobOpportunities.updatedAt,
    })
    .from(jobOpportunities)
    .where(eq(jobOpportunities.userId, ownerId))
    .orderBy(desc(jobOpportunities.updatedAt));
}

export async function listTrackedOpportunityIdsForOwner(ownerId: string) {
  const rows = await getDatabase()
    .select({ opportunityId: applications.opportunityId })
    .from(applications)
    .where(eq(applications.userId, ownerId));

  return rows.map((row) => row.opportunityId);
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

export async function createOpportunityForOwner(
  ownerId: string,
  input: CreateOpportunityInput,
) {
  const [opportunity] = await getDatabase()
    .insert(jobOpportunities)
    .values({
      userId: ownerId,
      roleTitle: input.roleTitle,
      company: input.company,
      description: input.description,
    })
    .returning({
      id: jobOpportunities.id,
      roleTitle: jobOpportunities.roleTitle,
      company: jobOpportunities.company,
      createdAt: jobOpportunities.createdAt,
    });

  return opportunity ?? null;
}
