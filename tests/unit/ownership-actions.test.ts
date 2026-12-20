import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireUserIdMock,
  createOpportunityMock,
  createApplicationMock,
  updateApplicationMock,
  revalidatePathMock,
} = vi.hoisted(() => ({
  requireUserIdMock: vi.fn(),
  createOpportunityMock: vi.fn(),
  createApplicationMock: vi.fn(),
  updateApplicationMock: vi.fn(),
  revalidatePathMock: vi.fn(),
}));

vi.mock("@/server/auth/session", () => ({ requireUserId: requireUserIdMock }));
vi.mock("@/features/opportunities/server/repository", () => ({
  createOpportunityForOwner: createOpportunityMock,
}));
vi.mock("@/features/applications/server/repository", () => ({
  createApplicationForOwner: createApplicationMock,
  updateApplicationStatusForOwner: updateApplicationMock,
}));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

import {
  createApplicationAction,
  updateApplicationStatusAction,
} from "@/features/applications/server/actions";
import { createOpportunityAction } from "@/features/opportunities/server/actions";
import { UnauthorizedError } from "@/server/dal/errors";

const opportunityId = "8d85475c-1443-4a1d-8f3d-c5c0c5d1a93d";
const applicationId = "95eb8632-3f85-49dc-9c3b-0c7f74d91a0f";

describe("owner-scoped server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserIdMock.mockResolvedValue("owner-from-session");
    createOpportunityMock.mockResolvedValue({ id: opportunityId });
    createApplicationMock.mockResolvedValue(true);
    updateApplicationMock.mockResolvedValue(true);
  });

  it("uses the session owner when creating an opportunity", async () => {
    const formData = new FormData();
    formData.set("roleTitle", "Product designer");
    formData.set("company", "Northstar Studio");
    formData.set(
      "description",
      "A product design role with research and systems work.",
    );
    formData.set("userId", "attacker-controlled-owner");

    const state = await createOpportunityAction({ status: "idle" }, formData);

    expect(state.status).toBe("success");
    expect(createOpportunityMock).toHaveBeenCalledWith("owner-from-session", {
      roleTitle: "Product designer",
      company: "Northstar Studio",
      description: "A product design role with research and systems work.",
    });
  });

  it("uses the session owner when tracking an opportunity", async () => {
    const formData = new FormData();
    formData.set("opportunityId", opportunityId);
    formData.set("userId", "attacker-controlled-owner");

    const state = await createApplicationAction({ status: "idle" }, formData);

    expect(state.status).toBe("success");
    expect(createApplicationMock).toHaveBeenCalledWith(
      "owner-from-session",
      opportunityId,
    );
  });

  it("scopes status updates to the session owner", async () => {
    const formData = new FormData();
    formData.set("applicationId", applicationId);
    formData.set("status", "interviewing");
    formData.set("userId", "attacker-controlled-owner");

    const state = await updateApplicationStatusAction(
      { status: "idle" },
      formData,
    );

    expect(state.status).toBe("success");
    expect(updateApplicationMock).toHaveBeenCalledWith(
      "owner-from-session",
      applicationId,
      "interviewing",
    );
  });

  it("rejects invalid opportunity input before writing", async () => {
    const formData = new FormData();
    formData.set("roleTitle", "x");
    formData.set("company", "");
    formData.set("description", "too short");

    const state = await createOpportunityAction({ status: "idle" }, formData);

    expect(state.status).toBe("error");
    expect(createOpportunityMock).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated mutations before writing", async () => {
    requireUserIdMock.mockRejectedValue(new UnauthorizedError());
    const formData = new FormData();
    formData.set("roleTitle", "Product designer");
    formData.set("company", "");
    formData.set(
      "description",
      "A product role with research and systems work.",
    );

    const state = await createOpportunityAction({ status: "idle" }, formData);

    expect(state.status).toBe("error");
    expect(createOpportunityMock).not.toHaveBeenCalled();
  });
});
