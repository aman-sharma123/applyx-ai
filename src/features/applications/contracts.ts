import { z } from "zod";

export const applicationStatuses = [
  "saved",
  "drafting",
  "applied",
  "interviewing",
  "closed",
] as const;

export const applicationStatusSchema = z.enum(applicationStatuses);

export type ApplicationActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export const initialApplicationActionState: ApplicationActionState = {
  status: "idle",
};
