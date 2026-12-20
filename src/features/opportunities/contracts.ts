import { z } from "zod";

export const createOpportunitySchema = z.object({
  roleTitle: z.string().trim().min(2).max(200),
  company: z
    .string()
    .trim()
    .max(200)
    .transform((value) => (value.length === 0 ? null : value)),
  description: z.string().trim().min(20).max(30_000),
});

export type CreateOpportunityInput = z.infer<typeof createOpportunitySchema>;

export type OpportunityActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export const initialOpportunityActionState: OpportunityActionState = {
  status: "idle",
};
