import "server-only";

import { requirePageUserId } from "@/server/auth/session";
import {
  findOpportunityForOwner,
  listTrackedOpportunityIdsForOwner,
  listOpportunitiesForOwner,
} from "./repository";

export async function listCurrentUserOpportunities() {
  const userId = await requirePageUserId("/opportunities");
  const [opportunities, trackedIds] = await Promise.all([
    listOpportunitiesForOwner(userId),
    listTrackedOpportunityIdsForOwner(userId),
  ]);
  const tracked = new Set(trackedIds);
  return opportunities.map((opportunity) => ({
    ...opportunity,
    isTracked: tracked.has(opportunity.id),
  }));
}

export async function getCurrentUserOpportunity(opportunityId: string) {
  const userId = await requirePageUserId("/opportunities");
  return findOpportunityForOwner(userId, opportunityId);
}
