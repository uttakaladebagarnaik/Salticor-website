-- SALTICOR Digital Organization & Membership Ecosystem Migration
-- Extends 202603030001_initial_schema.sql safely with RLS, hashed QR tokens,
-- founder-only invitations, OTP tracking, CR80 ID cards, certificates,
-- attendance, notifications, email delivery logs, verification logs and
-- profile change requests.

create extension if not exists pgcrypto;

-- 1. Roles & lifecycle statuses (safe non-destructive additions)
do $$
begin
  if not exists (select 1 from pg_type where typname = 'ecosystem_member_status') then
    create type public.ecosystem_member_status as enum (
      'INVITED',
      'EMAIL_VERIFICATION_PENDING',
      'PENDING_APPROVAL',
      'ACTIVE',
      'SUSPENDED',
      'REVOKED'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'invitation_state') then
    create type public.invitation_state as enum (
      'pending',
      'email_verified',
      'activated',
      'expired',
      'revoked'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'change_request_status') then
    create type public.change_request_status as enum ('pending', 'approved', 'rejected');
  end if;
end $$;

-- 2. Database-safe permanent Member ID sequence (non-reusable)
create sequence if not exists public.salticor_mbr_seq start 5;

create or replace function public.generate_permanent_member_id(p_prefix text default 'MBR')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_prefix text;
  next_num bigint;
begin
  clean_prefix := upper(coalesce(nullif(trim(p_prefix), ''), 'MBR'));
  if clean_prefix not in ('FND', 'MBR') then
    raise exception 'Invalid member ID prefix';
  end if;
  next_num := nextval('public.salticor_mbr_seq');
  return 'SLC-' || clean_prefix || '-' || lpad(next_num::text, 4, '0');
end;
$$;
revoke all on function public.generate_permanent_member_id(text) from public;
grant execute on function public.generate_permanent_member_id(text) to service_role;

-- 3. Member invitations (Founder-only, bound to exact email, hashed OTP & token)
create table if not exists public.member_invitations (
  id uuid primary key default gen_random_uuid(),
  member_id text not null unique,
  full_name text not null check (length(trim(full_name)) between 2 and 140),
  email text not null check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  designation text not null default 'Member',
  department text not null default 'Software Development',
  institution text,
  bio text not null default '',
  skills text[] not null default '{}',
  joined_at date not null default current_date,
  photo_url text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  invite_token_hash text not null unique,
  otp_hash text,
  otp_expires_at timestamptz,
  otp_attempts integer not null default 0 check (otp_attempts >= 0),
  state public.invitation_state not null default 'pending',
  invited_by uuid references public.profiles(id) on delete set null,
  email_verified_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists member_invitations_active_email_idx
  on public.member_invitations(lower(email))
  where state in ('pending', 'email_verified');
create index if not exists member_invitations_expires_idx on public.member_invitations(expires_at);
create trigger member_invitations_touch_updated
  before update on public.member_invitations
  for each row execute function public.touch_updated_at();

-- 4. Separated limited public profile table (never contains email/phone/OTP/notes)
create table if not exists public.member_profiles (
  id uuid primary key default gen_random_uuid(),
  member_uuid uuid not null unique references public.members(id) on delete cascade,
  member_id text not null unique,
  full_name text not null,
  designation text not null,
  department text,
  show_department_publicly boolean not null default true,
  bio text,
  skills text[] not null default '{}',
  avatar_url text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  lifecycle_status public.ecosystem_member_status not null default 'PENDING_APPROVAL',
  is_public boolean not null default false,
  issued_at date,
  updated_at timestamptz not null default now()
);
create index if not exists member_profiles_public_status_idx
  on public.member_profiles(is_public, lifecycle_status);
create trigger member_profiles_touch_updated
  before update on public.member_profiles
  for each row execute function public.touch_updated_at();

-- 5. Hashed opaque QR verification tokens (raw tokens are never stored)
create table if not exists public.verification_tokens (
  id uuid primary key default gen_random_uuid(),
  member_uuid uuid not null references public.members(id) on delete cascade,
  token_hash text not null unique,
  is_active boolean not null default true,
  rotated_at timestamptz,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists verification_tokens_member_idx
  on public.verification_tokens(member_uuid, is_active);

-- 6. Versioned Digital & Physical CR80 ID cards
create table if not exists public.id_cards (
  id uuid primary key default gen_random_uuid(),
  member_uuid uuid not null references public.members(id) on delete cascade,
  member_id text not null,
  version integer not null default 1 check (version >= 1),
  card_type text not null default 'cr80_dual' check (card_type in ('digital_pdf', 'physical_pvc', 'cr80_dual')),
  issue_date date not null default current_date,
  issued_by uuid references public.profiles(id) on delete set null,
  is_current boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists id_cards_member_idx on public.id_cards(member_uuid, version desc);

-- 7. Certificates
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  member_uuid uuid not null references public.members(id) on delete cascade,
  title text not null,
  category text not null default 'membership',
  certificate_code text not null unique,
  issued_at date not null default current_date,
  file_url text,
  issued_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists certificates_member_idx on public.certificates(member_uuid);

-- 8. Event attendance
create table if not exists public.event_attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  member_uuid uuid not null references public.members(id) on delete cascade,
  status text not null default 'present' check (status in ('registered', 'present', 'absent', 'excused')),
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now(),
  unique (event_id, member_uuid)
);
create index if not exists event_attendance_event_idx on public.event_attendance(event_id);

-- 9. Notifications (member-scoped or organization-wide)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_member_uuid uuid references public.members(id) on delete cascade,
  title text not null,
  body text not null,
  severity text not null default 'info' check (severity in ('info', 'success', 'warning', 'security')),
  is_read boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recipient_idx on public.notifications(recipient_member_uuid, created_at desc);

-- 10. Email delivery logs (NEVER store OTPs or passwords)
create table if not exists public.email_delivery_logs (
  id bigint generated always as identity primary key,
  recipient_masked text not null,
  template text not null,
  subject text not null,
  provider_message_id text,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'retried')),
  error_summary text,
  attempts integer not null default 1,
  triggered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists email_delivery_logs_created_idx on public.email_delivery_logs(created_at desc);

-- 11. Minimal QR verification logs (no visitor PII or raw tokens)
create table if not exists public.verification_logs (
  id bigint generated always as identity primary key,
  member_id text,
  result text not null check (result in ('ACTIVE', 'SUSPENDED', 'REVOKED', 'PENDING_APPROVAL', 'INVALID')),
  checked_at timestamptz not null default now()
);
create index if not exists verification_logs_checked_idx on public.verification_logs(checked_at desc);

-- 12. Profile correction requests (member submits, founder approves/rejects)
create table if not exists public.profile_change_requests (
  id uuid primary key default gen_random_uuid(),
  member_uuid uuid not null references public.members(id) on delete cascade,
  requested_changes jsonb not null,
  reason text not null default '',
  status public.change_request_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists profile_change_requests_status_idx on public.profile_change_requests(status, created_at desc);

-- 13. Secure RPC: hash-based public QR verification (minimal public data only)
create or replace function public.verify_qr_token_hash(p_token_hash text)
returns table (
  member_id text,
  full_name text,
  designation text,
  department text,
  avatar_url text,
  lifecycle_status public.ecosystem_member_status,
  issued_at date
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec record;
begin
  select
    mp.member_id,
    mp.full_name,
    mp.designation,
    case when mp.show_department_publicly then mp.department else null end as department,
    mp.avatar_url,
    mp.lifecycle_status,
    mp.issued_at
  into rec
  from public.verification_tokens vt
  join public.member_profiles mp on mp.member_uuid = vt.member_uuid
  where vt.token_hash = p_token_hash
    and vt.is_active = true
    and (vt.expires_at is null or vt.expires_at > now())
  limit 1;

  if rec.member_id is null then
    insert into public.verification_logs(member_id, result) values (null, 'INVALID');
    return;
  end if;

  insert into public.verification_logs(member_id, result)
  values (
    rec.member_id,
    case
      when rec.lifecycle_status = 'ACTIVE' then 'ACTIVE'
      when rec.lifecycle_status = 'SUSPENDED' then 'SUSPENDED'
      when rec.lifecycle_status = 'REVOKED' then 'REVOKED'
      else 'PENDING_APPROVAL'
    end
  );

  return query select
    rec.member_id,
    rec.full_name,
    rec.designation,
    rec.department,
    rec.avatar_url,
    rec.lifecycle_status,
    rec.issued_at;
end;
$$;
revoke all on function public.verify_qr_token_hash(text) from public;
grant execute on function public.verify_qr_token_hash(text) to service_role;

-- 14. Secure RPC: member submits profile correction request
create or replace function public.submit_profile_change_request(
  p_changes jsonb,
  p_reason text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_uuid uuid;
  v_req_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select id into v_member_uuid from public.members where user_id = auth.uid();
  if v_member_uuid is null then raise exception 'No member record linked to this account'; end if;

  insert into public.profile_change_requests(member_uuid, requested_changes, reason)
  values (v_member_uuid, p_changes, coalesce(trim(p_reason), ''))
  returning id into v_req_id;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  values (auth.uid(), 'profile_change_requested', 'profile_change_request', v_req_id::text);

  return v_req_id;
end;
$$;
revoke all on function public.submit_profile_change_request(jsonb, text) from public;
grant execute on function public.submit_profile_change_request(jsonb, text) to authenticated;

-- 15. Secure RPC: founder reviews profile correction request
create or replace function public.founder_review_change_request(
  p_request_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.profile_change_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Founder administrator role required' using errcode = '42501';
  end if;

  select * into req from public.profile_change_requests where id = p_request_id for update;
  if not found then raise exception 'Change request not found'; end if;
  if req.status <> 'pending' then raise exception 'Request already reviewed'; end if;

  update public.profile_change_requests
  set status = case when p_approve then 'approved'::public.change_request_status else 'rejected'::public.change_request_status end,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_request_id;

  if p_approve then
    update public.members set
      bio = coalesce(req.requested_changes->>'bio', bio),
      linkedin_url = coalesce(req.requested_changes->>'linkedin_url', linkedin_url),
      github_url = coalesce(req.requested_changes->>'github_url', github_url),
      portfolio_url = coalesce(req.requested_changes->>'portfolio_url', portfolio_url)
    where id = req.member_uuid;

    update public.member_profiles set
      bio = coalesce(req.requested_changes->>'bio', bio),
      linkedin_url = coalesce(req.requested_changes->>'linkedin_url', linkedin_url),
      github_url = coalesce(req.requested_changes->>'github_url', github_url),
      portfolio_url = coalesce(req.requested_changes->>'portfolio_url', portfolio_url)
    where member_uuid = req.member_uuid;
  end if;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    case when p_approve then 'profile_change_approved' else 'profile_change_rejected' end,
    'profile_change_request',
    p_request_id::text,
    jsonb_build_object('member_uuid', req.member_uuid)
  );
end;
$$;
revoke all on function public.founder_review_change_request(uuid, boolean) from public;
grant execute on function public.founder_review_change_request(uuid, boolean) to authenticated;

-- 16. Row Level Security on every new table
alter table public.member_invitations enable row level security;
alter table public.member_profiles enable row level security;
alter table public.verification_tokens enable row level security;
alter table public.id_cards enable row level security;
alter table public.certificates enable row level security;
alter table public.event_attendance enable row level security;
alter table public.notifications enable row level security;
alter table public.email_delivery_logs enable row level security;
alter table public.verification_logs enable row level security;
alter table public.profile_change_requests enable row level security;

-- Founder-only policies for sensitive management tables
create policy invitations_admin_all on public.member_invitations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy verification_tokens_admin_all on public.verification_tokens
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy email_logs_admin_read on public.email_delivery_logs
  for select to authenticated using (public.is_admin());

create policy verification_logs_admin_read on public.verification_logs
  for select to authenticated using (public.is_admin());

-- Limited public profile visibility
create policy member_profiles_public_read on public.member_profiles
  for select to anon, authenticated using (is_public = true and lifecycle_status = 'ACTIVE');
create policy member_profiles_self_or_admin on public.member_profiles
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.members m where m.id = member_uuid and m.user_id = (select auth.uid()))
  );
create policy member_profiles_admin_write on public.member_profiles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ID cards: members view their own; founder manages all
create policy id_cards_self_or_admin on public.id_cards
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.members m where m.id = member_uuid and m.user_id = (select auth.uid()))
  );
create policy id_cards_admin_write on public.id_cards
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Certificates: members view their own; founder manages all
create policy certificates_self_or_admin on public.certificates
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.members m where m.id = member_uuid and m.user_id = (select auth.uid()))
  );
create policy certificates_admin_write on public.certificates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Event attendance: members view their own; founder manages all
create policy attendance_self_or_admin on public.event_attendance
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.members m where m.id = member_uuid and m.user_id = (select auth.uid()))
  );
create policy attendance_admin_write on public.event_attendance
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Notifications: members see broadcast (null recipient) or their own; founder manages all
create policy notifications_read_own_or_broadcast on public.notifications
  for select to authenticated using (
    public.is_admin()
    or recipient_member_uuid is null
    or exists (select 1 from public.members m where m.id = recipient_member_uuid and m.user_id = (select auth.uid()))
  );
create policy notifications_admin_write on public.notifications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Profile change requests: members see their own; founder reviews all
create policy change_requests_self_or_admin on public.profile_change_requests
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.members m where m.id = member_uuid and m.user_id = (select auth.uid()))
  );
create policy change_requests_admin_update on public.profile_change_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
