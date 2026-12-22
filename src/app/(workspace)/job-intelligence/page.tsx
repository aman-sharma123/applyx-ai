import { JobIntelligenceWorkspace } from "@/components/job-intelligence/job-intelligence-workspace";
import { AI_PROCESSING_POLICY_VERSION } from "@/features/job-intelligence/privacy";
import { getCurrentUserJobIntelligenceWorkspace } from "@/features/job-intelligence/server/queries";

export default async function JobIntelligencePage() {
  const { opportunities, resumeVersions, aiConfigured } =
    await getCurrentUserJobIntelligenceWorkspace();

  return (
    <JobIntelligenceWorkspace
      aiConfigured={aiConfigured}
      opportunities={opportunities}
      privacyPolicyVersion={AI_PROCESSING_POLICY_VERSION}
      resumeVersions={resumeVersions}
    />
  );
}
