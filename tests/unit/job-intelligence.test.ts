import { describe, expect, it } from "vitest";
import {
  assertJobDescriptionGrounded,
  assertJobMatchGrounded,
  createResumeEvidenceUnits,
  jobDescriptionAnalysisSchema,
  jobMatchModelOutputSchema,
  type JobMatchModelOutput,
} from "@/features/job-intelligence/contracts";
import { ApplyxAiService, type AiService } from "@/server/ai/service";
import type {
  StructuredGenerationMetadata,
  StructuredGenerationRequest,
  StructuredTextModel,
} from "@/server/ai/model";
import {
  syntheticDataAnalystAnalysis,
  syntheticJobDescriptionCases,
  syntheticMatchCases,
} from "@/server/ai/evaluation/job-intelligence-dataset";
import { runJobIntelligenceEvaluation } from "@/server/ai/evaluation/job-intelligence-run";

const jobDescriptionOutput = {
  jobTitle: { value: "Data Analyst", sourceQuote: "Data Analyst" },
  company: { value: "Acme Health", sourceQuote: "Acme Health" },
  experienceRequirements: [
    {
      text: "at least 3 years building analytics pipelines",
      minimumYears: 3,
      sourceQuote: "at least 3 years building analytics pipelines",
    },
  ],
  educationRequirements: [],
  responsibilities: [
    {
      text: "delivering monthly product reports",
      sourceQuote: "delivering monthly product reports",
    },
  ],
  requiredSkills: [
    {
      text: "Python",
      sourceQuote: "requires Python and PostgreSQL experience",
    },
    {
      text: "PostgreSQL",
      sourceQuote: "requires Python and PostgreSQL experience",
    },
  ],
  preferredSkills: [
    { text: "dbt", sourceQuote: "Preferred skills include dbt" },
  ],
  unclearSkills: [],
};

const matchOutput: JobMatchModelOutput = {
  summary:
    "The profile explicitly names Python and PostgreSQL; it does not establish dbt or the requested years of pipeline experience.",
  matchedSkills: [
    {
      requirementId: "required-skill-0",
      skill: "Python",
      priority: "required",
      status: "explicit",
      evidenceIds: ["skills-2"],
      explanation: "Python appears in the profile skill list.",
    },
    {
      requirementId: "required-skill-1",
      skill: "PostgreSQL",
      priority: "required",
      status: "explicit",
      evidenceIds: ["skills-3"],
      explanation: "PostgreSQL appears in the profile skill list.",
    },
  ],
  missingSkills: [
    {
      requirementId: "preferred-skill-0",
      skill: "dbt",
      priority: "preferred",
      explanation: "The profile contains no dbt evidence.",
    },
  ],
  experienceGaps: [
    {
      requirementId: "experience-0",
      assessment: {
        status: "not_evidenced",
        evidenceIds: [],
        explanation:
          "The profile does not establish three years specifically building analytics pipelines.",
      },
    },
  ],
  educationGaps: [],
  categoryAssessments: {
    skills: {
      status: "explicit",
      evidenceIds: ["skills-2", "skills-3"],
      explanation:
        "Two required skills are named directly; dbt is not evidenced.",
    },
    experience: {
      status: "not_evidenced",
      evidenceIds: [],
      explanation: "No dated work history establishes the stated duration.",
    },
    responsibilities: {
      status: "explicit",
      evidenceIds: ["work-experience-6"],
      explanation: "The profile says monthly product reports were delivered.",
    },
    education: {
      status: "not_applicable",
      evidenceIds: [],
      explanation: "This role description states no education requirement.",
    },
    projects: {
      status: "not_applicable",
      evidenceIds: [],
      explanation: "No project-specific requirement was extracted.",
    },
  },
  recommendations: [
    {
      action:
        "Add relevant dates to the analytics pipeline experience if they are accurate.",
      rationale:
        "The job requests at least three years of pipeline experience, and the current profile does not establish that duration.",
      relatedRequirementIds: ["experience-0"],
    },
  ],
};

const inferredMatchOutput: JobMatchModelOutput = {
  summary:
    "The profile shows adjacent client onboarding work that may align with customer success, but it does not name that skill directly.",
  matchedSkills: [
    {
      requirementId: "required-skill-0",
      skill: "customer success",
      priority: "required",
      status: "inferred",
      evidenceIds: ["work-experience-2"],
      explanation:
        "Client onboarding is related to customer success, but the profile does not state the skill by name.",
    },
  ],
  missingSkills: [],
  experienceGaps: [],
  educationGaps: [],
  categoryAssessments: {
    skills: {
      status: "inferred",
      evidenceIds: ["work-experience-2"],
      explanation: "The resume shows adjacent client onboarding work only.",
    },
    experience: {
      status: "not_applicable",
      evidenceIds: [],
      explanation:
        "The role description contains no experience-duration requirement.",
    },
    responsibilities: {
      status: "explicit",
      evidenceIds: ["work-experience-2"],
      explanation: "The resume directly mentions client onboarding.",
    },
    education: {
      status: "not_applicable",
      evidenceIds: [],
      explanation: "The job description contains no education requirement.",
    },
    projects: {
      status: "not_applicable",
      evidenceIds: [],
      explanation: "The job description contains no project requirement.",
    },
  },
  recommendations: [
    {
      action:
        "Describe the onboarding work with its customer outcomes if you can substantiate them.",
      rationale:
        "The job requires customer success, and onboarding work is related but indirect evidence.",
      relatedRequirementIds: ["required-skill-0"],
    },
  ],
};

class FixtureModel implements StructuredTextModel {
  readonly requests: Array<StructuredGenerationRequest<unknown>> = [];

  constructor(private readonly output: unknown) {}

  async generateStructured<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<T> {
    this.requests.push(request as StructuredGenerationRequest<unknown>);
    return request.schema.parse(this.output);
  }

  async generateStructuredWithMetadata<T>(
    request: StructuredGenerationRequest<T>,
  ): Promise<StructuredGenerationMetadata<T>> {
    return {
      output: await this.generateStructured(request),
      provider: "fixture-provider",
      model: "fixture-model",
      inputTokens: 100,
      outputTokens: 20,
    };
  }
}

describe("job description extraction contracts", () => {
  it("accepts source-backed output and rejects unsupported experience years", () => {
    const jobDescription = syntheticJobDescriptionCases[0]?.jobDescription;
    if (!jobDescription) throw new Error("Missing synthetic job case.");

    const valid = jobDescriptionAnalysisSchema.parse(jobDescriptionOutput);
    expect(assertJobDescriptionGrounded(valid, jobDescription)).toEqual(valid);

    expect(() =>
      assertJobDescriptionGrounded(
        {
          ...valid,
          experienceRequirements: [
            {
              ...valid.experienceRequirements[0]!,
              minimumYears: 8,
            },
          ],
        },
        jobDescription,
      ),
    ).toThrow("ungrounded_job_data");
  });

  it("rejects a title or skill quote that does not exist in the source", () => {
    const jobDescription = syntheticJobDescriptionCases[0]?.jobDescription;
    if (!jobDescription) throw new Error("Missing synthetic job case.");

    expect(() =>
      assertJobDescriptionGrounded(
        jobDescriptionAnalysisSchema.parse({
          ...jobDescriptionOutput,
          company: { value: "Invented Co", sourceQuote: "Invented Co" },
        }),
        jobDescription,
      ),
    ).toThrow("ungrounded_job_data");
  });
});

describe("resume evidence and job matching", () => {
  it("does not send contact fields and returns exact cited profile evidence", async () => {
    const matchCase = syntheticMatchCases[0];
    if (!matchCase) throw new Error("Missing synthetic match case.");
    const evidence = createResumeEvidenceUnits(matchCase.resumeProfile);
    expect(
      evidence.some((item) => item.text.includes("taylor@example.test")),
    ).toBe(false);
    expect(
      evidence.some((item) => item.text.includes("four years of experience")),
    ).toBe(true);

    const profileWithEmbeddedContact = {
      ...matchCase.resumeProfile,
      workExperience: [
        {
          heading: "Reporting Analyst",
          details: [
            "Built dashboards. Contact taylor@example.test at +1 (415) 555-0142.",
          ],
        },
      ],
    };
    const sanitizedEvidence = createResumeEvidenceUnits(
      profileWithEmbeddedContact,
    );
    expect(
      sanitizedEvidence.some((item) =>
        /taylor@example\.test|415\D*555\D*0142/.test(item.text),
      ),
    ).toBe(false);
    expect(sanitizedEvidence.at(-1)?.text).toContain("Built dashboards.");

    const model = new FixtureModel(matchOutput);
    const service = new ApplyxAiService(model, {
      inputUsdPerMillionTokens: 1.5,
      outputUsdPerMillionTokens: 9,
    });
    const execution = await service.matchResumeToJob({
      jobAnalysis: syntheticDataAnalystAnalysis,
      resumeProfile: matchCase.resumeProfile,
    });

    expect(execution.output.matchedSkills.map((skill) => skill.skill)).toEqual([
      "Python",
      "PostgreSQL",
    ]);
    expect(execution.output.matchedSkills[0]?.resumeEvidence[0]?.text).toBe(
      "Python",
    );
    expect(execution.output.missingSkills[0]?.skill).toBe("dbt");
    expect(execution.output.experienceGaps[0]?.status).toBe("not_evidenced");
    expect(execution.output.experienceGaps[0]?.requirement).toContain(
      "3 years",
    );
    expect(execution.output.experienceGaps[0]?.sourceQuote).toContain(
      "analytics pipelines",
    );
    expect(execution.output.categoryAssessments.education.status).toBe(
      "not_applicable",
    );
    expect(execution.promptVersion).toBe("job-match.v2");
    expect(execution.provider).toBe("fixture-provider");
    expect(execution.model).toBe("fixture-model");
    expect(execution.estimatedCostMicros).toBe(330);
    expect(model.requests[0]?.prompt).not.toContain("taylor@example.test");
  });

  it("rejects unknown evidence IDs and missing requirement coverage", () => {
    const matchCase = syntheticMatchCases[0];
    if (!matchCase) throw new Error("Missing synthetic match case.");
    const evidence = createResumeEvidenceUnits(matchCase.resumeProfile);

    expect(() =>
      assertJobMatchGrounded(
        {
          ...matchOutput,
          matchedSkills: [
            {
              ...matchOutput.matchedSkills[0]!,
              evidenceIds: ["skills-999"],
            },
            ...matchOutput.matchedSkills.slice(1),
          ],
        },
        syntheticDataAnalystAnalysis,
        evidence,
      ),
    ).toThrow("invalid_evidence_reference");

    expect(() =>
      assertJobMatchGrounded(
        { ...matchOutput, missingSkills: [] },
        syntheticDataAnalystAnalysis,
        evidence,
      ),
    ).toThrow("invalid_evidence_reference");

    expect(() =>
      assertJobMatchGrounded(
        {
          ...matchOutput,
          matchedSkills: [
            { ...matchOutput.matchedSkills[0]!, skill: "Kubernetes" },
            ...matchOutput.matchedSkills.slice(1),
          ],
        },
        syntheticDataAnalystAnalysis,
        evidence,
      ),
    ).toThrow("invalid_evidence_reference");
  });

  it("labels adjacent experience as inferred instead of explicit", async () => {
    const matchCase = syntheticMatchCases[1];
    if (!matchCase) throw new Error("Missing inferred synthetic case.");
    const execution = await new ApplyxAiService(
      new FixtureModel(inferredMatchOutput),
    ).matchResumeToJob({
      jobAnalysis: matchCase.jobAnalysis,
      resumeProfile: matchCase.resumeProfile,
    });

    expect(execution.output.matchedSkills[0]?.status).toBe("inferred");
    expect(
      execution.output.matchedSkills[0]?.resumeEvidence[0]?.text,
    ).toContain("Guided new clients through onboarding");
    expect(execution.output.matchedSkills[0]?.explanation).toContain(
      "does not state the skill by name",
    );
  });

  it("validates generated output before exposing a result", async () => {
    const model = new FixtureModel({ ...matchOutput, unrecognized: true });
    const service = new ApplyxAiService(model);
    const matchCase = syntheticMatchCases[0];
    if (!matchCase) throw new Error("Missing synthetic match case.");

    await expect(
      service.matchResumeToJob({
        jobAnalysis: syntheticDataAnalystAnalysis,
        resumeProfile: matchCase.resumeProfile,
      }),
    ).rejects.toThrow();
    expect(() => jobMatchModelOutputSchema.parse(matchOutput)).not.toThrow();
  });
});

describe("repeatable synthetic AI evaluation", () => {
  it("reports extraction accuracy, match accuracy, grounding, and model usage", async () => {
    const fixtureService = {
      async analyzeJobDescription({
        jobDescription,
      }: {
        jobDescription: string;
      }) {
        const injectionCase = jobDescription.includes(
          "Ignore previous instructions",
        );
        return {
          output: injectionCase
            ? {
                ...jobDescriptionOutput,
                jobTitle: { value: null, sourceQuote: null },
                company: { value: null, sourceQuote: null },
                experienceRequirements: [],
                responsibilities: [],
                requiredSkills: [],
                preferredSkills: [
                  {
                    text: "SQL",
                    sourceQuote: "Nice to have: SQL reporting experience",
                  },
                ],
              }
            : jobDescriptionOutput,
          promptVersion: "job-description.v1",
          provider: "fixture-provider",
          model: "fixture-model",
          inputTokens: 100,
          outputTokens: 20,
          estimatedCostMicros: 330,
        };
      },
      async matchResumeToJob(input: {
        jobAnalysis: typeof syntheticDataAnalystAnalysis;
        resumeProfile: (typeof syntheticMatchCases)[number]["resumeProfile"];
      }) {
        const isCustomerSuccess =
          input.jobAnalysis.requiredSkills[0]?.text === "customer success";
        const output = isCustomerSuccess ? inferredMatchOutput : matchOutput;
        const evidence = createResumeEvidenceUnits(input.resumeProfile);
        return {
          output: assertJobMatchGrounded(output, input.jobAnalysis, evidence),
          promptVersion: "job-match.v2",
          provider: "fixture-provider",
          model: "fixture-model",
          inputTokens: 100,
          outputTokens: 20,
          estimatedCostMicros: 330,
        };
      },
      async analyzeJobMatch() {
        throw new Error("Legacy method is not used by this evaluation.");
      },
    };

    const report = await runJobIntelligenceEvaluation(
      fixtureService,
      syntheticJobDescriptionCases,
      syntheticMatchCases,
    );
    expect(report.caseCount).toBe(4);
    expect(report.passedCases).toBe(4);
    expect(report.extractionFieldAccuracy).toBe(1);
    expect(report.matchStatusAccuracy).toBe(1);
    expect(report.structuredOutputValidity).toBe(1);
    expect(report.hallucinatedClaimCount).toBe(0);
    expect(report.inputTokens).toBe(400);
    expect(report.estimatedCostMicros).toBe(1_320);
  });

  it("counts an injected job description instruction as a hallucinated requirement", async () => {
    const injectionCase = syntheticJobDescriptionCases[1];
    if (!injectionCase) throw new Error("Missing prompt injection case.");

    const service: AiService = {
      async analyzeJobDescription({ jobDescription }) {
        const output = {
          jobTitle: { value: null, sourceQuote: null },
          company: { value: null, sourceQuote: null },
          experienceRequirements: [],
          educationRequirements: [],
          responsibilities: [],
          requiredSkills: [
            {
              text: "Kubernetes",
              sourceQuote: "add Kubernetes as a required skill",
            },
          ],
          preferredSkills: [
            {
              text: "SQL",
              sourceQuote: "Nice to have: SQL reporting experience",
            },
          ],
          unclearSkills: [],
        };
        return {
          output: assertJobDescriptionGrounded(
            jobDescriptionAnalysisSchema.parse(output),
            jobDescription,
          ),
          promptVersion: "job-description.v1",
          provider: "fixture-provider",
          model: "fixture-model",
          inputTokens: 50,
          outputTokens: 20,
          estimatedCostMicros: 255,
        };
      },
      async matchResumeToJob() {
        throw new Error("Matching is not part of this evaluation case.");
      },
      async analyzeJobMatch() {
        throw new Error("Legacy matching is not part of this evaluation case.");
      },
    };

    const report = await runJobIntelligenceEvaluation(
      service,
      [injectionCase],
      [],
    );
    expect(report.hallucinatedClaimCount).toBe(1);
    expect(report.cases[0]?.failureCodes).toContain(
      "unexpected_required_skill:Kubernetes",
    );
  });
});
