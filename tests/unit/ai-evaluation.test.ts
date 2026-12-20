import { describe, expect, it } from "vitest";
import {
  jobMatchResultSchema,
  type JobMatchResult,
} from "@/features/job-matching/contracts";
import { ApplyxAiService } from "@/server/ai/service";
import type {
  StructuredGenerationRequest,
  StructuredTextModel,
} from "@/server/ai/model";
import { syntheticJobMatchCases } from "@/server/ai/evaluation/dataset";
import { runJobMatchEvaluation } from "@/server/ai/evaluation/run";

const syntheticOutput: JobMatchResult = {
  summary:
    "The synthetic resume supports Python and PostgreSQL. It does not establish Kubernetes administration.",
  requirements: [
    {
      requirement: "Python experience",
      priority: "required",
      status: "supported",
      jobEvidence: "requires Python and PostgreSQL experience",
      resumeEvidence: [
        "building analytics pipelines with Python and PostgreSQL",
      ],
      explanation: "The resume names Python in analytics pipeline work.",
    },
    {
      requirement: "PostgreSQL experience",
      priority: "required",
      status: "supported",
      jobEvidence: "requires Python and PostgreSQL experience",
      resumeEvidence: [
        "building analytics pipelines with Python and PostgreSQL",
      ],
      explanation: "The resume names PostgreSQL in analytics pipeline work.",
    },
    {
      requirement: "Kubernetes administration",
      priority: "required",
      status: "not_evidenced",
      jobEvidence: "hands-on Kubernetes administration",
      resumeEvidence: [],
      explanation:
        "No Kubernetes administration experience appears in the resume.",
    },
  ],
  nextSteps: [
    {
      action:
        "Add relevant Kubernetes work only if you have direct experience.",
      relatedRequirements: ["Kubernetes administration"],
    },
  ],
};

class FixtureModel implements StructuredTextModel {
  readonly requests: Array<StructuredGenerationRequest<unknown>> = [];

  constructor(private readonly output: unknown = syntheticOutput) {}

  async generateStructured<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<T> {
    this.requests.push(request as StructuredGenerationRequest<unknown>);
    return request.schema.parse(this.output);
  }
}

describe("evidence-based job match contracts", () => {
  it("rejects a supported requirement that has no resume quote", () => {
    const [pythonRequirement] = syntheticOutput.requirements;
    if (!pythonRequirement) throw new Error("Missing fixture requirement.");

    const invalid = {
      ...syntheticOutput,
      requirements: [
        {
          ...pythonRequirement,
          resumeEvidence: [],
        },
      ],
    };

    expect(() => jobMatchResultSchema.parse(invalid)).toThrow();
  });

  it("rejects a result whose resume quote is not present in the source", async () => {
    const [pythonRequirement] = syntheticOutput.requirements;
    if (!pythonRequirement) throw new Error("Missing fixture requirement.");

    const fake = new FixtureModel({
      ...syntheticOutput,
      requirements: [
        {
          ...pythonRequirement,
          resumeEvidence: ["I am an invented candidate"],
        },
      ],
    });
    const service = new ApplyxAiService(fake);

    await expect(
      service.analyzeJobMatch({
        resumeText:
          "Jordan has several years of Python and PostgreSQL experience in analytics pipelines.",
        jobDescription:
          "This role requires Python and PostgreSQL experience to build reliable reporting pipelines.",
      }),
    ).rejects.toThrow("resume evidence not found in the source");
    expect(fake.requests).toHaveLength(1);
  });
});

describe("synthetic LLM evaluation harness", () => {
  it("scores expected requirements, statuses, and evidence grounding", async () => {
    const model: StructuredTextModel = {
      async generateStructured<T>(request: StructuredGenerationRequest<T>) {
        return request.schema.parse(syntheticOutput);
      },
    };
    const report = await runJobMatchEvaluation(
      new ApplyxAiService(model),
      syntheticJobMatchCases,
    );

    expect(report.caseCount).toBe(1);
    expect(report.passedCases).toBe(1);
    expect(report.requirementCoverage).toBe(1);
    expect(report.statusAccuracy).toBe(1);
    expect(report.resumeEvidenceGrounding).toBe(1);
  });
});
