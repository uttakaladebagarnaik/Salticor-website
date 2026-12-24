-- ============================================================================
-- SALTICOR — LEAST-PRIVILEGE FOUNDER-ONLY MEMBER AVATAR UPDATE RPC
-- ============================================================================
-- Root cause: public.members only grants column-level UPDATE on
--   (skills, bio, linkedin_url, github_url, portfolio_url) to `authenticated`.
--   `avatar_url` is intentionally NOT granted directly so regular members
--   cannot bypass Founder approval or modify protected columns.
--
-- This SECURITY DEFINER function lets ONLY public.is_admin() (Founder)
-- update ONLY `avatar_url` (and mirror it to public.member_profiles if present),
-- without loosening ANY table grants or RLS policies on public.members.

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
  if v_clean_url = '' or v_clean_url !~* '^https://' then
    raise exception 'Valid https:// avatar URL is required' using errcode = '22023';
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
