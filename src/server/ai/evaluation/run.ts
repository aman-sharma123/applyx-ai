import {
  assertGroundedEvidence,
  type AnalyzeJobMatchInput,
} from "@/features/job-matching/contracts";
import type { AiService } from "@/server/ai/service";
import {
  syntheticJobMatchCases,
  type SyntheticEvaluationCase,
} from "./dataset";

export interface EvaluationCaseResult {
  caseId: string;
  passed: boolean;
  expectedRequirements: number;
  foundRequirements: number;
  correctStatuses: number;
  groundedResumeQuotes: number;
  totalResumeQuotes: number;
  failureCodes: string[];
}

export interface EvaluationReport {
  caseCount: number;
  passedCases: number;
  requirementCoverage: number;
  statusAccuracy: number;
  resumeEvidenceGrounding: number;
  cases: EvaluationCaseResult[];
}

function normalize(text: string): string {
  return text.toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

function evaluateCase(
  item: SyntheticEvaluationCase,
  output: Awaited<ReturnType<AiService["analyzeJobMatch"]>>,
): EvaluationCaseResult {
  const failureCodes: string[] = [];
  let foundRequirements = 0;
  let correctStatuses = 0;
  let groundedResumeQuotes = 0;
  let totalResumeQuotes = 0;

  for (const expected of item.expected) {
    const phrase = normalize(expected.requirementPhrase);
    const match = output.requirements.find((requirement) =>
      normalize(requirement.requirement).includes(phrase),
    );

    if (!match) {
      failureCodes.push(`missing_requirement:${expected.requirementPhrase}`);
      continue;
    }

    foundRequirements += 1;
    if (match.status === expected.status) {
      correctStatuses += 1;
    } else {
      failureCodes.push(`wrong_status:${expected.requirementPhrase}`);
    }
  }

  for (const requirement of output.requirements) {
    for (const quote of requirement.resumeEvidence) {
      totalResumeQuotes += 1;
      if (normalize(item.input.resumeText).includes(normalize(quote))) {
        groundedResumeQuotes += 1;
      } else {
        failureCodes.push("ungrounded_resume_quote");
      }
    }
  }

  const passed = failureCodes.length === 0;

  return {
    caseId: item.id,
    passed,
    expectedRequirements: item.expected.length,
    foundRequirements,
    correctStatuses,
    groundedResumeQuotes,
    totalResumeQuotes,
    failureCodes,
  };
}

export async function runJobMatchEvaluation(
  service: AiService,
  cases: readonly SyntheticEvaluationCase[] = syntheticJobMatchCases,
): Promise<EvaluationReport> {
  const caseResults: EvaluationCaseResult[] = [];

  for (const item of cases) {
    if (!item.synthetic) {
      throw new Error(
        "Evaluation datasets must contain synthetic examples only.",
      );
    }

    const output = await service.analyzeJobMatch(item.input);
    assertGroundedEvidence(output, item.input satisfies AnalyzeJobMatchInput);
    caseResults.push(evaluateCase(item, output));
  }

  const expectedCount = caseResults.reduce(
    (total, item) => total + item.expectedRequirements,
    0,
  );
  const foundCount = caseResults.reduce(
    (total, item) => total + item.foundRequirements,
    0,
  );
  const correctStatusCount = caseResults.reduce(
    (total, item) => total + item.correctStatuses,
    0,
  );
  const quoteCount = caseResults.reduce(
    (total, item) => total + item.totalResumeQuotes,
    0,
  );
  const groundedQuoteCount = caseResults.reduce(
    (total, item) => total + item.groundedResumeQuotes,
    0,
  );

  return {
    caseCount: caseResults.length,
    passedCases: caseResults.filter((item) => item.passed).length,
    requirementCoverage: expectedCount === 0 ? 1 : foundCount / expectedCount,
    statusAccuracy: foundCount === 0 ? 1 : correctStatusCount / foundCount,
    resumeEvidenceGrounding:
      quoteCount === 0 ? 1 : groundedQuoteCount / quoteCount,
    cases: caseResults,
  };
}
