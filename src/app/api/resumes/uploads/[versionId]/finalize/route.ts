import { finalizeResumeUpload } from "@/features/resumes/server/service";
import {
  isSameOriginMutation,
  resumeApiErrorResponse,
} from "@/features/resumes/server/http";
import { requireUserId } from "@/server/auth/session";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }

  try {
    const ownerId = await requireUserId();
    const { versionId } = await params;
    const result = await finalizeResumeUpload(ownerId, versionId);
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return resumeApiErrorResponse(error);
  }
}
