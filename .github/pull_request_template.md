## What

<!-- One task per PR. What changes, in a few sentences. Link the plan task (e.g. T2) or issue. -->

## Why

<!-- The problem or goal this solves. -->

## How it was tested

<!-- Commands run, manual steps, demo mode and/or account mode. -->

## Database changes

- [ ] No database changes
- [ ] New migration file(s) (no existing migration edited): <!-- file names -->
- [ ] Allow and deny cases added to `supabase/tests/policies.sql`; `npm run test:db` passes
- [ ] Destructive or data-changing steps: none / in this separate PR, with rollback plan below
- [ ] `docs/database.md` updated

<!-- Anything that must be applied to the hosted project, and by whom. Nothing is applied without approval. -->

## Screenshots (UI)

<!-- Before / after, mobile and desktop. Delete if no UI change. -->

## Checklist

- [ ] `npm run lint && npm run typecheck && npm run check:design && npm test`
- [ ] `npm run i18n:sync` (or at least `npm run i18n:check`); `tr.json` updates committed
- [ ] `npm run test:db` if `supabase/` changed
- [ ] Under ~400 changed lines excluding translations and tests
- [ ] UI follows `src/design-system` and `AGENTS.md`
- [ ] Security rules followed (`.claude/skills/roompair-security/SKILL.md`): no secrets, input validated, no internals or personal data in errors/logs, CSP updated for new origins
