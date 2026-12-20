import "server-only";

import { requirePageUserId } from "@/server/auth/session";
import { listResumesForOwner } from "@/features/resumes/server/repository";

export async function listCurrentUserResumes() {
  const ownerId = await requirePageUserId("/resumes");
  return listResumesForOwner(ownerId);
}
