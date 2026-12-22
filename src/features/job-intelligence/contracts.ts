import { z } from "zod";
import {
  resumeProfileSchema,
  type ResumeProfile,
} from "@/features/resumes/contracts";

export const MAX_JOB_DESCRIPTION_CHARACTERS = 30_000;
export const MAX_MATCH_PROFILE_CHARACTERS = 20_000;

const groundedTextSchema = z
  .object({
    text: z.string().trim().min(1).max(500),
    sourceQuote: z.string().trim().min(1).max(700),
  })
  .strict();

const sourcedFieldSchema = z
  .object({
    value: z.string().trim().min(1).max(200).nullable(),
    sourceQuote: z.string().trim().min(1).max(700).nullable(),
  })
  .strict();

export const jobDescriptionAnalysisSchema = z
  .object({
    jobTitle: sourcedFieldSchema,
    company: sourcedFieldSchema,
    experienceRequirements: z
      .array(
        z
          .object({
            text: z.string().trim().min(1).max(500),
            minimumYears: z.number().int().min(0).max(80).nullable(),
            sourceQuote: z.string().trim().min(1).max(700),
          })
          .strict(),
      )
      .max(20),
    educationRequirements: z.array(groundedTextSchema).max(15),
    responsibilities: z.array(groundedTextSchema).max(30),
    requiredSkills: z.array(groundedTextSchema).max(40),
    preferredSkills: z.array(groundedTextSchema).max(40),
    unclearSkills: z.array(groundedTextSchema).max(20),
  })
  .strict();

export type JobDescriptionAnalysis = z.infer<
  typeof jobDescriptionAnalysisSchema
>;

export const analyzeJobDescriptionInputSchema = z.object({
  jobDescription: z.string().trim().min(80).max(MAX_JOB_DESCRIPTION_CHARACTERS),
});

export type AnalyzeJobDescriptionInput = z.infer<
  typeof analyzeJobDescriptionInputSchema
>;

const consentRequestFields = {
  resumeVersionId: z
    .uuid()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  consent: z.literal(true),
  privacyPolicyVersion: z.string().trim().min(1).max(80),
};

export const createAndAnalyzeOpportunityInputSchema = z
  .object({
    roleTitle: z.string().trim().min(2).max(200),
    company: z
      .string()
      .trim()
      .max(200)
      .optional()
      .transform((value) => (value ? value : null)),
    jobDescription: z
      .string()
      .trim()
      .min(80)
      .max(MAX_JOB_DESCRIPTION_CHARACTERS),
    ...consentRequestFields,
  })
  .strict();

export const reanalyzeOpportunityInputSchema = z
  .object(consentRequestFields)
  .strict();

export type CreateAndAnalyzeOpportunityInput = z.infer<
  typeof createAndAnalyzeOpportunityInputSchema
>;

export type ReanalyzeOpportunityInput = z.infer<
  typeof reanalyzeOpportunityInputSchema
>;

export const resumeEvidenceUnitSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]{1,79}$/),
    section: z.enum([
      "professional_summary",
      "skills",
      "work_experience",
      "education",
      "projects",
      "certifications",
    ]),
    label: z.string().trim().min(1).max(160),
    text: z.string().trim().min(1).max(12_000),
  })
  .strict();

export type ResumeEvidenceUnit = z.infer<typeof resumeEvidenceUnitSchema>;

export const matchResumeToJobInputSchema = z
  .object({
    jobAnalysis: jobDescriptionAnalysisSchema,
    resumeProfile: resumeProfileSchema,
  })
  .strict();

export type MatchResumeToJobInput = z.infer<typeof matchResumeToJobInputSchema>;

const evidenceIdsSchema = z.array(resumeEvidenceUnitSchema.shape.id).max(30);

const matchAssessmentSchema = z
  .object({
    status: z.enum(["explicit", "inferred", "not_evidenced", "not_applicable"]),
    evidenceIds: evidenceIdsSchema,
    explanation: z.string().trim().min(1).max(800),
  })
  .strict();

export const jobMatchModelOutputSchema = z
  .object({
    summary: z.string().trim().min(1).max(1_200),
    matchedSkills: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^(required|preferred)-skill-\d+$/),
            skill: z.string().trim().min(1).max(300),
            priority: z.enum(["required", "preferred"]),
            status: z.enum(["explicit", "inferred"]),
            evidenceIds: z
              .array(resumeEvidenceUnitSchema.shape.id)
              .min(1)
              .max(10),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
      )
      .max(40),
    missingSkills: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^(required|preferred)-skill-\d+$/),
            skill: z.string().trim().min(1).max(300),
            priority: z.enum(["required", "preferred"]),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
      )
      .max(80),
    experienceGaps: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^experience-\d+$/),
            assessment: matchAssessmentSchema,
          })
          .strict(),
      )
      .max(20),
    educationGaps: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^education-\d+$/),
            assessment: z
              .object({
                status: z.enum(["explicit", "inferred", "not_evidenced"]),
                evidenceIds: evidenceIdsSchema,
                explanation: z.string().trim().min(1).max(800),
              })
              .strict(),
          })
          .strict(),
      )
      .max(15),
    categoryAssessments: z
      .object({
        skills: matchAssessmentSchema,
        experience: matchAssessmentSchema,
        responsibilities: matchAssessmentSchema,
        education: matchAssessmentSchema,
        projects: matchAssessmentSchema,
      })
      .strict(),
    recommendations: z
      .array(
        z
          .object({
            action: z.string().trim().min(1).max(400),
            rationale: z.string().trim().min(1).max(800),
            relatedRequirementIds: z
              .array(z.string().min(1).max(100))
              .min(1)
              .max(5),
          })
          .strict(),
      )
      .max(8),
  })
  .strict();

export type JobMatchModelOutput = z.infer<typeof jobMatchModelOutputSchema>;

const resumeEvidenceCitationSchema = resumeEvidenceUnitSchema.omit({
  id: true,
});

export const jobMatchReportSchema = z
  .object({
    summary: z.string().trim().min(1).max(1_200),
    matchedSkills: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^(required|preferred)-skill-\d+$/),
            skill: z.string().trim().min(1).max(300),
            priority: z.enum(["required", "preferred"]),
            status: z.enum(["explicit", "inferred"]),
            resumeEvidence: z
              .array(resumeEvidenceCitationSchema)
              .min(1)
              .max(10),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
      )
      .max(40),
    missingSkills: jobMatchModelOutputSchema.shape.missingSkills,
    experienceGaps: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^experience-\d+$/),
            requirement: z.string().trim().min(1).max(500),
            minimumYears: z.number().int().min(0).max(80).nullable(),
            sourceQuote: z.string().trim().min(1).max(700),
            status: z.enum(["explicit", "inferred", "not_evidenced"]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
      )
      .max(20),
    educationGaps: z
      .array(
        z
          .object({
            requirementId: z.string().regex(/^education-\d+$/),
            requirement: z.string().trim().min(1).max(500),
            sourceQuote: z.string().trim().min(1).max(700),
            status: z.enum(["explicit", "inferred", "not_evidenced"]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
      )
      .max(15),
    categoryAssessments: z
      .object({
        skills: z
          .object({
            status: z.enum([
              "explicit",
              "inferred",
              "not_evidenced",
              "not_applicable",
            ]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
        experience: z
          .object({
            status: z.enum([
              "explicit",
              "inferred",
              "not_evidenced",
              "not_applicable",
            ]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
        responsibilities: z
          .object({
            status: z.enum([
              "explicit",
              "inferred",
              "not_evidenced",
              "not_applicable",
            ]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
        education: z
          .object({
            status: z.enum([
              "explicit",
              "inferred",
              "not_evidenced",
              "not_applicable",
            ]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
        projects: z
          .object({
            status: z.enum([
              "explicit",
              "inferred",
              "not_evidenced",
              "not_applicable",
            ]),
            resumeEvidence: z.array(resumeEvidenceCitationSchema).max(30),
            explanation: z.string().trim().min(1).max(800),
          })
          .strict(),
      })
      .strict(),
    recommendations: jobMatchModelOutputSchema.shape.recommendations,
  })
  .strict();

export type JobMatchReport = z.infer<typeof jobMatchReportSchema>;

export const jobIntelligenceAnalysisResultSchema = z
  .object({
    opportunityId: z.uuid(),
    jobAnalysis: jobDescriptionAnalysisSchema,
    matchReport: jobMatchReportSchema.nullable(),
    analysisRunId: z.uuid(),
    matchRunId: z.uuid().nullable(),
  })
  .strict();

export type JobIntelligenceAnalysisResult = z.infer<
  typeof jobIntelligenceAnalysisResultSchema
>;

export class JobIntelligenceInputError extends Error {
  constructor(readonly code: "input_too_large" | "profile_has_no_evidence") {
    super(code);
    this.name = "JobIntelligenceInputError";
  }
}

export class JobIntelligenceGroundingError extends Error {
  constructor(
    readonly code: "ungrounded_job_data" | "invalid_evidence_reference",
  ) {
    super(code);
    this.name = "JobIntelligenceGroundingError";
  }
}

function normalizeEvidence(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

function redactContactDetails(value: string): string {
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, " ")
    .replace(/(?:\+\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function assertContains(source: string, quote: string) {
  if (!normalizeEvidence(source).includes(normalizeEvidence(quote))) {
    throw new JobIntelligenceGroundingError("ungrounded_job_data");
  }
}

export function assertJobDescriptionGrounded(
  analysis: JobDescriptionAnalysis,
  jobDescription: string,
): JobDescriptionAnalysis {
  for (const field of [analysis.jobTitle, analysis.company]) {
    if (field.value === null || field.sourceQuote === null) {
      if (field.value !== null || field.sourceQuote !== null) {
        throw new JobIntelligenceGroundingError("ungrounded_job_data");
      }
      continue;
    }
    assertContains(jobDescription, field.sourceQuote);
    assertContains(field.sourceQuote, field.value);
  }

  for (const requirement of analysis.experienceRequirements) {
    assertContains(jobDescription, requirement.sourceQuote);
    assertContains(requirement.sourceQuote, requirement.text);
    if (
      requirement.minimumYears !== null &&
      !new RegExp(
        `(?:^|\\D)${requirement.minimumYears}\\s*(?:\\+\\s*)?(?:years?|yrs?)\\b|(?:minimum|at least|over)\\s+${requirement.minimumYears}\\b`,
        "i",
      ).test(requirement.sourceQuote)
    ) {
      throw new JobIntelligenceGroundingError("ungrounded_job_data");
    }
  }

  for (const requirement of [
    ...analysis.educationRequirements,
    ...analysis.responsibilities,
    ...analysis.requiredSkills,
    ...analysis.preferredSkills,
    ...analysis.unclearSkills,
  ]) {
    assertContains(jobDescription, requirement.sourceQuote);
    assertContains(requirement.sourceQuote, requirement.text);
  }

  return analysis;
}

export function createResumeEvidenceUnits(
  profile: ResumeProfile,
): ResumeEvidenceUnit[] {
  const units: ResumeEvidenceUnit[] = [];
  const add = (
    section: ResumeEvidenceUnit["section"],
    label: string,
    text: string | null | undefined,
  ) => {
    const normalized = text ? redactContactDetails(text.trim()) : "";
    if (!normalized) return;
    units.push({
      id: `${section.replaceAll("_", "-")}-${units.length + 1}`,
      section,
      label: label.slice(0, 160),
      text: normalized,
    });
  };

  add(
    "professional_summary",
    "Professional summary",
    profile.professionalSummary,
  );
  profile.skills.forEach((skill) => add("skills", "Skill", skill));
  for (const [section, entries] of [
    ["work_experience", profile.workExperience],
    ["education", profile.education],
    ["projects", profile.projects],
    ["certifications", profile.certifications],
  ] as const) {
    entries.forEach((entry, index) => {
      if (entry.heading)
        add(
          section,
          `${section.replaceAll("_", " ")} ${index + 1}`,
          entry.heading,
        );
      entry.details.forEach((detail, detailIndex) =>
        add(
          section,
          `${section.replaceAll("_", " ")} ${index + 1}, detail ${detailIndex + 1}`,
          detail,
        ),
      );
    });
  }

  if (units.length === 0) {
    throw new JobIntelligenceInputError("profile_has_no_evidence");
  }

  const totalCharacters = units.reduce(
    (total, unit) => total + unit.text.length,
    0,
  );
  if (units.length > 200 || totalCharacters > MAX_MATCH_PROFILE_CHARACTERS) {
    throw new JobIntelligenceInputError("input_too_large");
  }

  return units;
}

export function assertJobMatchGrounded(
  output: JobMatchModelOutput,
  jobAnalysis: JobDescriptionAnalysis,
  evidenceUnits: readonly ResumeEvidenceUnit[],
): JobMatchReport {
  const evidenceById = new Map(evidenceUnits.map((item) => [item.id, item]));
  const requiredSkillsById = new Map(
    jobAnalysis.requiredSkills.map((item, index) => [
      `required-skill-${index}`,
      item,
    ]),
  );
  const preferredSkillsById = new Map(
    jobAnalysis.preferredSkills.map((item, index) => [
      `preferred-skill-${index}`,
      item,
    ]),
  );
  const requiredSkillIds = new Set(requiredSkillsById.keys());
  const preferredSkillIds = new Set(preferredSkillsById.keys());
  const experienceIds = new Set(
    jobAnalysis.experienceRequirements.map(
      (_item, index) => `experience-${index}`,
    ),
  );
  const educationIds = new Set(
    jobAnalysis.educationRequirements.map(
      (_item, index) => `education-${index}`,
    ),
  );
  const responsibilityIds = new Set(
    jobAnalysis.responsibilities.map(
      (_item, index) => `responsibility-${index}`,
    ),
  );
  const allSkillIds = new Set([...requiredSkillIds, ...preferredSkillIds]);

  const citationsFor = (ids: readonly string[]) => {
    const citations = ids.map((id) => {
      const evidence = evidenceById.get(id);
      if (!evidence) {
        throw new JobIntelligenceGroundingError("invalid_evidence_reference");
      }
      return {
        section: evidence.section,
        label: evidence.label,
        text: evidence.text,
      };
    });
    return citations;
  };

  for (const skill of output.matchedSkills) {
    const requirement =
      skill.priority === "required"
        ? requiredSkillsById.get(skill.requirementId)
        : preferredSkillsById.get(skill.requirementId);
    if (
      !requirement ||
      normalizeEvidence(skill.skill) !== normalizeEvidence(requirement.text)
    ) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
    citationsFor(skill.evidenceIds);
  }
  for (const skill of output.missingSkills) {
    const requirement =
      skill.priority === "required"
        ? requiredSkillsById.get(skill.requirementId)
        : preferredSkillsById.get(skill.requirementId);
    if (
      !requirement ||
      normalizeEvidence(skill.skill) !== normalizeEvidence(requirement.text)
    ) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
  }
  const reportedSkillIds = [
    ...output.matchedSkills.map((skill) => skill.requirementId),
    ...output.missingSkills.map((skill) => skill.requirementId),
  ];
  if (
    new Set(reportedSkillIds).size !== reportedSkillIds.length ||
    [...allSkillIds].some((id) => !reportedSkillIds.includes(id))
  ) {
    throw new JobIntelligenceGroundingError("invalid_evidence_reference");
  }
  const reportedExperienceIds = output.experienceGaps.map(
    (gap) => gap.requirementId,
  );
  if (
    new Set(reportedExperienceIds).size !== reportedExperienceIds.length ||
    [...experienceIds].some((id) => !reportedExperienceIds.includes(id))
  ) {
    throw new JobIntelligenceGroundingError("invalid_evidence_reference");
  }
  const reportedEducationIds = output.educationGaps.map(
    (gap) => gap.requirementId,
  );
  if (
    new Set(reportedEducationIds).size !== reportedEducationIds.length ||
    [...educationIds].some((id) => !reportedEducationIds.includes(id))
  ) {
    throw new JobIntelligenceGroundingError("invalid_evidence_reference");
  }
  for (const gap of output.experienceGaps) {
    if (!experienceIds.has(gap.requirementId)) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
    if (
      (gap.assessment.status === "not_evidenced" &&
        gap.assessment.evidenceIds.length > 0) ||
      (gap.assessment.status !== "not_evidenced" &&
        gap.assessment.evidenceIds.length === 0)
    ) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
    citationsFor(gap.assessment.evidenceIds);
  }
  for (const gap of output.educationGaps) {
    if (!educationIds.has(gap.requirementId)) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
    if (
      (["not_evidenced", "not_applicable"].includes(gap.assessment.status) &&
        gap.assessment.evidenceIds.length > 0) ||
      (!["not_evidenced", "not_applicable"].includes(gap.assessment.status) &&
        gap.assessment.evidenceIds.length === 0)
    ) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
    citationsFor(gap.assessment.evidenceIds);
  }
  for (const assessment of Object.values(output.categoryAssessments)) {
    if (
      (["not_evidenced", "not_applicable"].includes(assessment.status) &&
        assessment.evidenceIds.length > 0) ||
      (!["not_evidenced", "not_applicable"].includes(assessment.status) &&
        assessment.evidenceIds.length === 0)
    ) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
    citationsFor(assessment.evidenceIds);
  }

  const validRequirementIds = new Set([
    ...requiredSkillIds,
    ...preferredSkillIds,
    ...experienceIds,
    ...educationIds,
    ...responsibilityIds,
  ]);
  for (const recommendation of output.recommendations) {
    if (
      recommendation.relatedRequirementIds.some(
        (id) => !validRequirementIds.has(id),
      )
    ) {
      throw new JobIntelligenceGroundingError("invalid_evidence_reference");
    }
  }

  return jobMatchReportSchema.parse({
    summary: output.summary,
    matchedSkills: output.matchedSkills.map((skill) => ({
      requirementId: skill.requirementId,
      skill: skill.skill,
      priority: skill.priority,
      status: skill.status,
      resumeEvidence: citationsFor(skill.evidenceIds),
      explanation: skill.explanation,
    })),
    missingSkills: output.missingSkills,
    experienceGaps: output.experienceGaps.map((gap) => ({
      requirementId: gap.requirementId,
      requirement:
        jobAnalysis.experienceRequirements[
          Number(gap.requirementId.slice("experience-".length))
        ]!.text,
      minimumYears:
        jobAnalysis.experienceRequirements[
          Number(gap.requirementId.slice("experience-".length))
        ]!.minimumYears,
      sourceQuote:
        jobAnalysis.experienceRequirements[
          Number(gap.requirementId.slice("experience-".length))
        ]!.sourceQuote,
      status: gap.assessment.status,
      resumeEvidence: citationsFor(gap.assessment.evidenceIds),
      explanation: gap.assessment.explanation,
    })),
    educationGaps: output.educationGaps.map((gap) => ({
      requirementId: gap.requirementId,
      requirement:
        jobAnalysis.educationRequirements[
          Number(gap.requirementId.slice("education-".length))
        ]!.text,
      sourceQuote:
        jobAnalysis.educationRequirements[
          Number(gap.requirementId.slice("education-".length))
        ]!.sourceQuote,
      status: gap.assessment.status,
      resumeEvidence: citationsFor(gap.assessment.evidenceIds),
      explanation: gap.assessment.explanation,
    })),
    categoryAssessments: Object.fromEntries(
      Object.entries(output.categoryAssessments).map(
        ([category, assessment]) => [
          category,
          {
            status: assessment.status,
            resumeEvidence: citationsFor(assessment.evidenceIds),
            explanation: assessment.explanation,
          },
        ],
      ),
    ),
    recommendations: output.recommendations,
  });
}

export function createJobRequirementIds(analysis: JobDescriptionAnalysis) {
  return {
    requiredSkills: analysis.requiredSkills.map((item, index) => ({
      id: `required-skill-${index}`,
      ...item,
    })),
    preferredSkills: analysis.preferredSkills.map((item, index) => ({
      id: `preferred-skill-${index}`,
      ...item,
    })),
    experienceRequirements: analysis.experienceRequirements.map(
      (item, index) => ({
        id: `experience-${index}`,
        ...item,
      }),
    ),
    educationRequirements: analysis.educationRequirements.map(
      (item, index) => ({
        id: `education-${index}`,
        ...item,
      }),
    ),
    responsibilities: analysis.responsibilities.map((item, index) => ({
      id: `responsibility-${index}`,
      ...item,
    })),
  };
}
