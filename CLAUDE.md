# Connector Governance

Lets a system administrator decide which third-party connectors employees can use in ChatGPT desktop. A dashboard publishes one policy for the whole company, and an agent on every computer keeps it in force through OpenAI's own admin rules.

Words such as policy, confirmed, and outstanding have exact meanings: see `GLOSSARY.md`. Specs are in `docs/specs/`, decisions in `docs/adr/`, and what was measured about OpenAI's rules in `docs/research/codex-admin-rules.md`.

## Stack

Independent apps in one repository, with no shared workspace:

- `api`: NestJS 12, ESM, Prisma 7 with PostgreSQL 17, tested with Vitest
- `web`: Next.js 16, Tailwind CSS, next-intl (`en`, `uk`), tested with Vitest and Playwright
- `agent`: Go, standard library only, one binary for Windows, macOS, and Linux. Go runs in Docker, so it does not have to be installed
- `policy-check`: runs a generated policy against a real Codex runtime in Docker

## Commands

Run them inside the app folder.

| Task                              | Command                                                                   |
| --------------------------------- | ------------------------------------------------------------------------- |
| Install                           | `pnpm install`                                                            |
| Dev server                        | `pnpm dev` (API on http://localhost:3000, web on http://localhost:3001)   |
| Local database (`api`)            | `pnpm db:up`, `pnpm db:down` (needs Docker)                               |
| Apply migrations (`api`)          | `pnpm db:deploy`                                                          |
| Change the schema (`api`)         | `pnpm db:migrate --name <change>`                                         |
| Test                              | `pnpm test`                                                               |
| Lint, format, and types           | `pnpm lint`, `pnpm format`, `pnpm typecheck`                              |
| All checks at once                | `pnpm check`                                                              |
| Build                             | `pnpm build`                                                              |
| End-to-end tests (`web`)          | `pnpm test:e2e` (builds and starts both apps on ports 3100 and 3101)      |
| Regenerate API types              | `pnpm openapi` in `api`, then `pnpm generate:api` in `web`                |
| Add an administrator (`api`)      | `pnpm admin:create <email>`, with the password on standard input          |
| Refresh the catalog (`api`)       | `pnpm catalog [commit]`                                                   |
| Check the agent (`agent`)         | `make check`, `make race`                                                 |
| Build the agent (`agent`)         | `make build`, into `dist/`                                                |
| Check a policy (`policy-check`)   | `bash check.sh <folder> <codex version> <approved ids>`                   |
| Check open chats (`policy-check`) | `bash check-open-chats.sh <codex version>`, after `make build` in `agent` |

## Architecture rules

Read the matching file before planning or writing code in that area, even when it has no files yet:

- Backend: `.claude/rules/backend-architecture.md`
- Frontend: `.claude/rules/frontend-architecture.md`
- Login, sessions, tokens: `.claude/rules/auth.md`
- Endpoints, DTOs, and API types: `.claude/rules/api-contract.md`

- Agent: `docs/specs/agent.md` and `docs/specs/agent-protocol.md`
- Anything that changes the files the agent writes: run `policy-check` on the result. Unit tests cannot show what ChatGPT accepts.

General and TDD rules in `.claude/rules/` load on their own.

Write all code, docs, rules, and commit messages in English.
