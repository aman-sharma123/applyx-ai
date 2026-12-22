import { notFound } from "next/navigation";
import { ResumeUploadForm } from "@/components/resumes/resume-upload-form";

export const dynamic = "force-dynamic";

export default function ResumeUploadTestPage() {
  if (process.env.APPLYX_E2E_TESTS !== "true") {
    notFound();
  }

  return (
    <main className="resume-e2e-harness">
      <p className="eyebrow">LOCAL TEST FIXTURE</p>
      <h1>Resume upload workflow test</h1>
      <p>Test-only harness for the real upload form component.</p>
      <ResumeUploadForm />
    </main>
  );
}
