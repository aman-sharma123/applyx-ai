import "server-only";

import { and, count, desc, eq, gte, inArray } from "drizzle-orm";
import type {
  JobDescriptionAnalysis,
  JobMatchReport,
} from "@/features/job-intelligence/contracts";
import {
  jobDescriptionAnalysisSchema,
  jobMatchReportSchema,
} from "@/features/job-intelligence/contracts";
import type { CreateOpportunityInput } from "@/features/opportunities/contracts";
import {
  createOpportunityForOwner,
  findOpportunityForOwner,
} from "@/features/opportunities/server/repository";
import type { AiAnalysisExecution } from "@/server/ai/service";
import { aiRuns, jobOpportunities } from "@/server/db/schema";
import { getDatabase } from "@/server/db/client";
import { getResumeVersionForOwner } from "@/features/resumes/server/repository";

export type JobIntelligenceTask = "job_description_analysis" | "job_match";
export type JobIntelligenceRunStatus =
  "queued" | "running" | "succeeded" | "failed";

export interface NewAiRunInput {
  opportunityId: string;
  resumeVersionId?: string;
  task: JobIntelligenceTask;
  promptVersion: string;
  inputHash: string;
  provider?: string | null;
  model?: string | null;
  privacyPolicyVersion: string;
  consentedAt: Date;
}

export async function createOpportunityForIntelligence(
  ownerId: string,
  input: CreateOpportunityInput,
) {
  return createOpportunityForOwner(ownerId, input);
}

export async function findOpportunityForIntelligence(
  ownerId: string,
  opportunityId: string,
) {
  return findOpportunityForOwner(ownerId, opportunityId);
}

export async function findResumeVersionForIntelligence(
  ownerId: string,
  resumeVersionId: string,
) {
  return getResumeVersionForOwner(ownerId, resumeVersionId);
}

export async function countRecentAiRunsForOwner(
  ownerId: string,
  since: Date,
): Promise<number> {
  const [row] = await getDatabase()
    .select({ value: count() })
    .from(aiRuns)
    .where(and(eq(aiRuns.userId, ownerId), gte(aiRuns.createdAt, since)));

  return row?.value ?? 0;
}

export async function createAiRunForOwner(
  ownerId: string,
  input: NewAiRunInput,
): Promise<string | null> {
  const [row] = await getDatabase()
    .insert(aiRuns)
    .values({
      userId: ownerId,
      applicationId: null,
      opportunityId: input.opportunityId,
      resumeVersionId: input.resumeVersionId ?? null,
      task: input.task,
      status: "running",
      promptVersion: input.promptVersion,
      inputHash: input.inputHash,
      provider: input.provider ?? null,
      model: input.model ?? null,
      privacyPolicyVersion: input.privacyPolicyVersion,
      consentedAt: input.consentedAt,
    })
    .returning({ id: aiRuns.id });

  return row?.id ?? null;
}

export async function completeAiRunForOwner<T>(
  ownerId: string,
  runId: string,
  execution: AiAnalysisExecution<T>,
): Promise<boolean> {
  const [updated] = await getDatabase()
    .update(aiRuns)
    .set({
      status: "succeeded",
      failureCode: null,
      promptVersion: execution.promptVersion,
      provider: execution.provider,
      model: execution.model,
      result: execution.output,
      inputTokens: execution.inputTokens,
      outputTokens: execution.outputTokens,
      estimatedCostMicros: execution.estimatedCostMicros,
      completedAt: new Date(),
    })
    .where(and(eq(aiRuns.id, runId), eq(aiRuns.userId, ownerId)))
    .returning({ id: aiRuns.id });

  return Boolean(updated);
}

export async function failAiRunForOwner(
  ownerId: string,
  runId: string,
  failureCode: string,
): Promise<boolean> {
  const [updated] = await getDatabase()
    .update(aiRuns)
    .set({
      status: "failed",
      failureCode,
      result: null,
      completedAt: new Date(),
    })
    .where(and(eq(aiRuns.id, runId), eq(aiRuns.userId, ownerId)))
    .returning({ id: aiRuns.id });

  return Boolean(updated);
}

export interface JobIntelligenceHistoryEntry {
  id: string;
  task: JobIntelligenceTask;
  status: JobIntelligenceRunStatus;
  promptVersion: string;
  provider: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  estimatedCostMicros: number | null;
  failureCode: string | null;
  createdAt: Date;
  completedAt: Date | null;
  result: JobDescriptionAnalysis | JobMatchReport | null;
}

export async function listJobIntelligenceForOwner(ownerId: string) {
  const database = getDatabase();
  const opportunities = await database
    .select({
      id: jobOpportunities.id,
      roleTitle: jobOpportunities.roleTitle,
      company: jobOpportunities.company,
      createdAt: jobOpportunities.createdAt,
      updatedAt: jobOpportunities.updatedAt,
    })
    .from(jobOpportunities)
    .where(eq(jobOpportunities.userId, ownerId))
    .orderBy(desc(jobOpportunities.updatedAt));

  if (opportunities.length === 0) return [];

  const opportunityIds = opportunities.map((opportunity) => opportunity.id);
  const runs = await database
    .select({
      id: aiRuns.id,
      opportunityId: aiRuns.opportunityId,
      task: aiRuns.task,
      status: aiRuns.status,
      promptVersion: aiRuns.promptVersion,
      provider: aiRuns.provider,
      model: aiRuns.model,
      inputTokens: aiRuns.inputTokens,
      outputTokens: aiRuns.outputTokens,
      estimatedCostMicros: aiRuns.estimatedCostMicros,
      failureCode: aiRuns.failureCode,
      result: aiRuns.result,
      createdAt: aiRuns.createdAt,
      completedAt: aiRuns.completedAt,
    })
    .from(aiRuns)
    .where(
      and(
        eq(aiRuns.userId, ownerId),
        inArray(aiRuns.opportunityId, opportunityIds),
      ),
    )
    .orderBy(desc(aiRuns.createdAt));

  const historyByOpportunity = new Map<string, JobIntelligenceHistoryEntry[]>();
  for (const run of runs) {
    if (
      run.opportunityId === null ||
      (run.task !== "job_description_analysis" && run.task !== "job_match")
    ) {
      continue;
    }

    const result = parseRunResult(run.task, run.result);
    const entries = historyByOpportunity.get(run.opportunityId) ?? [];
    entries.push({
      id: run.id,
      task: run.task,
      status: run.status,
      promptVersion: run.promptVersion,
      provider: run.provider,
      model: run.model,
      inputTokens: run.inputTokens,
      outputTokens: run.outputTokens,
      estimatedCostMicros: run.estimatedCostMicros,
      failureCode: run.failureCode,
      createdAt: run.createdAt,
      completedAt: run.completedAt,
      result,
    });
    historyByOpportunity.set(run.opportunityId, entries);
  }

  return opportunities.map((opportunity) => ({
    ...opportunity,
    history: historyByOpportunity.get(opportunity.id) ?? [],
  }));
}

function parseRunResult(
  task: JobIntelligenceTask,
  value: unknown,
): JobDescriptionAnalysis | JobMatchReport | null {
  if (value === null) return null;
  const parsed =
    task === "job_description_analysis"
      ? jobDescriptionAnalysisSchema.safeParse(value)
      : jobMatchReportSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
