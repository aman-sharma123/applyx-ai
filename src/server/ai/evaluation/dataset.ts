import type { AnalyzeJobMatchInput } from "@/features/job-matching/contracts";

export interface SyntheticEvaluationCase {
  id: string;
  synthetic: true;
  input: AnalyzeJobMatchInput;
  expected: Array<{
    requirementPhrase: string;
    status: "supported" | "partially_supported" | "not_evidenced";
  }>;
}

export const syntheticJobMatchCases: readonly SyntheticEvaluationCase[] = [
  {
    id: "synthetic-data-analyst-001",
    synthetic: true,
    input: {
      resumeText:
        "Jordan Lee has four years of experience building analytics pipelines with Python and PostgreSQL. Jordan has presented monthly product reports to design and engineering teams.",
      jobDescription:
        "The Data Analyst role requires Python and PostgreSQL experience, clear communication with product teams, and hands-on Kubernetes administration.",
    },
    expected: [
      { requirementPhrase: "Python", status: "supported" },
      { requirementPhrase: "PostgreSQL", status: "supported" },
      {
        requirementPhrase: "Kubernetes",
        status: "not_evidenced",
      },
    ],
  },
];
