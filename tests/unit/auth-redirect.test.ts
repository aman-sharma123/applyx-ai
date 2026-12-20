import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/server/auth/redirect";

describe("safeInternalPath", () => {
  it("keeps safe internal paths with query parameters", () => {
    expect(safeInternalPath("/applications?status=applied#recent")).toBe(
      "/applications?status=applied#recent",
    );
  });

  it.each([
    "https://example.com/account",
    "//example.com/account",
    "/\\example.com/account",
    "javascript:alert(1)",
    undefined,
  ])("falls back for an unsafe destination: %s", (value) => {
    expect(safeInternalPath(value)).toBe("/dashboard");
  });
});
