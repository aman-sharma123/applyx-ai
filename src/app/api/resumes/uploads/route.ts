import { startResumeUploadSchema } from "@/features/resumes/contracts";
import {
  isSameOriginMutation,
  resumeApiErrorResponse,
} from "@/features/resumes/server/http";
import { startResumeUpload } from "@/features/resumes/server/service";
import { requireUserId } from "@/server/auth/session";
import { UnauthorizedError } from "@/server/dal/errors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }

  try {
    const ownerId = await requireUserId();
    const input = startResumeUploadSchema.safeParse(await request.json());
    if (!input.success) {
      return Response.json({ error: "invalid_request" }, { status: 400 });
    }

    const result = await startResumeUpload(ownerId, input.data);
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return resumeApiErrorResponse(error);
    }
    return resumeApiErrorResponse(error);
  }
}
