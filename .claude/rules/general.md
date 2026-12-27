# General rules

## Code

- Let names and structure explain the code. Write a comment only when the reason is invisible in the code: a workaround, a non-obvious constraint, a deliberate trade-off. Explain why, in one line where possible.
- Keep every hand-written file, tests included, to 200 lines at most. When a file is about to pass that, split it by responsibility into files with meaningful names. Generated files, lockfiles, and vendored code are exempt.
- Follow the patterns already in the code before adding a new one, and ask before adding a dependency.
- Keep a change to what was asked. Suggest unrelated improvements instead of making them.

## Package manager

Use pnpm only: `pnpm add`, `pnpm exec`, `pnpm dlx`. `api` and `web` are independent apps, each with its own `package.json` and committed `pnpm-lock.yaml`, so run commands inside the app folder.

## ESLint and Prettier

- Every app has both. ESLint owns code quality and Prettier owns formatting, so `eslint-config-prettier` comes last in the ESLint config.
- ESLint enforces the file limit: `"max-lines": ["error", { "max": 200 }]`.
- Fix the code a lint error points at. When a rule has to be disabled, disable it for one line and give the reason.

## Before calling a change done

Run the tests, ESLint, the Prettier check, and the type check. If one fails or was skipped, say so.

## Secrets

- `.env` files are off limits through every tool, including shell commands and scripts that print their contents. Read variable names from `.env.example`, and ask the user when a value matters.
- Add each new environment variable to `.env.example` with a safe placeholder.
- Keep secrets out of code, logs, tests, and commits.
