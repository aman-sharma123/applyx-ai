import { expect, test } from "@playwright/test";

test("the public shell presents the ApplyX AI product clearly", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Make your next move with more clarity.",
    }),
  ).toBeVisible();
  await expect(page.getByRole("navigation")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "The workspace", exact: true }),
  ).toHaveAttribute("href", "#workspace");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/login",
  );
});

test("the shell remains readable at a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Make your next move with more clarity.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Create your workspace", exact: true }),
  ).toBeVisible();

  const hasHorizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test("authentication pages expose sign-in and account creation forms", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Pick up where you left off." }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();

  await page.goto("/sign-up");
  await expect(
    page.getByRole("heading", { name: "Start with a clearer view." }),
  ).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
});

test("workspace routes redirect unauthenticated visitors to sign in", async ({
  page,
}) => {
  await page.goto("/applications");

  await expect(page).toHaveURL(/\/login\?/);
  await expect(
    page.getByRole("heading", { name: "Pick up where you left off." }),
  ).toBeVisible();
});
