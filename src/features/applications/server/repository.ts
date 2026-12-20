import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { applications, jobOpportunities } from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";
import type { ApplicationStatus } from "@/features/applications/status";

export async function listApplicationsForOwner(ownerId: string) {
  return getDatabase()
    .select({
      id: applications.id,
      status: applications.status,
      createdAt: applications.createdAt,
      updatedAt: applications.updatedAt,
      opportunityId: jobOpportunities.id,
      roleTitle: jobOpportunities.roleTitle,
      company: jobOpportunities.company,
    })
    .from(applications)
    .innerJoin(
      jobOpportunities,
      and(
        eq(applications.opportunityId, jobOpportunities.id),
        eq(applications.userId, jobOpportunities.userId),
      ),
    )
    .where(eq(applications.userId, ownerId))
    .orderBy(desc(applications.updatedAt));
}

export async function createApplicationForOwner(
  ownerId: string,
  opportunityId: string,
) {
  const database = getDatabase();
  const [ownedOpportunity] = await database
    .select({ id: jobOpportunities.id })
    .from(jobOpportunities)
    .where(
      and(
        eq(jobOpportunities.id, opportunityId),
        eq(jobOpportunities.userId, ownerId),
      ),
    )
    .limit(1);

  if (!ownedOpportunity) return false;

  const [existingApplication] = await database
    .select({ id: applications.id })
    .from(applications)
    .where(
      and(
        eq(applications.opportunityId, opportunityId),
        eq(applications.userId, ownerId),
      ),
    )
    .limit(1);

  if (existingApplication) return false;

  const [application] = await database
    .insert(applications)
    .values({ userId: ownerId, opportunityId })
    .returning({ id: applications.id });

  return Boolean(application);
}

export async function updateApplicationStatusForOwner(
  ownerId: string,
  applicationId: string,
  status: ApplicationStatus,
) {
  const [application] = await getDatabase()
    .update(applications)
    .set({ status, updatedAt: new Date() })
    .where(
      and(eq(applications.id, applicationId), eq(applications.userId, ownerId)),
    )
    .returning({ id: applications.id });

  return Boolean(application);
}
