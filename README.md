# ApplyX AI

ApplyX AI is a career operating system in development. The initial foundation is a modular Next.js monolith with PostgreSQL, Better Auth, a provider-independent AI boundary, and evidence-based job matching contracts.

## Local setup

1. Use Node.js 24 and pnpm 11.
2. Copy `.env.example` to `.env.local` and fill in the values described in [local setup](docs/setup.md).
3. Run `pnpm install` and `pnpm dev`.

The public page is an informational shell. It does not submit data or simulate an authenticated workspace.

## Useful commands

```text
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
pnpm db:generate
pnpm db:check
pnpm db:migrate
```

See [architecture and setup notes](docs/architecture/foundation.md) and the [AI evaluation framework](docs/ai/evaluation.md).
