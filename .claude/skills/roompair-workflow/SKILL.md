---
name: roompair-workflow
description: How to make and ship any code change in the RoomPair repo — branching, PR size, required checks, and where the UI, design-system, translation and Next.js rules live. Use at the start of every coding task in this repository and again before committing or opening a pull request.
---

# RoomPair workflow

## Before you write code

- Read `AGENTS.md`. Its rules are binding; this skill does not repeat them.
- Next.js here is a newer major with breaking changes. Read the relevant guide
  in `node_modules/next/dist/docs/` before using a Next.js API or convention.
- If the task comes from `docs/plans/`, follow that plan's working rules and
  do only the task you were given.
- Touching migrations, RLS, RPCs, storage, API routes, auth, env vars or user
  input: load the `roompair-security` skill first.

## Branches and pull requests

- `master` is protected: never push to it. One task = one branch = one PR.
- Branch name: `claude/<task-code>-<short-name>` (for example `claude/t2-sentry`),
  unless you were given a branch to use.
- Keep a PR under ~400 changed lines, not counting `tr.json`, generated seed
  data and tests. If it grows, split it into PRs that each pass CI.
- Fill in every section of `.github/pull_request_template.md`.
- Do not mix refactors, formatting or unrelated fixes into a task PR; note
  them as follow-ups instead.

## UI changes

- Follow the "Design system" section of `AGENTS.md`, then
  `src/design-system/README.md` and `src/design-system/languages/card/README.md`.
- Profile content follows the Home / Person / Fit model in `src/lib/discover/sections.ts`.
- Check the change in both demo mode (no env vars) and, when it touches data,
  account mode. Attach screenshots to the PR.

## Text and translations

- All user-facing text goes through `t()` (`useI18n()`) or `useText()`; English
  is the source (`src/lib/locales/en.json`, `src/lib/locales/source.ts`).
- The extractor and sync flow are described in `README.md` ("Keeping `tr.json`
  in sync"). Run `npm run i18n:sync` at the end of a change, or at least
  `npm run i18n:check`, and commit the `tr.json` updates.

## Required checks

Run before every commit that goes into a PR:

```bash
npm run lint && npm run typecheck && npm run check:design && npm test
npm run i18n:check        # or npm run i18n:sync when strings changed
npm run test:db           # whenever supabase/ changed (needs psql + Postgres)
```

- `npm run test:e2e` / `npm run test:accounts` when the change affects flows
  covered in `tests/`; CI runs both on every PR (`.github/workflows/ci.yml`).
- Fix failures you caused; do not weaken a test, lint rule or design check to
  make it pass. If a check fails for reasons outside the task, say so in the PR.

## Commits and docs

- Commit messages: imperative summary line, then why. End with the attribution
  lines the session gives you.
- Never commit `.env*`, secrets, `.lab/` output or local caches.
- Update the doc that describes what you changed (`README.md`,
  `docs/database.md`, `docs/BACKLOG.md`) in the same PR.
- Never run anything against the hosted Supabase project or Vercel without
  explicit human approval.
