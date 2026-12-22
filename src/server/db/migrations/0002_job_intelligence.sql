ALTER TABLE "ai_runs" ALTER COLUMN "application_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "opportunity_id" uuid;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "resume_version_id" uuid;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "failure_code" varchar(80);--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "privacy_policy_version" varchar(80);--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "consented_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_owner_opportunity_fk" FOREIGN KEY ("opportunity_id","user_id") REFERENCES "public"."job_opportunities"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_owner_resume_version_fk" FOREIGN KEY ("resume_version_id","user_id") REFERENCES "public"."resume_versions"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_runs_owner_opportunity_created_at_idx" ON "ai_runs" USING btree ("user_id","opportunity_id","created_at");--> statement-breakpoint
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_target_present" CHECK ("ai_runs"."application_id" IS NOT NULL OR "ai_runs"."opportunity_id" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "ai_runs" ADD CONSTRAINT "ai_runs_consent_fields_paired" CHECK (("ai_runs"."privacy_policy_version" IS NULL) = ("ai_runs"."consented_at" IS NULL));