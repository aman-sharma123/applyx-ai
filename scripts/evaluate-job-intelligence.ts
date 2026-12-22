import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  try {
    const [{ getAiService }, { runJobIntelligenceEvaluation }] =
      await Promise.all([
        import("@/server/ai/provider"),
        import("@/server/ai/evaluation/job-intelligence-run"),
      ]);
    const report = await runJobIntelligenceEvaluation(getAiService());

    console.log(JSON.stringify(report, null, 2));
    if (report.passedCases !== report.caseCount) process.exitCode = 1;
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "AiProviderNotConfiguredError"
    ) {
      console.error(
        "Configure the server-side AI provider variables before running the synthetic live evaluation.",
      );
    } else {
      console.error(
        "The synthetic live evaluation failed. Prompt and provider error details were omitted.",
      );
    }
    process.exitCode = 1;
  }
}

void main();
