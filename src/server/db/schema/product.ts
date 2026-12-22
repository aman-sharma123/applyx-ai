import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const resumeParseStatus = pgEnum("resume_parse_status", [
  "pending",
  "ready",
  "failed",
]);

export const resumeUploadStatus = pgEnum("resume_upload_status", [
  "pending",
  "ready",
  "failed",
]);

export const resumeProfileRevisionSource = pgEnum(
  "resume_profile_revision_source",
  ["parser", "user_edit"],
);

export const applicationStatus = pgEnum("application_status", [
  "saved",
  "drafting",
  "applied",
  "interviewing",
  "closed",
]);

export const aiRunStatus = pgEnum("ai_run_status", [
  "queued",
  "running",
  "succeeded",
  "failed",
]);

export const userProfiles = pgTable("user_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  displayName: text("display_name"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const resumes = pgTable(
  "resumes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 160 }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("resumes_id_user_id_unique").on(table.id, table.userId),
    index("resumes_owner_created_at_idx").on(table.userId, table.createdAt),
  ],
);

export const resumeVersions = pgTable(
  "resume_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    resumeId: uuid("resume_id").notNull(),
    versionNumber: integer("version_number").notNull(),
    storageKey: text("storage_key").notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    contentType: varchar("content_type", { length: 128 }).notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    sha256: varchar("sha256", { length: 64 }).notNull(),
    uploadStatus: resumeUploadStatus("upload_status")
      .notNull()
      .default("ready"),
    parseStatus: resumeParseStatus("parse_status").notNull().default("pending"),
    parseErrorCode: varchar("parse_error_code", { length: 80 }),
    extractedText: text("extracted_text"),
    parsedProfile: jsonb("parsed_profile"),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("resume_versions_id_user_id_unique").on(table.id, table.userId),
    uniqueIndex("resume_versions_storage_key_unique").on(table.storageKey),
    uniqueIndex("resume_versions_resume_version_unique").on(
      table.resumeId,
      table.versionNumber,
    ),
    foreignKey({
      name: "resume_versions_owner_resume_fk",
      columns: [table.resumeId, table.userId],
      foreignColumns: [resumes.id, resumes.userId],
    }).onDelete("cascade"),
    check(
      "resume_versions_file_size_positive",
      sql`${table.fileSizeBytes} > 0`,
    ),
    check("resume_versions_version_positive", sql`${table.versionNumber} > 0`),
    index("resume_versions_owner_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const resumeProfileRevisions = pgTable(
  "resume_profile_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    resumeVersionId: uuid("resume_version_id").notNull(),
    revisionNumber: integer("revision_number").notNull(),
    schemaVersion: varchar("schema_version", { length: 40 }).notNull(),
    source: resumeProfileRevisionSource("source").notNull(),
    profile: jsonb("profile").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex("resume_profile_revisions_version_number_unique").on(
      table.resumeVersionId,
      table.revisionNumber,
    ),
    foreignKey({
      name: "resume_profile_revisions_owner_version_fk",
      columns: [table.resumeVersionId, table.userId],
      foreignColumns: [resumeVersions.id, resumeVersions.userId],
    }).onDelete("cascade"),
    check(
      "resume_profile_revisions_revision_positive",
      sql`${table.revisionNumber} > 0`,
    ),
    index("resume_profile_revisions_owner_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const jobOpportunities = pgTable(
  "job_opportunities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    company: varchar("company", { length: 200 }),
    roleTitle: varchar("role_title", { length: 200 }).notNull(),
    description: text("description").notNull(),
    sourceUrl: text("source_url"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("job_opportunities_id_user_id_unique").on(
      table.id,
      table.userId,
    ),
    index("job_opportunities_owner_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
    check(
      "job_opportunities_description_nonempty",
      sql`length(trim(${table.description})) > 0`,
    ),
  ],
);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    opportunityId: uuid("opportunity_id").notNull(),
    resumeVersionId: uuid("resume_version_id"),
    status: applicationStatus("status").notNull().default("saved"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex("applications_id_user_id_unique").on(table.id, table.userId),
    foreignKey({
      name: "applications_owner_opportunity_fk",
      columns: [table.opportunityId, table.userId],
      foreignColumns: [jobOpportunities.id, jobOpportunities.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "applications_owner_resume_version_fk",
      columns: [table.resumeVersionId, table.userId],
      foreignColumns: [resumeVersions.id, resumeVersions.userId],
    }),
    index("applications_owner_status_updated_at_idx").on(
      table.userId,
      table.status,
      table.updatedAt,
    ),
  ],
);

export const aiRuns = pgTable(
  "ai_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id").notNull(),
    applicationId: uuid("application_id"),
    opportunityId: uuid("opportunity_id"),
    resumeVersionId: uuid("resume_version_id"),
    task: varchar("task", { length: 80 }).notNull(),
    status: aiRunStatus("status").notNull().default("queued"),
    promptVersion: varchar("prompt_version", { length: 80 }).notNull(),
    failureCode: varchar("failure_code", { length: 80 }),
    provider: varchar("provider", { length: 80 }),
    model: varchar("model", { length: 160 }),
    inputHash: varchar("input_hash", { length: 64 }).notNull(),
    result: jsonb("result"),
    privacyPolicyVersion: varchar("privacy_policy_version", { length: 80 }),
    consentedAt: timestamp("consented_at", { withTimezone: true }),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    estimatedCostMicros: integer("estimated_cost_micros"),
    createdAt: createdAt(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("ai_runs_id_user_id_unique").on(table.id, table.userId),
    foreignKey({
      name: "ai_runs_owner_application_fk",
      columns: [table.applicationId, table.userId],
      foreignColumns: [applications.id, applications.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "ai_runs_owner_opportunity_fk",
      columns: [table.opportunityId, table.userId],
      foreignColumns: [jobOpportunities.id, jobOpportunities.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "ai_runs_owner_resume_version_fk",
      columns: [table.resumeVersionId, table.userId],
      foreignColumns: [resumeVersions.id, resumeVersions.userId],
    }).onDelete("cascade"),
    check(
      "ai_runs_target_present",
      sql`${table.applicationId} IS NOT NULL OR ${table.opportunityId} IS NOT NULL`,
    ),
    check(
      "ai_runs_consent_fields_paired",
      sql`(${table.privacyPolicyVersion} IS NULL) = (${table.consentedAt} IS NULL)`,
    ),
    index("ai_runs_owner_created_at_idx").on(table.userId, table.createdAt),
    index("ai_runs_owner_opportunity_created_at_idx").on(
      table.userId,
      table.opportunityId,
      table.createdAt,
    ),
    check("ai_runs_input_tokens_nonnegative", sql`${table.inputTokens} >= 0`),
    check("ai_runs_output_tokens_nonnegative", sql`${table.outputTokens} >= 0`),
    check(
      "ai_runs_estimated_cost_nonnegative",
      sql`${table.estimatedCostMicros} >= 0`,
    ),
  ],
);
