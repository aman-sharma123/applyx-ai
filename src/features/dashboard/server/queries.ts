import "server-only";

import { requirePageUserId } from "@/server/auth/session";
import { getDashboardSummaryForOwner } from "@/features/dashboard/server/repository";

export async function getCurrentUserDashboardSummary() {
  const ownerId = await requirePageUserId("/dashboard");
  return getDashboardSummaryForOwner(ownerId);
}
