import { expect, test } from "@playwright/test";
import { syntheticDataAnalystAnalysis } from "@/server/ai/evaluation/job-intelligence-dataset";
import { AI_PROCESSING_POLICY_VERSION } from "@/features/job-intelligence/privacy";

test("the job analysis workspace submits consent and renders validated output", async ({
  page,
}) => {
  let submittedBody: Record<string, unknown> | null = null;
  await page.route("**/api/job-intelligence/analyze", async (route) => {
    submittedBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        opportunityId: "00000000-0000-4000-8000-000000000101",
        jobAnalysis: syntheticDataAnalystAnalysis,
        matchReport: null,
        analysisRunId: "00000000-0000-4000-8000-000000000102",
        matchRunId: null,
      }),
    });
  });

  await page.goto("/e2e-job-intelligence");
  await page.getByLabel("Role title for your library").fill("Data Analyst");
  await page.getByLabel("Company Optional").fill("Acme Health");
  await page
    .getByRole("textbox", { name: "Job description" })
    .fill(
      "Acme Health is hiring a Data Analyst. The role requires Python and PostgreSQL experience, including at least 3 years building analytics pipelines. Responsibilities include delivering monthly product reports and collaborating with engineering. Preferred skills include dbt.",
    );
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Analyze and save role" }).click();

  await expect(
    page.getByRole("heading", { name: "Data Analyst" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Required skills" }),
  ).toBeVisible();
  await expect(page.getByText("Python", { exact: true })).toBeVisible();
  await expect(page.getByText("Job analysis complete")).toBeVisible();
  expect(submittedBody).toMatchObject({
    roleTitle: "Data Analyst",
    company: "Acme Health",
    resumeVersionId: null,
    consent: true,
    privacyPolicyVersion: AI_PROCESSING_POLICY_VERSION,
  });
});
