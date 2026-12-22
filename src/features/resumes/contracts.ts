import { z } from "zod";

export const MAX_RESUME_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_RESUME_TEXT_CHARACTERS = 100_000;
export const RESUME_PROFILE_SCHEMA_VERSION = "resume-profile-v1";

export const resumeFileTypes = {
  pdf: {
    contentType: "application/pdf",
    extension: ".pdf",
  },
  docx: {
    contentType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    extension: ".docx",
  },
} as const;

export const resumeEntrySchema = z.object({
  heading: z.string().max(500).nullable(),
  details: z.array(z.string().max(5_000)).max(100),
});

export const resumeProfileSchema = z.object({
  personalInfo: z.object({
    fullName: z.string().max(200).nullable(),
    email: z.email().max(320).nullable(),
    phone: z.string().max(80).nullable(),
    location: z.string().max(200).nullable(),
    links: z.array(z.url().max(2_000)).max(20),
  }),
  professionalSummary: z.string().max(12_000).nullable(),
  skills: z.array(z.string().min(1).max(300)).max(200),
  workExperience: z.array(resumeEntrySchema).max(100),
  education: z.array(resumeEntrySchema).max(100),
  projects: z.array(resumeEntrySchema).max(100),
  certifications: z.array(resumeEntrySchema).max(100),
});

export type ResumeProfile = z.infer<typeof resumeProfileSchema>;

export const startResumeUploadSchema = z
  .object({
    resumeId: z.uuid().optional(),
    title: z.string().trim().min(1).max(160).optional(),
    fileName: z.string().trim().min(1).max(255),
    contentType: z.enum([
      resumeFileTypes.pdf.contentType,
      resumeFileTypes.docx.contentType,
    ]),
    fileSizeBytes: z.number().int().min(1).max(MAX_RESUME_FILE_SIZE_BYTES),
    sha256: z.string().regex(/^[a-f0-9]{64}$/i),
  })
  .superRefine((input, context) => {
    if (!input.resumeId && !input.title) {
      context.addIssue({
        code: "custom",
        message: "A title is required for a new resume.",
        path: ["title"],
      });
    }

    const expectedExtension =
      input.contentType === resumeFileTypes.pdf.contentType
        ? resumeFileTypes.pdf.extension
        : resumeFileTypes.docx.extension;
    if (!input.fileName.toLowerCase().endsWith(expectedExtension)) {
      context.addIssue({
        code: "custom",
        message: "The file name does not match the selected document type.",
        path: ["fileName"],
      });
    }
  });

export function emptyResumeProfile(): ResumeProfile {
  return {
    personalInfo: {
      fullName: null,
      email: null,
      phone: null,
      location: null,
      links: [],
    },
    professionalSummary: null,
    skills: [],
    workExperience: [],
    education: [],
    projects: [],
    certifications: [],
  };
}
