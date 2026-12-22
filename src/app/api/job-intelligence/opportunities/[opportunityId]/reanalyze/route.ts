import { revalidatePath } from "next/cache";
import { JobIntelligenceService } from "@/features/job-intelligence/server/service";
import {
  isSameOriginMutation,
  jobIntelligenceApiErrorResponse,
  readJobIntelligenceJson,
} from "@/features/job-intelligence/server/http";
import { getAiService } from "@/server/ai/provider";
import { requireUserId } from "@/server/auth/session";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ opportunityId: string }> },
) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "invalid_origin" }, { status: 403 });
  }

  try {
    const ownerId = await requireUserId();
    const { opportunityId } = await params;
    const input = await readJobIntelligenceJson(request);
    const service = new JobIntelligenceService(getAiService());
    const result = await service.reanalyzeOpportunity(
      ownerId,
      opportunityId,
      input as Parameters<JobIntelligenceService["reanalyzeOpportunity"]>[2],
      { signal: AbortSignal.timeout(40_000) },
    );

    revalidatePath("/job-intelligence");
    return Response.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return jobIntelligenceApiErrorResponse(error);
  }
}
