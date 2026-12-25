-- ============================================================================
-- SALTICOR — ALPHANUMERIC MEMBERSHIP ID SYSTEM (REVERSIBLE & NON-DESTRUCTIVE)
-- ============================================================================
-- STATUS: LOCAL MIGRATION FILE ONLY — DO NOT AUTO-EXECUTE ON PRODUCTION.
--
-- New format:
--   Founder: SLC-FOU-XXXX  (4 random uppercase alphanumeric A-Z, 0-9)
--   Member:  SLC-MBR-XXXX  (4 random uppercase alphanumeric A-Z, 0-9)
--
-- Safety guarantees:
--   - Preserves ALL member UUIDs, Auth user IDs, passwords, profiles,
--     projects, certificates, invitations, documents, attendance & QR records.
--   - Keeps an admin-only mapping table `public.member_id_history` so legacy
--     IDs (e.g. SLC-F001, SLC-MBR-0006) are NEVER reused and existing QR codes /
--     logins continue resolving safely.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Admin-only audit mapping table (old_member_id -> new_member_id)
create table if not exists public.member_id_history (
  id bigint generated always as identity primary key,
  member_uuid uuid not null references public.members(id) on delete cascade,
  old_member_id text not null unique,
  new_member_id text not null,
  migrated_at timestamptz not null default now(),
  rolled_back_at timestamptz
);
create index if not exists member_id_history_member_uuid_idx
  on public.member_id_history(member_uuid);
create index if not exists member_id_history_new_id_idx
  on public.member_id_history(new_member_id);

alter table public.member_id_history enable row level security;

drop policy if exists member_id_history_admin_read on public.member_id_history;
create policy member_id_history_admin_read on public.member_id_history
  for select to authenticated
  using (public.is_admin());

revoke all on public.member_id_history from anon, authenticated;
grant select on public.member_id_history to authenticated;

-- 2. Expand CHECK constraints to accept legacy AND new SLC-(FOU|MBR)-[A-Z0-9]{4}
alter table public.members
  drop constraint if exists members_member_id_check;
alter table public.members
  add constraint members_member_id_check
  check (member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|FOU|MBR)-([0-9]{4,6}|[A-Z0-9]{4}))$');

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'team_portfolios'
  ) then
    alter table public.team_portfolios
      drop constraint if exists team_portfolios_member_id_check;
    alter table public.team_portfolios
      add constraint team_portfolios_member_id_check
      check (member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|FOU|MBR)-([0-9]{4,6}|[A-Z0-9]{4}))$');
  end if;
end $$;

-- 3. Globally unique random alphanumeric ID generator (never reuses old IDs)
create or replace function public.generate_permanent_member_id(p_prefix text default 'MBR')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  clean_prefix text;
  raw_bytes bytea;
  suffix text;
  candidate text;
  attempt integer := 0;
begin
  clean_prefix := upper(coalesce(nullif(trim(p_prefix), ''), 'MBR'));
  if clean_prefix = 'FND' then
    clean_prefix := 'FOU';
  end if;
  if clean_prefix not in ('FOU', 'MBR') then
    raise exception 'Invalid member ID prefix: %', clean_prefix using errcode = '22023';
  end if;

  loop
    attempt := attempt + 1;
    if attempt > 64 then
      raise exception 'Could not allocate a unique Member ID after 64 attempts';
    end if;

    raw_bytes := extensions.gen_random_bytes(4);
    suffix :=
      substr(alphabet, (get_byte(raw_bytes, 0) % 36) + 1, 1) ||
      substr(alphabet, (get_byte(raw_bytes, 1) % 36) + 1, 1) ||
      substr(alphabet, (get_byte(raw_bytes, 2) % 36) + 1, 1) ||
      substr(alphabet, (get_byte(raw_bytes, 3) % 36) + 1, 1);

    candidate := 'SLC-' || clean_prefix || '-' || suffix;

    -- Guarantee at least one letter A-Z so new IDs are mathematically disjoint
    -- from legacy numeric-only IDs (e.g. SLC-MBR-0006) and can never be re-migrated.
    if suffix ~ '[A-Z]'
       and not exists (select 1 from public.members where member_id = candidate)
       and not exists (select 1 from public.member_invitations where member_id = candidate)
       and not exists (select 1 from public.member_id_history where old_member_id = candidate or new_member_id = candidate)
    then
      return candidate;
    end if;
  end loop;
end;
$$;

revoke all on function public.generate_permanent_member_id(text) from public;
grant execute on function public.generate_permanent_member_id(text) to service_role;

-- ============================================================================
-- 4. SAFE TRANSACTIONAL MIGRATION FOR EXISTING MEMBERS (REVIEW FIRST!)
--    Uncomment and run ONLY after taking a Supabase backup/snapshot.
-- ============================================================================
/*
begin;

do $$
declare
  rec record;
  v_prefix text;
  v_new_id text;
begin
  for rec in
    select m.id, m.member_id, m.user_id, m.email
    from public.members m
    -- Strictly match ONLY known legacy numeric-only ID formats.
    -- New alphanumeric IDs always contain at least one letter A-Z and are
    -- mathematically impossible to re-migrate.
    where m.member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|MBR)-[0-9]{4,6})$'
      and not exists (
        select 1 from public.member_id_history h
        where h.member_uuid = m.id and h.rolled_back_at is null
      )
    order by m.created_at asc
  loop
    v_prefix := case
      when rec.member_id = 'SLC-F001'
        or lower(coalesce(rec.email, '')) = 'uttakaladeba.codes@gmail.com'
        or exists (select 1 from public.profiles p where p.id = rec.user_id and p.role = 'admin')
      then 'FOU'
      else 'MBR'
    end;

    v_new_id := public.generate_permanent_member_id(v_prefix);

    -- Preserve old -> new mapping for legacy QR/login compatibility & audit
    insert into public.member_id_history(member_uuid, old_member_id, new_member_id)
    values (rec.id, rec.member_id, v_new_id);

    -- Update canonical row (UUID stays untouched!)
    update public.members set member_id = v_new_id where id = rec.id;

    -- Keep denormalized member_id columns synchronized
    update public.member_profiles set member_id = v_new_id where member_uuid = rec.id;
    update public.id_cards set member_id = v_new_id where member_uuid = rec.id;
    update public.member_invitations set member_id = v_new_id where member_id = rec.member_id;

    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'team_portfolios'
    ) then
      update public.team_portfolios set member_id = v_new_id where member_id = rec.member_id;
    end if;

    insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
    values (
      null,
      'member_id_migrated',
      'member',
      v_new_id,
      jsonb_build_object('old_member_id', rec.member_id, 'new_member_id', v_new_id)
    );
  end loop;
end $$;

-- Inspect mapping inside the transaction before committing
select old_member_id, new_member_id, member_uuid from public.member_id_history order by id;

commit;
*/

-- ============================================================================
-- 5. SAFE ONE-TIME TRANSACTIONAL ROLLBACK PLAN
--    Restores ALL 5 tables updated by Section 4 without touching UUIDs,
--    Auth users, passwords, QR tokens, or any other member data.
--    Safe to execute ONLY ONCE; aborts if history is empty, stale, or already
--    rolled back.
-- ============================================================================
/*
begin;

do $$
declare
  v_active_count integer;
  v_mismatch_count integer;
  v_rec record;
begin
  select count(*) into v_active_count
  from public.member_id_history
  where rolled_back_at is null;

  if v_active_count = 0 then
    raise exception 'Rollback aborted: no active (un-reverted) rows in public.member_id_history.';
  end if;

  -- Guard against stale or incomplete history records
  select count(*) into v_mismatch_count
  from public.member_id_history h
  left join public.members m on m.id = h.member_uuid
  where h.rolled_back_at is null
    and (m.id is null or m.member_id <> h.new_member_id);

  if v_mismatch_count > 0 then
    raise exception 'Rollback aborted: % history row(s) do not match current public.members.member_id.', v_mismatch_count;
  end if;

  for v_rec in
    select id, member_uuid, old_member_id, new_member_id
    from public.member_id_history
    where rolled_back_at is null
    order by id desc
  loop
    -- Restore all 5 tables touched by Section 4
    update public.members
    set member_id = v_rec.old_member_id
    where id = v_rec.member_uuid and member_id = v_rec.new_member_id;

    update public.member_profiles
    set member_id = v_rec.old_member_id
    where member_uuid = v_rec.member_uuid and member_id = v_rec.new_member_id;

    update public.id_cards
    set member_id = v_rec.old_member_id
    where member_uuid = v_rec.member_uuid and member_id = v_rec.new_member_id;

    update public.member_invitations
    set member_id = v_rec.old_member_id
    where member_id = v_rec.new_member_id;

    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'team_portfolios'
    ) then
      update public.team_portfolios
      set member_id = v_rec.old_member_id
      where member_id = v_rec.new_member_id;
    end if;

    -- Mark row rolled back so this rollback can NEVER execute twice
    update public.member_id_history
    set rolled_back_at = now()
    where id = v_rec.id;

    insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
    values (
      null,
      'member_id_migration_rolled_back',
      'member',
      v_rec.old_member_id,
      jsonb_build_object('reverted_from', v_rec.new_member_id, 'restored_to', v_rec.old_member_id)
    );
  end loop;
end $$;

-- Verify restored IDs inside the transaction before committing
select old_member_id, new_member_id, rolled_back_at from public.member_id_history order by id;

commit;
*/
