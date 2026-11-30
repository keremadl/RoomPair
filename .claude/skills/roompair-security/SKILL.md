---
name: roompair-security
description: Security and database rules for RoomPair. Use before writing or reviewing any change to supabase/migrations, row level security policies, grants, RPC or trigger functions, Storage buckets or storage policies, API routes under src/app/api, sign-in and account flows, environment variables or secrets, the Content-Security-Policy in next.config.ts, or any code that accepts user input or reports errors.
---

# RoomPair security and database rules

The database is the security boundary: the browser holds a public key, so every
rule must hold for a modified client calling the Data API directly (`docs/database.md`).

Reference migrations to copy patterns from:
- `supabase/migrations/20261110090000_core_schema.sql` — revoke-then-grant, column grants, RLS on every table.
- `supabase/migrations/20261110130245_moderation.sql` — private tables, `security definer` RPCs with a caller check, explicit function ACLs.
- `supabase/migrations/20261125223000_security_hardening.sql` — column-level SELECT, deny-all policies on private tables, storage quotas.
- `supabase/migrations/20261126090000_defense_in_depth.sql` — a small, focused follow-up migration.

## Migrations

- Never edit a migration that is already in `supabase/migrations/`. Add a new
  file named `YYYYMMDDHHMMSS_short_name.sql` with a timestamp later than the last one.
- Open with a comment saying what changes and why; prefer idempotent statements
  (`create or replace`, `drop policy if exists`, `if not exists`).
- Keep one concern per migration. Destructive or irreversible steps (dropping
  columns or tables, `delete`/`update` of existing rows, data backfills) go in
  their own migration and their own PR, with the rollback or recovery plan in
  the PR description.
- Never apply a migration, run SQL or delete data on the hosted Supabase
  project (MCP `apply_migration`/`execute_sql`, `supabase db push`, SQL Editor)
  without explicit approval from a human in this conversation. Local and CI
  databases are fine.
- Every DB change ships with assertions in `supabase/tests/policies.sql`:
  what the intended caller can do and what every other caller (anon, another
  member, a suspended member, a non-moderator) cannot. Use `pg_temp.sign_in`
  and `pg_temp.must_fail`. Run `npm run test:db`.
- Update `docs/database.md` when a table, function, bucket or rule changes.

## Tables, grants and RLS

- Every new table: `alter table ... enable row level security;` in the same
  migration, and policies that name `to authenticated` and compare against
  `(select auth.uid())`. No policy for `anon` unless a signed-out visitor
  really needs it (today none does).
- Grants are explicit. Revoke first, then grant only the columns the app
  writes: `grant insert (target_id, action) on public.swipes to authenticated;`.
- Server-owned columns (`id`, timestamps, `verified`, `is_demo`,
  `demo_likes_newcomers`, a report's `status`, `reviewed_by`, `reviewed_at`)
  are never in an INSERT/UPDATE grant. Columns that say who acted
  (`sender_id`, `swiper_id`, `reporter_id`) default to `auth.uid()` and the
  policy's `with check` pins them to the caller.
- Columns other members must not read are removed from the column-level
  SELECT grant (see `profiles` filter preferences and `reports` audit
  columns) and returned to their owner through a narrow RPC
  (`public.my_filter_preferences()`). Adding a column to `profiles` or
  `reports` means updating that SELECT grant list on purpose.
- Use `as restrictive` policies for rules that narrow everything else (suspensions).
- Block and suspension checks (`private.blocked_between`,
  `private.is_suspended`, `private.caller_can_browse`) apply to every read and
  write path that involves another member, including storage and triggers.
- Mirror form limits as `check` constraints; client validation is UX, not security.

## The private schema

- Internal tables (moderators, suspensions, birth dates, anything a member
  must not list) live in `private`, which the Data API does not expose.
  Enable RLS on them too and add a deny-all policy:
  `create policy "No direct access" on private.x for all to anon, authenticated using (false) with check (false);`
- Helper and trigger functions live in `private`; revoke execute from
  `public, anon, authenticated` and grant it back only for helpers policies call.

## Functions (RPC and triggers)

- Every function: `set search_path = ''` and fully qualified names
  (`public.profiles`, `private.is_moderator()`, `pg_catalog` built-ins are fine).
- `security definer` only when the function must bypass RLS. It then
  checks the caller itself before doing anything:
  - signed in: `if (select auth.uid()) is null then raise ... using errcode = '42501';`
  - acts only on the caller's own rows (`where id = (select auth.uid())`), or
  - checks a role (`if not private.is_moderator() then raise ...`), or
    participation (`private.is_match_participant(p_match)`).
- Validate every argument inside the function (allowed values, ranges,
  existence) and raise with a SQLSTATE: `42501` not allowed, `23514` invalid
  value, `P0002` not found. Messages are short and contain no data.
- New functions are executable by PUBLIC by default. Always end with:
  `revoke all on function public.f(args) from public, anon;`
  `grant execute on function public.f(args) to authenticated;`
- Read-only functions are `stable`, return only needed columns and `limit` lists.
- Concurrent writes that create or remove pairs take
  `private.lock_member_pair(a, b)` first.
- Realtime publishes inserts only; do not widen it (a delete event leaks the row's key).

## Storage

- Buckets are private with `file_size_limit` and `allowed_mime_types` set in
  the migration; files are read through 15-minute signed URLs
  (`src/lib/backend/remote.ts`), never public URLs.
- The first path segment is the owner: `<member id>/<file>` or
  `<match id>/<file>`; policies check it with `private.folder_id(name)`.
- Insert policies check membership state and a quota (`private.folder_object_count`);
  reads go through a helper that applies blocks and suspensions
  (`private.can_read_profile_photo`).
- A table column that stores a path gets a `check` tying it to the right
  folder (`messages_photo_path_folder_check`).

## Secrets and configuration

- Secrets only come from environment variables, documented with an empty
  value in `.env.example`. Never commit `.env*` files, keys, tokens or real
  project URLs with credentials.
- Anything prefixed `NEXT_PUBLIC_` is shipped to every browser. Only the
  Supabase URL and publishable key and the Sentry DSN (public by design) may
  use it. The service-role key never
  enters `src/`; server-only secrets are read in route handlers or Edge Functions.
- Third-party keys (email, translation model) stay in that service's secret
  store or a Supabase Edge Function secret.
- Features must work with their config absent: demo mode and CI have no env
  vars (`src/lib/backend/client.ts`).

## API routes and user input

- Follow `src/app/api/translations/route.ts`: fail closed with 503 when not
  configured, authenticate with a constant-time compare
  (`timingSafeEqual`), check the content type, read the body with a byte
  limit and timeout, validate with an allowlist pattern, set
  `Cache-Control: no-store`, `redirect: "error"` and a timeout on outbound
  fetches, and validate the upstream response before using it.
- Validate input where it enters (route handler, RPC argument, `check`
  constraint, `src/lib/store.ts` for stored browser state), not later.
- Never build SQL from strings or render user text as HTML (`dangerouslySetInnerHTML`).

## Errors and logs

- Responses and UI messages are generic and fixed ("Unauthorized."). Never return
  stack traces, SQL, upstream bodies, env values, other members' ids or emails.
- Raw database error text stays inside `src/lib/backend/`; the UI shows a
  translated, generic message (see the `catch` blocks in `src/lib/app-data.ts`).
- Do not log personal data: message bodies, emails, birth dates, photos,
  report details, tokens. Log ids and error codes only.

## Content-Security-Policy

- `next.config.ts` allows only this origin and the Supabase origin. A new script,
  font, image, frame or API host adds exactly that origin to the matching
  directive, only when configured, with a comment. Never `*`, `https:` or
  `'unsafe-eval'` outside development.

## Pre-merge checklist

- [ ] New migration file, no edits to existing ones; destructive steps split out.
- [ ] RLS enabled and policies written for every new table (public and private).
- [ ] Grants revoked then granted per column; server-owned columns not writable.
- [ ] Every function has `set search_path = ''`; every `security definer` one checks the caller.
- [ ] `revoke ... from public, anon` and `grant ... to authenticated` for every new public function.
- [ ] Allow and deny cases added to `supabase/tests/policies.sql`; `npm run test:db` passes.
- [ ] No secrets in code; new env vars in `.env.example`; nothing secret is `NEXT_PUBLIC_`.
- [ ] Input validated at the boundary; errors and logs reveal no internals or personal data.
- [ ] CSP updated for any new third-party origin.
- [ ] Nothing ran against the hosted project without human approval; `docs/database.md` updated.
