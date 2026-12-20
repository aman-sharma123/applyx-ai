"use server";

import { revalidatePath } from "next/cache";
import {
  applicationStatusSchema,
  type ApplicationActionState,
} from "@/features/applications/contracts";
import {
  createApplicationForOwner,
  updateApplicationStatusForOwner,
} from "@/features/applications/server/repository";
import { requireUserId } from "@/server/auth/session";
import { UnauthorizedError } from "@/server/dal/errors";
import { logger } from "@/server/observability/logger";
import { z } from "zod";

const opportunityIdSchema = z.uuid();
const applicationIdSchema = z.uuid();

export async function createApplicationAction(
  _previousState: ApplicationActionState,
  formData: FormData,
): Promise<ApplicationActionState> {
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

  const opportunityId = opportunityIdSchema.safeParse(
    formData.get("opportunityId"),
  );
  if (!opportunityId.success) {
    return {
      status: "error",
      message: "This opportunity is no longer available.",
    };
  }

  try {
    const created = await createApplicationForOwner(
      ownerId,
      opportunityId.data,
    );
    if (!created) {
      return {
        status: "error",
        message: "This opportunity is not in your workspace.",
      };
    }
    revalidatePath("/applications");
    revalidatePath("/dashboard");
    return { status: "success", message: "Added to your application tracker." };
  } catch {
    logger.error("database_operation_failed", { code: "unavailable" });
    return {
      status: "error",
      message: "We couldn't track this opportunity. Try again.",
    };
  }
}

export async function updateApplicationStatusAction(
  _previousState: ApplicationActionState,
  formData: FormData,
): Promise<ApplicationActionState> {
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

  const applicationId = applicationIdSchema.safeParse(
    formData.get("applicationId"),
  );
  const status = applicationStatusSchema.safeParse(formData.get("status"));
  if (!applicationId.success || !status.success) {
    return { status: "error", message: "Choose a valid application status." };
  }

  try {
    const updated = await updateApplicationStatusForOwner(
      ownerId,
      applicationId.data,
      status.data,
    );
    if (!updated) {
      return {
        status: "error",
        message: "Application not found in your workspace.",
      };
    }
    revalidatePath("/applications");
    revalidatePath("/dashboard");
    return { status: "success", message: "Status updated." };
  } catch {
    logger.error("database_operation_failed", { code: "unavailable" });
    return {
      status: "error",
      message: "We couldn't update this application. Try again.",
    };
  }
}
