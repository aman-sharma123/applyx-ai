import "server-only";

import { listResumesForOwner } from "@/features/resumes/server/repository";
import { isAiConfigured } from "@/server/ai/provider";
import { requirePageUserId } from "@/server/auth/session";
import { listJobIntelligenceForOwner } from "./repository";

export async function getCurrentUserJobIntelligenceWorkspace() {
  const ownerId = await requirePageUserId("/job-intelligence");
  const [opportunities, resumes] = await Promise.all([
    listJobIntelligenceForOwner(ownerId),
    listResumesForOwner(ownerId),
  ]);

  const resumeVersions = resumes.flatMap((resume) =>
    resume.versions
      .filter(
        (version) =>
          version.uploadStatus === "ready" &&
          version.parseStatus === "ready" &&
          Boolean(version.latestProfile?.profile),
      )
      .map((version) => ({
        id: version.id,
        label: `${resume.title} · v${version.versionNumber}`,
      })),
  );

  return { opportunities, resumeVersions, aiConfigured: isAiConfigured() };
}
