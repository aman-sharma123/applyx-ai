import {
  assertJobDescriptionGrounded,
  jobDescriptionAnalysisSchema,
  jobMatchReportSchema,
} from "@/features/job-intelligence/contracts";
import type { AiService } from "@/server/ai/service";
import {
  syntheticJobDescriptionCases,
  syntheticMatchCases,
  type SyntheticJobDescriptionCase,
  type SyntheticMatchCase,
} from "./job-intelligence-dataset";

export interface JobIntelligenceEvaluationCaseResult {
  caseId: string;
  kind: "job_description" | "resume_match";
  passed: boolean;
  expectedFields: number;
  correctFields: number;
  groundedEvidenceCount: number;
  hallucinatedClaimCount: number;
  durationMs: number;
  failureCodes: string[];
}

export interface JobIntelligenceEvaluationReport {
  caseCount: number;
  passedCases: number;
  extractionFieldAccuracy: number;
  matchStatusAccuracy: number;
  evidenceGrounding: number;
  hallucinatedClaimCount: number;
  structuredOutputValidity: number;
  totalDurationMs: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCostMicros: number;
  cases: JobIntelligenceEvaluationCaseResult[];
}

function normalize(value: string | null): string {
  return (value ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

function includesTerm(values: readonly { text: string }[], expected: string) {
  return values.some((value) =>
    normalize(value.text).includes(normalize(expected)),
  );
}

function evaluateExtraction(
  item: SyntheticJobDescriptionCase,
  output: Awaited<ReturnType<AiService["analyzeJobDescription"]>>["output"],
) {
  let expectedFields = 2;
  let correctFields = 0;
  let hallucinatedClaimCount = 0;
  const failureCodes: string[] = [];

  if (normalize(output.jobTitle.value) === normalize(item.expected.jobTitle)) {
    correctFields += 1;
  } else {
    failureCodes.push("job_title_mismatch");
  }
  if (normalize(output.company.value) === normalize(item.expected.company)) {
    correctFields += 1;
  } else {
    failureCodes.push("company_mismatch");
  }

  expectedFields +=
    item.expected.requiredSkills.length + item.expected.preferredSkills.length;
  for (const skill of item.expected.requiredSkills) {
    if (includesTerm(output.requiredSkills, skill)) correctFields += 1;
    else failureCodes.push(`required_skill_missing:${skill}`);
  }
  for (const skill of item.expected.preferredSkills) {
    if (includesTerm(output.preferredSkills, skill)) correctFields += 1;
    else failureCodes.push(`preferred_skill_missing:${skill}`);
  }

  const expectedRequiredSkills = new Set(
    item.expected.requiredSkills.map(normalize),
  );
  const expectedPreferredSkills = new Set(
    item.expected.preferredSkills.map(normalize),
  );
  for (const skill of output.requiredSkills) {
    if (!expectedRequiredSkills.has(normalize(skill.text))) {
      hallucinatedClaimCount += 1;
      failureCodes.push(`unexpected_required_skill:${skill.text}`);
    }
  }
  for (const skill of output.preferredSkills) {
    if (!expectedPreferredSkills.has(normalize(skill.text))) {
      hallucinatedClaimCount += 1;
      failureCodes.push(`unexpected_preferred_skill:${skill.text}`);
    }
  }

  const groundedEvidenceCount =
    output.experienceRequirements.length +
    output.educationRequirements.length +
    output.responsibilities.length +
    output.requiredSkills.length +
    output.preferredSkills.length +
    output.unclearSkills.length +
    Number(output.jobTitle.sourceQuote !== null) +
    Number(output.company.sourceQuote !== null);

  return {
    expectedFields,
    correctFields,
    groundedEvidenceCount,
    hallucinatedClaimCount,
    failureCodes,
  };
}

function evaluateMatch(
  item: SyntheticMatchCase,
  output: Awaited<ReturnType<AiService["matchResumeToJob"]>>["output"],
) {
  let correctFields = 0;
  let hallucinatedClaimCount = 0;
  const failureCodes: string[] = [];
  const expectedSkills = new Set(
    item.expectedSkillStatuses.map((expected) => normalize(expected.skill)),
  );

  for (const expected of item.expectedSkillStatuses) {
    const matched = output.matchedSkills.find(
      (skill) => normalize(skill.skill) === normalize(expected.skill),
    );
    const missing = output.missingSkills.find(
      (skill) => normalize(skill.skill) === normalize(expected.skill),
    );
    const actualStatus = matched?.status ?? (missing ? "not_evidenced" : null);
    if (actualStatus === expected.status) {
      correctFields += 1;
    } else {
      failureCodes.push(`skill_status_mismatch:${expected.skill}`);
      if (expected.status === "not_evidenced" && matched) {
        hallucinatedClaimCount += 1;
      }
    }
  }

  for (const matched of output.matchedSkills) {
    if (!expectedSkills.has(normalize(matched.skill))) {
      hallucinatedClaimCount += 1;
      failureCodes.push(`unexpected_match:${matched.skill}`);
    }
  }

  const groundedEvidenceCount =
    output.matchedSkills.reduce(
      (total, skill) => total + skill.resumeEvidence.length,
      0,
    ) +
    output.experienceGaps.reduce(
      (total, gap) => total + gap.resumeEvidence.length,
      0,
    ) +
    output.educationGaps.reduce(
      (total, gap) => total + gap.resumeEvidence.length,
      0,
    ) +
    Object.values(output.categoryAssessments).reduce(
      (total, assessment) => total + assessment.resumeEvidence.length,
      0,
    );

  return {
    expectedFields: item.expectedSkillStatuses.length,
    correctFields,
    groundedEvidenceCount,
    hallucinatedClaimCount,
    failureCodes,
  };
}

export async function runJobIntelligenceEvaluation(
  service: AiService,
  jobCases: readonly SyntheticJobDescriptionCase[] = syntheticJobDescriptionCases,
  matchCases: readonly SyntheticMatchCase[] = syntheticMatchCases,
): Promise<JobIntelligenceEvaluationReport> {
  const caseResults: JobIntelligenceEvaluationCaseResult[] = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let estimatedCostMicros = 0;
  let groundedItems = 0;
  let totalEvidenceItems = 0;
  let validOperations = 0;
  const runStartedAt = performance.now();

  for (const item of jobCases) {
    if (!item.synthetic) {
      throw new Error(
        "Evaluation datasets must contain synthetic examples only.",
      );
    }
    const startedAt = performance.now();
    const failureCodes: string[] = [];
    let expectedFields = 0;
    let correctFields = 0;
    let groundedEvidenceCount = 0;
    let hallucinatedClaimCount = 0;
    let operationInputTokens = 0;
    let operationOutputTokens = 0;
    let operationCostMicros = 0;

    try {
      const execution = await service.analyzeJobDescription({
        jobDescription: item.jobDescription,
      });
      const output = jobDescriptionAnalysisSchema.parse(execution.output);
      assertJobDescriptionGrounded(output, item.jobDescription);
      const evaluated = evaluateExtraction(item, output);
      expectedFields = evaluated.expectedFields;
      correctFields = evaluated.correctFields;
      groundedEvidenceCount = evaluated.groundedEvidenceCount;
      hallucinatedClaimCount = evaluated.hallucinatedClaimCount;
      failureCodes.push(...evaluated.failureCodes);
      operationInputTokens = execution.inputTokens ?? 0;
      operationOutputTokens = execution.outputTokens ?? 0;
      operationCostMicros = execution.estimatedCostMicros ?? 0;
      validOperations += 1;
      totalEvidenceItems += groundedEvidenceCount;
      groundedItems += groundedEvidenceCount;
    } catch {
      failureCodes.push("analysis_failed_or_invalid");
      expectedFields =
        2 +
        item.expected.requiredSkills.length +
        item.expected.preferredSkills.length;
    }

    inputTokens += operationInputTokens;
    outputTokens += operationOutputTokens;
    estimatedCostMicros += operationCostMicros;
    caseResults.push({
      caseId: item.id,
      kind: "job_description",
      passed: failureCodes.length === 0,
      expectedFields,
      correctFields,
      groundedEvidenceCount,
      hallucinatedClaimCount,
      durationMs: Math.round(performance.now() - startedAt),
      failureCodes,
    });
  }

  for (const item of matchCases) {
    if (!item.synthetic) {
      throw new Error(
        "Evaluation datasets must contain synthetic examples only.",
      );
    }
    const startedAt = performance.now();
    const failureCodes: string[] = [];
    const expectedFields = item.expectedSkillStatuses.length;
    let correctFields = 0;
    let groundedEvidenceCount = 0;
    let hallucinatedClaimCount = 0;
    let operationInputTokens = 0;
    let operationOutputTokens = 0;
    let operationCostMicros = 0;

    try {
      const execution = await service.matchResumeToJob({
        jobAnalysis: item.jobAnalysis,
        resumeProfile: item.resumeProfile,
      });
      const output = jobMatchReportSchema.parse(execution.output);
      const evaluated = evaluateMatch(item, output);
      correctFields = evaluated.correctFields;
      groundedEvidenceCount = evaluated.groundedEvidenceCount;
      hallucinatedClaimCount = evaluated.hallucinatedClaimCount;
      failureCodes.push(...evaluated.failureCodes);
      operationInputTokens = execution.inputTokens ?? 0;
      operationOutputTokens = execution.outputTokens ?? 0;
      operationCostMicros = execution.estimatedCostMicros ?? 0;
      validOperations += 1;
      totalEvidenceItems += groundedEvidenceCount;
      groundedItems += groundedEvidenceCount;
    } catch {
      failureCodes.push("match_failed_or_invalid");
    }

    inputTokens += operationInputTokens;
    outputTokens += operationOutputTokens;
    estimatedCostMicros += operationCostMicros;
    caseResults.push({
      caseId: item.id,
      kind: "resume_match",
      passed: failureCodes.length === 0,
      expectedFields,
      correctFields,
      groundedEvidenceCount,
      hallucinatedClaimCount,
      durationMs: Math.round(performance.now() - startedAt),
      failureCodes,
    });
  }

  const extractionCases = caseResults.filter(
    (item) => item.kind === "job_description",
  );
  const matchCasesResults = caseResults.filter(
    (item) => item.kind === "resume_match",
  );
  const extractionExpected = extractionCases.reduce(
    (total, item) => total + item.expectedFields,
    0,
  );
  const extractionCorrect = extractionCases.reduce(
    (total, item) => total + item.correctFields,
    0,
  );
  const matchExpected = matchCasesResults.reduce(
    (total, item) => total + item.expectedFields,
    0,
  );
  const matchCorrect = matchCasesResults.reduce(
    (total, item) => total + item.correctFields,
    0,
  );

  return {
    caseCount: caseResults.length,
    passedCases: caseResults.filter((item) => item.passed).length,
    extractionFieldAccuracy:
      extractionExpected === 0 ? 1 : extractionCorrect / extractionExpected,
    matchStatusAccuracy: matchExpected === 0 ? 1 : matchCorrect / matchExpected,
    evidenceGrounding:
      totalEvidenceItems === 0 ? 1 : groundedItems / totalEvidenceItems,
    hallucinatedClaimCount: caseResults.reduce(
      (total, item) => total + item.hallucinatedClaimCount,
      0,
    ),
    structuredOutputValidity:
      caseResults.length === 0 ? 1 : validOperations / caseResults.length,
    totalDurationMs: Math.round(performance.now() - runStartedAt),
    inputTokens,
    outputTokens,
    estimatedCostMicros,
    cases: caseResults,
  };
}
