import { z } from "zod";

export const analyzeJobMatchInputSchema = z.object({
  resumeText: z.string().trim().min(80).max(20_000),
  jobDescription: z.string().trim().min(80).max(20_000),
});

export const requirementMatchSchema = z
  .object({
    requirement: z.string().trim().min(3).max(300),
    priority: z.enum(["required", "preferred", "unclear"]),
    status: z.enum(["supported", "partially_supported", "not_evidenced"]),
    jobEvidence: z.string().trim().min(1).max(700),
    resumeEvidence: z.array(z.string().trim().min(1).max(700)).max(5),
    explanation: z.string().trim().min(1).max(800),
  })
  .strict()
  .superRefine((match, context) => {
    if (match.status === "not_evidenced" && match.resumeEvidence.length > 0) {
      context.addIssue({
        code: "custom",
        message:
          "A requirement marked not evidenced cannot cite resume evidence.",
        path: ["resumeEvidence"],
      });
    }

    if (match.status !== "not_evidenced" && match.resumeEvidence.length === 0) {
      context.addIssue({
        code: "custom",
        message: "A supported requirement must cite resume evidence.",
        path: ["resumeEvidence"],
      });
    }
  });

export const jobMatchResultSchema = z
  .object({
    summary: z.string().trim().min(1).max(1_200),
    requirements: z.array(requirementMatchSchema).min(1).max(20),
    nextSteps: z
      .array(
        z
          .object({
            action: z.string().trim().min(1).max(400),
            relatedRequirements: z
              .array(z.string().trim().min(3).max(300))
              .max(5),
          })
          .strict(),
      )
      .max(8),
  })
  .strict();

export type AnalyzeJobMatchInput = z.infer<typeof analyzeJobMatchInputSchema>;
export type RequirementMatch = z.infer<typeof requirementMatchSchema>;
export type JobMatchResult = z.infer<typeof jobMatchResultSchema>;

function normalizeForCitation(text: string): string {
  return text.replace(/\s+/g, " ").trim().toLocaleLowerCase();
}

export function assertGroundedEvidence(
  result: JobMatchResult,
  sources: AnalyzeJobMatchInput,
): JobMatchResult {
  const resume = normalizeForCitation(sources.resumeText);
  const jobDescription = normalizeForCitation(sources.jobDescription);

  for (const match of result.requirements) {
    if (!jobDescription.includes(normalizeForCitation(match.jobEvidence))) {
      throw new Error(
        "AI result contained job evidence not found in the source.",
      );
    }

    for (const quote of match.resumeEvidence) {
      if (!resume.includes(normalizeForCitation(quote))) {
        throw new Error(
          "AI result contained resume evidence not found in the source.",
        );
      }
    }
  }

  return result;
}
