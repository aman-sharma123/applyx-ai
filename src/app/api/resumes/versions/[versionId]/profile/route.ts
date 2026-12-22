import { resumeProfileSchema } from "@/features/resumes/contracts";
import {
  isSameOriginMutation,
  resumeApiErrorResponse,
} from "@/features/resumes/server/http";
import { saveReviewedResumeProfile } from "@/features/resumes/server/service";
import { requireUserId } from "@/server/auth/session";

export const runtime = "nodejs";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }

  try {
    const ownerId = await requireUserId();
    const { versionId } = await params;
    const body: unknown = await request.json();
    const result = resumeProfileSchema.safeParse(body);
    if (!result.success) {
      return Response.json({ error: "invalid_profile" }, { status: 400 });
    }

    const saved = await saveReviewedResumeProfile(
      ownerId,
      versionId,
      result.data,
    );
    return Response.json(saved, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return resumeApiErrorResponse(error);
  }
}
