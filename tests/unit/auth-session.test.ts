import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAuthMock, headersMock, getSessionMock } = vi.hoisted(() => ({
  getAuthMock: vi.fn(),
  headersMock: vi.fn(),
  getSessionMock: vi.fn(),
}));

vi.mock("@/server/auth/config", () => ({ getAuth: getAuthMock }));
vi.mock("next/headers", () => ({ headers: headersMock }));

import { requireUserId } from "@/server/auth/session";
import { UnauthorizedError } from "@/server/dal/errors";

describe("server session access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    headersMock.mockResolvedValue(new Headers());
    getAuthMock.mockReturnValue({
      api: { getSession: getSessionMock },
    });
  });

  it("returns the user ID from the Better Auth session", async () => {
    getSessionMock.mockResolvedValue({ user: { id: "session-owner" } });

    await expect(requireUserId()).resolves.toBe("session-owner");
    expect(getSessionMock).toHaveBeenCalledWith({
      headers: expect.any(Headers),
    });
  });

  it("rejects requests without a session", async () => {
    getSessionMock.mockResolvedValue(null);

    await expect(requireUserId()).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
