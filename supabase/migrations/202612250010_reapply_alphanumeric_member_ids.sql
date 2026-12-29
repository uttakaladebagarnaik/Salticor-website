-- ============================================================================
-- SALTICOR — SAFE RE-APPLY OF ALPHANUMERIC MEMBERSHIP ID MIGRATION
-- ============================================================================
-- Context:
--   - First run of Section 4 migrated SLC-F001, SLC-MBR-0007, SLC-MBR-0008.
--   - Section 5 rollback restored those 3 old IDs and set rolled_back_at.
--   - Previous generated IDs remain preserved in public.member_id_history
--     and will NEVER be reused.
--
-- STATUS: LOCAL SQL FILE ONLY — DO NOT AUTO-EXECUTE ON PRODUCTION.
-- Take a manual Supabase backup/snapshot before running in SQL Editor.
-- ============================================================================

begin;

-- 1. Convert full UNIQUE(old_member_id) to a partial unique index so
--    rolled-back history rows stay permanently preserved (and retired) while
--    allowing exactly ONE active (rolled_back_at is null) mapping per old ID.
alter table public.member_id_history
  drop constraint if exists member_id_history_old_member_id_key;

create unique index if not exists member_id_history_active_old_id_idx
  on public.member_id_history (old_member_id)
  where rolled_back_at is null;

-- 2. Re-apply fresh unique alphanumeric IDs to the 3 legacy numeric records.
--    Preserves ALL UUIDs, Auth accounts, passwords, QR tokens, & certificates.
do $$
declare
  rec record;
  v_prefix text;
  v_new_id text;
begin
  for rec in
    select m.id, m.member_id, m.user_id, m.email
    from public.members m
    where m.member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|MBR)-[0-9]{4,6})$'
      and not exists (
        select 1 from public.member_id_history h
        where h.member_uuid = m.id
          and h.rolled_back_at is null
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

    -- generate_permanent_member_id guarantees >= 1 uppercase letter A-Z and
    -- checks members, member_invitations, AND ALL member_id_history rows
    -- (including rolled-back ones) so no previously generated ID is reused.
    v_new_id := public.generate_permanent_member_id(v_prefix);

    insert into public.member_id_history(member_uuid, old_member_id, new_member_id)
    values (rec.id, rec.member_id, v_new_id);

    update public.members
    set member_id = v_new_id
    where id = rec.id;

    update public.member_profiles
    set member_id = v_new_id
    where member_uuid = rec.id;

    update public.id_cards
    set member_id = v_new_id
    where member_uuid = rec.id;

    update public.member_invitations
    set member_id = v_new_id
    where member_id = rec.member_id;

    if exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'team_portfolios'
    ) then
      update public.team_portfolios
      set member_id = v_new_id
      where member_id = rec.member_id;
    end if;

    insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
    values (
      null,
      'member_id_reapplied',
      'member',
      v_new_id,
      jsonb_build_object('old_member_id', rec.member_id, 'new_member_id', v_new_id)
    );
  end loop;
end $$;

-- 3. Inspect active mappings (should show exactly 3 active rows)
select old_member_id, new_member_id, member_uuid, migrated_at, rolled_back_at
from public.member_id_history
order by id;

commit;
