import {
  isSameOriginMutation,
  resumeApiErrorResponse,
} from "@/features/resumes/server/http";
import { deleteResumeForOwner } from "@/features/resumes/server/service";
import { requireUserId } from "@/server/auth/session";
import { revalidatePath } from "next/cache";

export const runtime = "nodejs";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ resumeId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }

  try {
    const ownerId = await requireUserId();
    const { resumeId } = await params;
    await deleteResumeForOwner(ownerId, resumeId);
    revalidatePath("/resumes");
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return resumeApiErrorResponse(error);
  }
}
