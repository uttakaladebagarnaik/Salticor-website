-- ============================================================================
-- SALTICOR — SAFE FOUNDER-ONLY DATABASE RESET (REVIEW BEFORE RUNNING!)
-- ============================================================================
-- BACKUP RECOMMENDATION (DO FIRST):
--   In Supabase Dashboard -> Database -> Backups, take a manual snapshot OR run:
--   pg_dump --schema-only / --data-only via Supabase CLI before executing Step 2.
--
-- PRESERVES:
--   - Founder account: uttakaladeba.codes@gmail.com / SLC-F001 / role = 'admin'
--   - Organization settings, departments, projects, events, announcements
--   - Sequences (salticor_mbr_seq & member_number_seq are NEVER reset;
--     deleted Member IDs remain permanently retired and are NEVER reused)
--
-- NOTE: This script does NOT delete auth.users rows automatically because
--   Supabase Auth deletion should be performed carefully via the Admin API
--   or Supabase Dashboard -> Authentication -> Users after reviewing Step 1.
-- ============================================================================

-- STEP 1: READ-ONLY INSPECTION — affected record counts (RUN THIS FIRST!)
with founder as (
  select m.id as member_uuid, m.user_id as auth_uid
  from public.members m
  where m.member_id = 'SLC-F001'
     or lower(coalesce(m.email, '')) = 'uttakaladeba.codes@gmail.com'
     or m.user_id in (select p.id from public.profiles p where p.role = 'admin')
),
targets as (
  select id, member_id, full_name, email, user_id, status
  from public.members
  where id not in (select member_uuid from founder)
)
select 'members_to_delete' as table_name, count(*) as affected_rows from targets
union all
select 'member_profiles_to_delete', count(*) from public.member_profiles where member_uuid in (select id from targets)
union all
select 'verification_tokens_to_delete', count(*) from public.verification_tokens where member_uuid in (select id from targets)
union all
select 'verification_records_to_delete', count(*) from public.verification_records where member_id in (select id from targets)
union all
select 'id_cards_to_delete', count(*) from public.id_cards where member_uuid in (select id from targets)
union all
select 'certificates_to_delete', count(*) from public.certificates where member_uuid in (select id from targets)
union all
select 'event_attendance_to_delete', count(*) from public.event_attendance where member_uuid in (select id from targets)
union all
select 'notifications_to_delete', count(*) from public.notifications where recipient_member_uuid in (select id from targets)
union all
select 'profile_change_requests_to_delete', count(*) from public.profile_change_requests where member_uuid in (select id from targets)
union all
select 'project_members_to_delete', count(*) from public.project_members where member_id in (select id from targets)
union all
select 'member_departments_to_delete', count(*) from public.member_departments where member_id in (select id from targets)
union all
select 'member_invitations_to_delete', count(*) from public.member_invitations
  where lower(email) <> 'uttakaladeba.codes@gmail.com';

-- Inspect exact Auth users that are NOT Founder (review manually before deleting in Auth UI):
select id, email, invited_at, email_confirmed_at, created_at
from auth.users
where lower(email) <> 'uttakaladeba.codes@gmail.com'
  and id not in (select id from public.profiles where role = 'admin')
order by created_at;

-- ============================================================================
-- STEP 2: TRANSACTION-WRAPPED CLEANUP (RUN ONLY AFTER REVIEWING STEP 1!)
-- ============================================================================
begin;

-- Store retired IDs in minimal anonymized audit log (NO personal data retained)
insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
select
  null,
  'member_permanently_retired',
  'member',
  m.member_id,
  jsonb_build_object('reason', 'founder_only_reset', 'retired_member_id', m.member_id)
from public.members m
where m.member_id <> 'SLC-F001'
  and lower(coalesce(m.email, '')) <> 'uttakaladeba.codes@gmail.com'
  and (m.user_id is null or m.user_id not in (select id from public.profiles where role = 'admin'));

-- Delete non-Founder invitations (preserves Founder if present)
delete from public.member_invitations
where lower(email) <> 'uttakaladeba.codes@gmail.com';

-- Explicitly delete non-Founder member-scoped records (defense-in-depth alongside cascades)
delete from public.verification_tokens
where member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.verification_records
where member_id in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.id_cards
where member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.certificates
where member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.event_attendance
where member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.notifications
where recipient_member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.profile_change_requests
where member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.project_members
where member_id in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.member_departments
where member_id in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

delete from public.member_profiles
where member_uuid in (
  select id from public.members
  where member_id <> 'SLC-F001'
    and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
    and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'))
);

-- Delete non-Founder member rows (NEVER touches SLC-F001 or admin-linked rows)
delete from public.members
where member_id <> 'SLC-F001'
  and lower(coalesce(email, '')) <> 'uttakaladeba.codes@gmail.com'
  and (user_id is null or user_id not in (select id from public.profiles where role = 'admin'));

-- Confirm only Founder remains
select member_id, full_name, status, is_public from public.members order by member_id;

commit;
