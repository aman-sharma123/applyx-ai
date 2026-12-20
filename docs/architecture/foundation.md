# Phase 1 foundation

## Shape

ApplyX AI starts as a modular monolith: one Next.js App Router deployment, one Neon PostgreSQL database, and feature modules with server-side application code. The first features are opportunities and job matching. Authentication, database, environment, AI, and logging adapters live under `src/server`.

The App Router is limited to route composition and transport. Server-only services own business rules; repositories own database queries; UI components do not query PostgreSQL directly. Route handlers and Server Actions must be authorized independently.

## Ownership rules

- A user ID must come from `requireUserId()` and the Better Auth session, never from a request body or URL as the authorization identity.
- Every repository query against user-owned data includes the owner ID in its predicate.
- User-owned tables store `user_id`; references between opportunities, resume versions, applications, and AI runs use composite foreign keys that include the owner ID.
- Return explicit DTO selections instead of whole auth or database rows.
- Add integration tests for cross-account access when a test database is configured.

The database does not yet have row-level security. The runtime must continue to use the owner-filtered data-access layer. A separate restricted database role and RLS can be added after the Neon deployment role and transaction setup are selected.

## Database and migrations

Drizzle schema lives under `src/server/db/schema`. Migration files are generated into `src/server/db/migrations`, reviewed, and applied explicitly. The app client is lazy and uses a single pooled Postgres.js connection per runtime instance, so static builds do not need a database secret.

Resume originals are not stored in PostgreSQL. `resume_versions.storage_key` is metadata for a future private object-storage adapter. No object-storage provider is wired in this phase.

## Secrets and logs

Server environment values are validated with Zod when their owning adapter is first used. Validation errors include variable names only. The structured logger accepts a small set of event/context fields; it has no free-form message or payload field for resume text, job descriptions, auth tokens, or provider responses.

## Intentional omissions

The foundation does not include a billing integration, email delivery provider, object store, worker queue, live LLM provider, user-facing auth flows, or a fake dashboard. Those require either a product decision or external credentials and are not simulated.
