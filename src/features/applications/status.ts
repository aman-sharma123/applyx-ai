export type ApplicationStatus =
  "saved" | "drafting" | "applied" | "interviewing" | "closed";

export const applicationStatusLabels: Record<ApplicationStatus, string> = {
  saved: "Saved",
  drafting: "Preparing",
  applied: "Applied",
  interviewing: "Interviewing",
  closed: "Closed",
};
