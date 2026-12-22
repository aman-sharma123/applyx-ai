import { cancelResumeUpload } from "@/features/resumes/server/service";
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
    await cancelResumeUpload(ownerId, versionId);
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return resumeApiErrorResponse(error);
  }
}
