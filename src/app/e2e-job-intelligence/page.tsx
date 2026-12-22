import { notFound } from "next/navigation";
import { JobIntelligenceWorkspace } from "@/components/job-intelligence/job-intelligence-workspace";
import { AI_PROCESSING_POLICY_VERSION } from "@/features/job-intelligence/privacy";

export const dynamic = "force-dynamic";

export default function JobIntelligenceTestPage() {
  if (process.env.APPLYX_E2E_TESTS !== "true") notFound();

  return (
    <main className="resume-e2e-harness">
      <p className="eyebrow">LOCAL TEST FIXTURE</p>
      <h1>Job intelligence workflow test</h1>
      <p>Test-only harness for the real job analysis workspace.</p>
      <JobIntelligenceWorkspace
        aiConfigured
        opportunities={[]}
        privacyPolicyVersion={AI_PROCESSING_POLICY_VERSION}
        resumeVersions={[]}
      />
    </main>
  );
}
