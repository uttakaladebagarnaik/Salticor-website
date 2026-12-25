-- ============================================================================
-- SALTICOR — PHASE A: SECURITY & DATABASE HARDENING MIGRATION
-- ============================================================================
-- STATUS: LOCAL MIGRATION FILE ONLY — DO NOT AUTO-EXECUTE ON PRODUCTION.
-- Apply via Supabase SQL Editor or Supabase CLI (as `postgres` owner) ONLY
-- after Founder review and taking a database backup/snapshot.
--
-- Fixes confirmed audit findings:
--   1. Exact REVOKE/GRANT signature for public.admin_update_member (14 args).
--   2. Restrict projects_public_read RLS so unpublished projects are visible
--      only to admins or members actually assigned to that project.
--   3. Explicit least-privilege REVOKE/GRANT on all 10 ecosystem tables.
--   4. Tighten public.admin_set_member_avatar to accept only HTTPS Supabase
--      Storage URLs inside the `member-avatars` bucket path.
--   5. Safe idempotent duplicate-email inspection SQL (commented) before
--      applying the unique index on public.members(lower(email)).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. READ-ONLY DUPLICATE EMAIL INSPECTION (RUN FIRST, BEFORE THIS MIGRATION)
-- ----------------------------------------------------------------------------
-- select lower(email) as normalized_email, count(*) as row_count, array_agg(member_id) as ids
-- from public.members
-- where email is not null
-- group by lower(email)
-- having count(*) > 1;
--
-- If zero rows are returned above, uncomment the unique index in Section 5 below.

-- ----------------------------------------------------------------------------
-- 1. Fix public.admin_update_member exact REVOKE/GRANT signature (7 text + text[] + 5 text)
-- ----------------------------------------------------------------------------
revoke all on function public.admin_update_member(
  uuid, text, text, text, text, text, text, text, text[], text, text, text, text, text
) from public;
grant execute on function public.admin_update_member(
  uuid, text, text, text, text, text, text, text, text[], text, text, text, text, text
) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Fix projects_public_read RLS (no anonymous leak of unpublished projects)
-- ----------------------------------------------------------------------------
drop policy if exists projects_public_read on public.projects;
create policy projects_public_read on public.projects
  for select to anon, authenticated
  using (
    published = true
    or public.is_admin()
    or exists (
      select 1
      from public.project_members pm
      join public.members m on m.id = pm.member_id
      where pm.project_id = projects.id
        and m.user_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Explicit least-privilege REVOKE/GRANT on all 10 ecosystem tables
-- ----------------------------------------------------------------------------
revoke all on public.member_invitations,
              public.member_profiles,
              public.verification_tokens,
              public.id_cards,
              public.certificates,
              public.event_attendance,
              public.notifications,
              public.email_delivery_logs,
              public.verification_logs,
              public.profile_change_requests
from anon, authenticated;

-- Founder-only management tables (RLS enforces public.is_admin())
grant select, insert, update, delete on public.member_invitations to authenticated;
grant select, insert, update, delete on public.verification_tokens to authenticated;
grant select on public.email_delivery_logs to authenticated;
grant select on public.verification_logs to authenticated;

-- Limited public profile projection (RLS restricts anon to active + is_public = true)
grant select on public.member_profiles to anon, authenticated;
grant insert, update, delete on public.member_profiles to authenticated;

-- Member-scoped tables (RLS restricts non-admins to own rows)
grant select on public.id_cards,
                public.certificates,
                public.event_attendance,
                public.notifications,
                public.profile_change_requests
to authenticated;
grant insert, update, delete on public.id_cards,
                                public.certificates,
                                public.event_attendance,
                                public.notifications
to authenticated;
grant update on public.profile_change_requests to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Tighten public.admin_set_member_avatar URL validation
-- ----------------------------------------------------------------------------
create or replace function public.admin_set_member_avatar(
  p_member_id text,
  p_avatar_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_uuid uuid;
  v_clean_url text;
begin
  if not public.is_admin() then
    raise exception 'Administrator role required' using errcode = '42501';
  end if;

  v_clean_url := trim(coalesce(p_avatar_url, ''));
  if v_clean_url = ''
     or v_clean_url !~* '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/member-avatars/' then
    raise exception 'Avatar URL must be an https:// Supabase Storage URL in the member-avatars bucket'
      using errcode = '22023';
  end if;

  update public.members
  set avatar_url = v_clean_url
  where member_id = trim(p_member_id)
  returning id into v_member_uuid;

  if v_member_uuid is null then
    raise exception 'Member not found: %', p_member_id using errcode = 'P0002';
  end if;

  update public.member_profiles
  set avatar_url = v_clean_url
  where member_uuid = v_member_uuid;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  values (auth.uid(), 'member_avatar_updated', 'member', trim(p_member_id));
end;
$$;

revoke all on function public.admin_set_member_avatar(text, text) from public;
grant execute on function public.admin_set_member_avatar(text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. OPTIONAL (RUN AFTER CONFIRMING ZERO DUPLICATES IN STEP 0):
--    Database-enforced email uniqueness on public.members
-- ----------------------------------------------------------------------------
-- create unique index if not exists members_email_unique_idx
--   on public.members (lower(email))
--   where email is not null;

-- ----------------------------------------------------------------------------
-- ROLLBACK NOTES
-- ----------------------------------------------------------------------------
-- 1. Drop optional index if needed:
--      drop index if exists public.members_email_unique_idx;
-- 2. Revert admin_set_member_avatar URL regex to `^https://` from
--      202612250005_admin_set_member_avatar.sql if a custom Storage domain is used.
-- 3. No data rows are inserted, updated, or deleted by this migration.
