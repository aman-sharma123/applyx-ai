import { createResumeDownloadUrl } from "@/features/resumes/server/service";
import { resumeApiErrorResponse } from "@/features/resumes/server/http";
import { requireUserId } from "@/server/auth/session";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  try {
    const ownerId = await requireUserId();
    const { versionId } = await params;
    const signedUrl = await createResumeDownloadUrl(ownerId, versionId);
    return new Response(null, {
      status: 302,
      headers: {
        Location: signedUrl,
        "Cache-Control": "private, no-store, max-age=0",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    return resumeApiErrorResponse(error);
  }
}
