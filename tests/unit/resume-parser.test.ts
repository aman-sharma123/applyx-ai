import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  MAX_RESUME_FILE_SIZE_BYTES,
  resumeFileTypes,
} from "@/features/resumes/contracts";
import {
  ResumeFileValidationError,
  sanitizeResumeFileName,
  validateResumeDocument,
} from "@/features/resumes/server/file-validation";
import {
  extractResumeText,
  normalizeResumeProfile,
  ResumeParseError,
} from "@/features/resumes/server/parser";

describe("resume file validation", () => {
  it("accepts a valid PDF signature and rejects a mismatched signature", async () => {
    await expect(
      validateResumeDocument(pdfDocument(), resumeFileTypes.pdf.contentType),
    ).resolves.toBeUndefined();
    await expect(
      validateResumeDocument(
        Buffer.from("not a pdf"),
        resumeFileTypes.pdf.contentType,
      ),
    ).rejects.toMatchObject({ code: "invalid_file_signature" });
  });

  it("rejects files over the 10 MiB limit before parsing", async () => {
    await expect(
      validateResumeDocument(
        new Uint8Array(MAX_RESUME_FILE_SIZE_BYTES + 1),
        resumeFileTypes.pdf.contentType,
      ),
    ).rejects.toBeInstanceOf(ResumeFileValidationError);
  });

  it("validates DOCX archive contents and rejects a compressed archive bomb", async () => {
    const validDocx = docxDocument();
    await expect(
      validateResumeDocument(validDocx, resumeFileTypes.docx.contentType),
    ).resolves.toBeUndefined();

    const archiveBomb = zipFile(
      "word/document.xml",
      Buffer.alloc(21 * 1024 * 1024, 65),
    );
    expect(archiveBomb.byteLength).toBeLessThan(MAX_RESUME_FILE_SIZE_BYTES);
    await expect(
      validateResumeDocument(archiveBomb, resumeFileTypes.docx.contentType),
    ).rejects.toMatchObject({ code: "archive_resource_limit" });
  });

  it("rejects ZIP files that are not DOCX documents", async () => {
    await expect(
      validateResumeDocument(
        zipFile("notes.txt", Buffer.from("not a resume")),
        resumeFileTypes.docx.contentType,
      ),
    ).rejects.toMatchObject({ code: "invalid_docx_archive" });
  });

  it("strips path fragments and control characters from display names", () => {
    expect(sanitizeResumeFileName("C:\\private\\resume\u0000.pdf")).toBe(
      "resume.pdf",
    );
  });
});

describe("local resume parsing and normalization", () => {
  it("extracts text locally from DOCX and keeps explicit sections", async () => {
    const text = await extractResumeText(
      docxDocument(),
      resumeFileTypes.docx.contentType,
    );
    expect(text).toContain("Jane Doe");
    expect(text).toContain("Python");

    const profile = normalizeResumeProfile(text);
    expect(profile.personalInfo.fullName).toBe("Jane Doe");
    expect(profile.personalInfo.email).toBe("jane@example.com");
    expect(profile.skills).toEqual(["Python", "SQL"]);
    expect(profile.professionalSummary).toContain("Data analyst");
    expect(profile.workExperience[0]?.heading).toBe("Analyst at Northstar");
    expect(profile.education[0]?.heading).toBe("BSc, Statistics");
    expect(profile.projects[0]?.heading).toBe("Hiring trends report");
    expect(profile.certifications[0]?.heading).toBe("AWS Cloud Practitioner");
    expect(profile.personalInfo.location).toBeNull();
  });

  it("extracts readable text from a PDF", async () => {
    const text = await extractResumeText(
      pdfDocument(),
      resumeFileTypes.pdf.contentType,
    );
    expect(text).toContain("Jane Doe");
    expect(text).toContain("Professional Summary");
  });

  it("returns a recoverable parsing error for malformed signed PDFs", async () => {
    await expect(
      extractResumeText(
        Buffer.from("%PDF-1.7\ntruncated object"),
        resumeFileTypes.pdf.contentType,
      ),
    ).rejects.toBeInstanceOf(ResumeParseError);
  });

  it("does not fill information that is absent from the document", () => {
    const profile = normalizeResumeProfile("Jane Doe\nSkills\nTypeScript");
    expect(profile.personalInfo.location).toBeNull();
    expect(profile.workExperience).toEqual([]);
    expect(profile.education).toEqual([]);
    expect(profile.projects).toEqual([]);
    expect(profile.certifications).toEqual([]);
  });
});

function docxDocument(): Buffer {
  const types =
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const paragraphs = [
    "Jane Doe",
    "jane@example.com",
    "Professional Summary",
    "Data analyst with a focus on clear reporting.",
    "Skills",
    "Python, SQL",
    "Work Experience",
    "Analyst at Northstar",
    "Education",
    "BSc, Statistics",
    "Projects",
    "Hiring trends report",
    "Certifications",
    "AWS Cloud Practitioner",
  ]
    .map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`)
    .join("");
  const document = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}</w:body></w:document>`;
  return zipFiles([
    ["[Content_Types].xml", Buffer.from(types)],
    ["word/document.xml", Buffer.from(document)],
  ]);
}

function pdfDocument(): Buffer {
  const content = [
    "BT",
    "/F1 18 Tf",
    "72 720 Td",
    "(Jane Doe) Tj",
    "0 -24 Td",
    "(Professional Summary) Tj",
    "0 -24 Td",
    "(Data analyst) Tj",
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
  ];

  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, "latin1"));
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(output, "latin1");
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  output += offsets
    .slice(1)
    .map((offset) => `${offset.toString().padStart(10, "0")} 00000 n \n`)
    .join("");
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(output, "latin1");
}

function zipFile(name: string, data: Buffer): Buffer {
  return zipFiles([[name, data]]);
}

function zipFiles(files: Array<[string, Buffer]>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let localOffset = 0;

  for (const [name, data] of files) {
    const nameBytes = Buffer.from(name);
    const compressed = deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30 + nameBytes.byteLength);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.byteLength, 18);
    local.writeUInt32LE(data.byteLength, 22);
    local.writeUInt16LE(nameBytes.byteLength, 26);
    nameBytes.copy(local, 30);
    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBytes.byteLength);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.byteLength, 20);
    central.writeUInt32LE(data.byteLength, 24);
    central.writeUInt16LE(nameBytes.byteLength, 28);
    central.writeUInt32LE(localOffset, 42);
    nameBytes.copy(central, 46);
    centralParts.push(central);

    localOffset += local.byteLength + compressed.byteLength;
  }

  const localData = Buffer.concat(localParts);
  const centralData = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralData.byteLength, 12);
  end.writeUInt32LE(localData.byteLength, 16);
  return Buffer.concat([localData, centralData, end]);
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}
