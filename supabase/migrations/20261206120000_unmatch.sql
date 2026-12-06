-- Unmatch: either member of a match can end it.
--
-- public.unmatch(match) deletes the match; its messages and read markers go
-- with it (foreign keys cascade), for both people. The caller's swipe on the
-- other person becomes a pass, so that person does not come back in the
-- caller's Discover. The other person's swipe is left as it is and they are
-- not notified: realtime publishes inserts only, so their app drops the
-- conversation on its next read.
--
-- Until now only a block removed a match that had messages; undoing a like
-- (private.remove_match_on_unlike) keeps a conversation that has started.

create or replace function public.unmatch(match uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  member_a uuid;
  member_b uuid;
  other uuid;
begin
  if caller is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  if match is null then
    raise exception 'Match not found.' using errcode = 'P0002';
  end if;

  select m.user_a, m.user_b into member_a, member_b
  from public.matches m
  where m.id = unmatch.match;
  if not found then
    raise exception 'Match not found.' using errcode = 'P0002';
  end if;
  if caller <> member_a and caller <> member_b then
    raise exception 'Not a participant in this match.' using errcode = '42501';
  end if;
  other := case when caller = member_a then member_b else member_a end;

  -- Same pair lock as likes and blocks, so a like arriving at the same moment
  -- cannot recreate the match halfway through.
  perform private.lock_member_pair(member_a, member_b);

  delete from public.matches m where m.id = unmatch.match;
  if not found then
    -- The other person unmatched first.
    raise exception 'Match not found.' using errcode = 'P0002';
  end if;

  -- A pass never creates a match (private.create_match_on_like only acts on
  -- likes), and the match is already gone for private.remove_match_on_unlike.
  insert into public.swipes (swiper_id, target_id, action)
  values (caller, other, 'pass')
  on conflict (swiper_id, target_id) do update set action = 'pass'
  where public.swipes.action <> 'pass';
end;
$$;

comment on function public.unmatch(uuid) is
  'Ends a match the caller is part of: deletes it and its conversation for both people and turns the caller''s swipe into a pass.';

revoke all on function public.unmatch(uuid) from public, anon;
grant execute on function public.unmatch(uuid) to authenticated;
