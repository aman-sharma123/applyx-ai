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

Environment validation names invalid variables but never prints their values. `.env.local` is ignored by Git.

## Database

`pnpm db:generate` creates a reviewed SQL migration from the Drizzle schema. `pnpm db:migrate` applies it and requires a configured database connection. Use the direct Neon URL for migration commands when available.

The app schema uses owner IDs on user data and owner-scoped composite foreign keys. Data-access functions must derive the owner from the authenticated session and filter every read by both the row ID and owner ID.

## Authentication and email

Better Auth is mounted at `/api/auth/*` with email/password enabled. No account pages, email delivery provider, verification workflow, or password-reset delivery have been added. Configure a real email provider and verification/reset callbacks before inviting users or deploying public signup.

## AI provider

The AI service accepts a Vercel AI SDK model through an application-owned interface. No provider adapter, provider key, live model call, or automatic fallback is configured. This avoids choosing a vendor or incurring API usage before its privacy terms and cost are approved.

## Tests

Run `pnpm test` for unit and synthetic evaluation tests. Run `pnpm exec playwright install chromium` once on a new machine, then `pnpm test:e2e` to build the app and run browser checks against the production server. Playwright only exercises the informational shell; there is no mock account or mock AI behavior.
