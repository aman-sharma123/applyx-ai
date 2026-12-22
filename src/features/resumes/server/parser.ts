import "server-only";

import mammoth from "mammoth";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  MAX_RESUME_TEXT_CHARACTERS,
  resumeFileTypes,
  type ResumeProfile,
  resumeProfileSchema,
} from "@/features/resumes/contracts";
import {
  ResumeFileValidationError,
  validateResumeDocument,
} from "@/features/resumes/server/file-validation";

const MAX_PDF_PAGES = 50;
const PARSE_TIMEOUT_MS = 20_000;
const MAX_CONCURRENT_PARSERS = 2;
let activeParsers = 0;

export type ResumeParseErrorCode =
  | "invalid_file_type"
  | "invalid_file_signature"
  | "invalid_docx_archive"
  | "document_too_large"
  | "archive_resource_limit"
  | "malformed_pdf"
  | "malformed_docx"
  | "no_text_found"
  | "resource_limit";

export class ResumeParseError extends Error {
  constructor(readonly code: ResumeParseErrorCode) {
    super(code);
    this.name = "ResumeParseError";
  }
}

export async function extractResumeText(
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  if (activeParsers >= MAX_CONCURRENT_PARSERS) {
    throw new ResumeParseError("resource_limit");
  }
  activeParsers += 1;

  try {
    try {
      await validateResumeDocument(bytes, contentType);
    } catch (error) {
      if (error instanceof ResumeFileValidationError) {
        throw new ResumeParseError(error.code);
      }
      throw new ResumeParseError("invalid_docx_archive");
    }

    if (contentType === resumeFileTypes.pdf.contentType) {
      return await extractPdfText(bytes);
    }
    if (contentType === resumeFileTypes.docx.contentType) {
      return await extractDocxText(bytes);
    }
    throw new ResumeParseError("invalid_file_type");
  } finally {
    activeParsers -= 1;
  }
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const loadingTask = getDocument({
    data: new Uint8Array(bytes),
    disableFontFace: true,
    enableXfa: false,
    isOffscreenCanvasSupported: false,
    maxImageSize: 0,
    stopAtErrors: true,
    useSystemFonts: false,
    useWasm: false,
    verbosity: 0,
  });
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void loadingTask.destroy();
  }, PARSE_TIMEOUT_MS);

  try {
    const document = await loadingTask.promise;
    if (document.numPages > MAX_PDF_PAGES) {
      throw new ResumeParseError("resource_limit");
    }

    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      let pageText = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        pageText += item.str;
        pageText += item.hasEOL ? "\n" : " ";
        if (pageText.length > MAX_RESUME_TEXT_CHARACTERS) {
          throw new ResumeParseError("resource_limit");
        }
      }
      pages.push(pageText.trimEnd());
      page.cleanup();
    }

    const extracted = pages.join("\n\n");
    if (!extracted.trim()) throw new ResumeParseError("no_text_found");
    return extracted;
  } catch (error) {
    if (timedOut) throw new ResumeParseError("resource_limit");
    if (error instanceof ResumeParseError) throw error;
    throw new ResumeParseError("malformed_pdf");
  } finally {
    clearTimeout(timeout);
    await loadingTask.destroy().catch(() => undefined);
  }
}

async function extractDocxText(bytes: Uint8Array): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    if (result.value.length > MAX_RESUME_TEXT_CHARACTERS) {
      throw new ResumeParseError("resource_limit");
    }
    if (!result.value.trim()) throw new ResumeParseError("no_text_found");
    return result.value;
  } catch (error) {
    if (error instanceof ResumeParseError) throw error;
    throw new ResumeParseError("malformed_docx");
  }
}

type ResumeSection =
  | "professionalSummary"
  | "skills"
  | "workExperience"
  | "education"
  | "projects"
  | "certifications";

const sectionNames: Record<string, ResumeSection> = {
  about: "professionalSummary",
  "about me": "professionalSummary",
  "career summary": "professionalSummary",
  objective: "professionalSummary",
  profile: "professionalSummary",
  summary: "professionalSummary",
  "professional summary": "professionalSummary",
  skills: "skills",
  "technical skills": "skills",
  competencies: "skills",
  "core competencies": "skills",
  experience: "workExperience",
  "work experience": "workExperience",
  "professional experience": "workExperience",
  "employment history": "workExperience",
  education: "education",
  academic: "education",
  projects: "projects",
  "selected projects": "projects",
  certifications: "certifications",
  "certifications and licenses": "certifications",
  "licenses and certifications": "certifications",
  licenses: "certifications",
};

export function normalizeResumeProfile(extractedText: string): ResumeProfile {
  const lines = extractedText
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replaceAll("\f", "\n")
    .split("\n")
    .map((line) => line.trimEnd());

  const contactLines: string[] = [];
  const sections = new Map<ResumeSection, string[]>();
  let activeSection: ResumeSection | null = null;

  for (const line of lines) {
    const headingText = line.trim().replace(/:$/, "").toLowerCase();
    const section = sectionNames[headingText];
    if (section) {
      activeSection = section;
      if (!sections.has(section)) sections.set(section, []);
      continue;
    }

    if (!activeSection) contactLines.push(line);
    else sections.get(activeSection)?.push(line);
  }

  const contactText = contactLines.join("\n");
  const labeled = (label: string) => {
    const expression = new RegExp(
      `(?:^|\\n)\\s*${label}\\s*:\\s*([^\\n]+)`,
      "i",
    );
    return contactText.match(expression)?.[1]?.trim() ?? null;
  };
  const firstContactLine = contactLines.find((line) => line.trim().length > 0);
  const fullName =
    labeled("name") ??
    (firstContactLine &&
    !firstContactLine.includes("@") &&
    !/^https?:\/\//i.test(firstContactLine.trim()) &&
    !firstContactLine.includes(":")
      ? firstContactLine.trim().slice(0, 200)
      : null);
  const email =
    contactText.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] ?? null;
  const phone =
    labeled("phone") ??
    contactText.match(/(?:\+?\d[\d().\s-]{6,}\d)/)?.[0]?.trim() ??
    null;
  const links = [...contactText.matchAll(/https?:\/\/[^\s<>]+/gi)]
    .map(([link]) => link.replace(/[),.;]+$/, ""))
    .filter((link, index, all) => all.indexOf(link) === index)
    .slice(0, 20);

  const entryList = (section: ResumeSection) =>
    entriesFromLines(sections.get(section) ?? []);
  const summary = cleanSection(sections.get("professionalSummary") ?? []);
  const parsed = {
    personalInfo: {
      fullName,
      email,
      phone,
      location: labeled("location"),
      links,
    },
    professionalSummary: summary || null,
    skills: normalizeSkills(sections.get("skills") ?? []),
    workExperience: entryList("workExperience"),
    education: entryList("education"),
    projects: entryList("projects"),
    certifications: entryList("certifications"),
  };

  return resumeProfileSchema.parse(parsed);
}

function cleanSection(lines: string[]): string {
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n");
}

function entriesFromLines(lines: string[]) {
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      if (current.length > 0) blocks.push(current);
      current = [];
      continue;
    }
    current.push(line.trim());
  }
  if (current.length > 0) blocks.push(current);

  return blocks.map((block) => {
    const headingIndex = block.findIndex((line) => !/^[•*\-–—]/.test(line));
    const heading = headingIndex === -1 ? null : (block[headingIndex] ?? null);
    const details = block.filter((_line, index) => index !== headingIndex);
    return { heading, details };
  });
}

function normalizeSkills(lines: string[]): string[] {
  const skills = lines
    .flatMap((line) => line.split(/[;,|•\n]/))
    .map((skill) => skill.replace(/^[\s*\-–—]+|[\s*\-–—]+$/g, "").trim())
    .filter(Boolean);

  return skills.filter(
    (skill, index) =>
      skills.findIndex(
        (item) => item.toLocaleLowerCase() === skill.toLocaleLowerCase(),
      ) === index,
  );
}
