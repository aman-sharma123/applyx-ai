import { getResumeVersionForOwner } from "@/features/resumes/server/repository";
import { requireUserId } from "@/server/auth/session";
import { resumeApiErrorResponse } from "@/features/resumes/server/http";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  try {
    const ownerId = await requireUserId();
    const { versionId } = await params;
    const version = await getResumeVersionForOwner(ownerId, versionId);
    if (!version || !version.extractedText) {
      return Response.json({ error: "not_found" }, { status: 404 });
    }

    return new Response(version.extractedText, {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        "Content-Type": "text/plain; charset=utf-8",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return resumeApiErrorResponse(error);
  }
}
