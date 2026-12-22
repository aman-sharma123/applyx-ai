import { expect, test } from "@playwright/test";

test("the real upload form completes the signed upload workflow", async ({
  page,
}) => {
  let startRequest: Record<string, unknown> | null = null;
  let putBodySize = 0;

  await page.route("**/api/resumes/uploads", async (route) => {
    startRequest = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        resumeId: "test-resume",
        versionId: "test-version",
        versionNumber: 1,
        uploadUrl: "https://storage.test/upload",
        expiresInSeconds: 300,
      }),
    });
  });
  await page.route("https://storage.test/upload", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "http://127.0.0.1:3100",
          "Access-Control-Allow-Methods": "PUT",
          "Access-Control-Allow-Headers": "content-type",
        },
      });
      return;
    }
    putBodySize = route.request().postDataBuffer()?.byteLength ?? 0;
    await route.fulfill({
      status: 200,
      headers: { "Access-Control-Allow-Origin": "http://127.0.0.1:3100" },
    });
  });
  await page.route(
    "**/api/resumes/uploads/test-version/finalize",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          versionId: "test-version",
          uploadStatus: "ready",
          parseStatus: "ready",
          parseErrorCode: null,
        }),
      });
    },
  );

  await page.goto("/e2e-resume-upload/resume-upload");
  await page.getByLabel("Resume label").fill("Design portfolio");
  await page.getByLabel("PDF or DOCX · up to 10 MiB").setInputFiles({
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nPrivate test resume"),
  });
  await page.getByRole("button", { name: "Add resume" }).click();

  await expect(
    page.getByText("Resume uploaded and structured data extracted.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(startRequest).toMatchObject({
    title: "Design portfolio",
    fileName: "resume.pdf",
    contentType: "application/pdf",
  });
  expect(putBodySize).toBeGreaterThan(10);
});

test("the upload form rejects a mismatched signature before requesting storage", async ({
  page,
}) => {
  let startRequested = false;
  await page.route("**/api/resumes/uploads", async (route) => {
    startRequested = true;
    await route.fulfill({ status: 500, body: "unexpected" });
  });

  await page.goto("/e2e-resume-upload/resume-upload");
  await page.getByLabel("Resume label").fill("Bad file");
  await page.getByLabel("PDF or DOCX · up to 10 MiB").setInputFiles({
    name: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not a PDF"),
  });
  await page.getByRole("button", { name: "Add resume" }).click();

  await expect(
    page.getByText("This file does not have a valid PDF signature.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(startRequested).toBe(false);
});
