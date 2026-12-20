import "server-only";

import { requireUserId } from "@/server/auth/session";
import {
  findOpportunityForOwner,
  listOpportunitiesForOwner,
} from "./repository";

export async function listCurrentUserOpportunities() {
  const userId = await requireUserId();
  return listOpportunitiesForOwner(userId);
}

export async function getCurrentUserOpportunity(opportunityId: string) {
  const userId = await requireUserId();
  return findOpportunityForOwner(userId, opportunityId);
}
