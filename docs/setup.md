# Local setup

## Requirements

- Node.js 24 or a compatible newer LTS release
- pnpm 11
- A Neon PostgreSQL project for database-backed auth and migrations

## Environment

Copy `.env.example` to `.env.local` and set:

- `DATABASE_URL`: Neon pooled PostgreSQL connection string for the web runtime.
- `DIRECT_DATABASE_URL`: optional direct connection string for Drizzle migrations.
- `BETTER_AUTH_URL`: local app origin, normally `http://localhost:3000`.
- `BETTER_AUTH_SECRET`: a unique secret with at least 32 characters. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
- `RESUME_STORAGE_ENDPOINT`, `RESUME_STORAGE_REGION`, `RESUME_STORAGE_BUCKET`, `RESUME_STORAGE_ACCESS_KEY_ID`, and `RESUME_STORAGE_SECRET_ACCESS_KEY`: optional private S3-compatible storage settings. Set all five together to enable resume uploads.

Environment validation names invalid variables but never prints their values. `.env.local` is ignored by Git.

## Database

`pnpm db:generate` creates a reviewed SQL migration from the Drizzle schema. `pnpm db:migrate` applies it and requires a configured database connection. Use the direct Neon URL for migration commands when available.

The app schema uses owner IDs on user data and owner-scoped composite foreign keys. Data-access functions must derive the owner from the authenticated session and filter every read by both the row ID and owner ID.

## Authentication and email

Better Auth is mounted at `/api/auth/*` with email/password enabled. `/sign-up` and `/login` use Better Auth's browser client; `/dashboard`, `/opportunities`, `/applications`, and `/resumes` require a server-verified session. Server actions independently authenticate and derive each record owner from that session.

Email delivery, email verification, and password-reset delivery are not configured. Add an email provider and verification/reset callbacks before treating public signup as production-ready.

## Workspace data

Opportunities and application status changes are stored per user. Resume metadata, files, extracted text, and profile revisions are scoped to the signed-in user. The dashboard only shows counts from that user's database records. It does not show generated job-match results.

## Resume intelligence and private storage

Cloudflare R2 is the recommended early-stage provider. Configure the five optional server variables from `.env.example`; for R2, use the account S3 endpoint and `auto` region. Keep credentials server-side and scope the API token to the resume bucket.

Keep the bucket private; do not enable `r2.dev` or a public custom domain. Add a bucket CORS rule allowing `PUT` from the deployed app origin with the `Content-Type` request header. Configure an object lifecycle rule to expire only `staging/` and `processing/` prefixes after one day. Final objects use `resumes/` and must not be included in that cleanup rule.

The browser uploads to a five-minute, key-specific signed URL. The server copies the object to a private processing key, verifies actual size, content type, PDF/DOCX signature, and archive structure, then stores a private final object. Downloads go through an owner-checked route that returns a 60-second signed URL. Files are limited to 10 MiB. DOCX preflight streams entries and caps expanded content at 30 MiB, each entry at 20 MiB, and archive entry count at 500. PDF extraction is limited to 50 pages, 100,000 text characters, two concurrent parses per runtime, and a 20-second PDF parsing timeout.

Text extraction runs locally in the Node.js application and does not call an LLM provider. Extracted text is stored in Neon for review, alongside the latest validated profile cache and append-only profile revisions. Values that cannot be grounded in source text remain empty. Deleting a resume removes its private objects before deleting database records; application records remain but are detached from the deleted resume versions.

### Applying the resume schema migration

The resume intelligence migration is additive and leaves the initial migration unchanged. Run `pnpm db:check` before `pnpm db:migrate`. Migrations prefer `DIRECT_DATABASE_URL` when configured. Review the SQL and target environment before applying a migration to production.

### Applying the job intelligence schema migration

The job intelligence migration (`0002_job_intelligence.sql`) adds opportunity and resume-version ownership links, paired consent metadata, a safe failure code, and an opportunity history index to `ai_runs`. It makes `application_id` optional while retaining its existing composite ownership foreign key. Run `pnpm db:check` before `pnpm db:migrate`; the command uses the direct Neon connection when `DIRECT_DATABASE_URL` is set. The migration is additive and does not rewrite earlier migrations.

## AI provider

The AI service uses an application-owned provider-independent interface and a configured Vercel AI SDK adapter. The first adapter targets the direct OpenAI API. To enable it, set all of these server-only values together in `.env.local` and the deployment environment:

- `AI_PROVIDER=openai`
- `AI_MODEL=gpt-5.4-mini`
- `OPENAI_API_KEY`
- `AI_INPUT_COST_PER_MILLION_USD`
- `AI_OUTPUT_COST_PER_MILLION_USD`

The example rates in `.env.example` are used only to estimate costs and can be updated if provider pricing changes. Provider keys are not returned to the browser or written to logs. Requests disable provider-side response storage. The consent notice says that the selected profile sections (excluding contact details) and job description are sent to OpenAI. OpenAI states API data is not used to train its models by default; its abuse-monitoring logs may retain inputs and outputs for up to 30 days. Keep the notice aligned with current provider terms before launch.

Prompts are versioned in source, responses are validated with Zod, and evidence citations are checked against the supplied job description and resume profile. The matching report distinguishes explicit evidence, inferred alignment, and missing evidence; it does not calculate a hiring probability or a single ATS score. A per-user limit of 20 model runs in a rolling 24-hour period controls early provider spend; a resume comparison uses two runs.

Run `pnpm eval:job-intelligence` to send the four synthetic evaluation cases through the configured live provider and print repeatable extraction, match-status, grounding, validity, latency, token, and estimated-cost metrics. It uses synthetic content only and requires the provider settings above. `pnpm test -- tests/unit/job-intelligence.test.ts` runs the deterministic fixture evaluation without making provider calls or incurring API usage.

## Tests

Run `pnpm test` for unit and integration tests. Run `pnpm exec playwright install chromium` once on a new machine, then `pnpm test:e2e` to build the app and run browser checks against the production server. Resume storage tests use an in-process test adapter and do not require an R2 account. The E2E command sets `APPLYX_E2E_TESTS=true` only for its build and server to expose clearly labeled upload and job analysis fixtures; never set this variable on a deployed application.
