import "server-only";

import { requirePageUserId } from "@/server/auth/session";
import { listApplicationsForOwner } from "@/features/applications/server/repository";

export async function listCurrentUserApplications() {
  const ownerId = await requirePageUserId("/applications");
  return listApplicationsForOwner(ownerId);
}
