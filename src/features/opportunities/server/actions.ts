"use server";

import { revalidatePath } from "next/cache";
import {
  createOpportunitySchema,
  type OpportunityActionState,
} from "@/features/opportunities/contracts";
import { createOpportunityForOwner } from "@/features/opportunities/server/repository";
import { requireUserId } from "@/server/auth/session";
import { UnauthorizedError } from "@/server/dal/errors";
import { logger } from "@/server/observability/logger";

export async function createOpportunityAction(
  _previousState: OpportunityActionState,
  formData: FormData,
): Promise<OpportunityActionState> {
  let ownerId: string;
  try {
    ownerId = await requireUserId();
  } catch (error) {
    if (!(error instanceof UnauthorizedError)) {
      logger.error("database_operation_failed", { code: "unavailable" });
    }
    return {
      status: "error",
      message: "Your session expired. Sign in and try again.",
    };
  }

  const parsed = createOpportunitySchema.safeParse({
    roleTitle: formData.get("roleTitle"),
    company: formData.get("company") ?? "",
    description: formData.get("description"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message:
        "Add a role title and a job description of at least 20 characters.",
    };
  }

  try {
    const opportunity = await createOpportunityForOwner(ownerId, parsed.data);
    if (!opportunity) {
      return {
        status: "error",
        message: "The opportunity could not be saved.",
      };
    }
    revalidatePath("/opportunities");
    revalidatePath("/dashboard");
    return {
      status: "success",
      message: "Opportunity saved to your workspace.",
    };
  } catch {
    logger.error("database_operation_failed", { code: "unavailable" });
    return {
      status: "error",
      message: "We couldn't save this opportunity. Try again.",
    };
  }
}
