CREATE TYPE "public"."resume_profile_revision_source" AS ENUM('parser', 'user_edit');--> statement-breakpoint
CREATE TYPE "public"."resume_upload_status" AS ENUM('pending', 'ready', 'failed');--> statement-breakpoint
CREATE TABLE "resume_profile_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"resume_version_id" uuid NOT NULL,
	"revision_number" integer NOT NULL,
	"schema_version" varchar(40) NOT NULL,
	"source" "resume_profile_revision_source" NOT NULL,
	"profile" jsonb NOT NULL,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_profile_revisions_revision_positive" CHECK ("resume_profile_revisions"."revision_number" > 0)
);
--> statement-breakpoint
ALTER TABLE "resume_versions" ADD COLUMN "upload_status" "resume_upload_status" DEFAULT 'ready' NOT NULL;--> statement-breakpoint
ALTER TABLE "resume_versions" ADD COLUMN "parse_error_code" varchar(80);--> statement-breakpoint
ALTER TABLE "resume_versions" ADD COLUMN "extracted_text" text;--> statement-breakpoint
ALTER TABLE "resume_profile_revisions" ADD CONSTRAINT "resume_profile_revisions_owner_version_fk" FOREIGN KEY ("resume_version_id","user_id") REFERENCES "public"."resume_versions"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "resume_profile_revisions_version_number_unique" ON "resume_profile_revisions" USING btree ("resume_version_id","revision_number");--> statement-breakpoint
CREATE INDEX "resume_profile_revisions_owner_created_at_idx" ON "resume_profile_revisions" USING btree ("user_id","created_at");