-- SALTICOR — Learner Management System & Separate Learner Identity (Audited & Hardened)
-- Preserves all existing core team members (public.members, max 5).
-- Never converts public Join SALTICOR applicants into core members.
-- DO NOT execute automatically without running the duplicate-email preflight first.

begin;

-- 1) Dedicated sequence for unique Learner IDs: SLC-LRN-0001 .. SLC-LRN-9999, SLC-LRN-10000, ...
create sequence if not exists public.learner_number_seq start 1;

-- 2) Separate public.learners table (NEVER merged with public.members core team)
create table if not exists public.learners (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  learner_id text not null unique check (learner_id ~ '^SLC-LRN-[0-9]{4,}$'),
  application_id uuid not null unique references public.membership_applications(id) on delete restrict,
  full_name text not null,
  email text not null,
  contact_number text,
  college text not null,
  course text not null,
  current_year text not null,
  technical_interests text[] not null default '{}',
  skills text[] not null default '{}',
  github_url text,
  linkedin_url text,
  status text not null default 'active' check (status in ('active', 'revoked')),
  welcome_certificate_id text not null unique,
  -- SHA-256 hex digest of an ~244-bit CSPRNG opaque verification token (two UUIDv4 values, 122 random bits each; raw token is NEVER stored)
  verification_token_hash text not null unique check (verification_token_hash ~ '^[0-9a-f]{64}$'),
  credential_type text not null default 'organizer_issued_learner',
  issued_at timestamptz not null default pg_catalog.now(),
  issued_by uuid references public.profiles(id),
  revoked_at timestamptz,
  revoked_reason text,
  revoked_by uuid references public.profiles(id),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists learners_status_idx on public.learners(status);
create index if not exists learners_issued_at_idx on public.learners(issued_at desc);

-- Keep updated_at maintained using the existing repository trigger function
drop trigger if exists learners_touch_updated on public.learners;
create trigger learners_touch_updated
  before update on public.learners
  for each row execute function public.touch_updated_at();

-- 3) Application & Learner Credential History table
create table if not exists public.learner_application_history (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  application_id uuid not null references public.membership_applications(id) on delete cascade,
  learner_uuid uuid references public.learners(id) on delete set null,
  action text not null check (action in ('submitted', 'approved', 'rejected', 'credential_revoked', 'token_rotated')),
  actor_id uuid references public.profiles(id),
  notes text,
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists learner_history_app_idx
  on public.learner_application_history(application_id, created_at desc);

-- 4) Strict Row Level Security (private applicant records stay private!)
alter table public.learners enable row level security;
alter table public.learner_application_history enable row level security;

drop policy if exists learners_admin_select on public.learners;
create policy learners_admin_select
  on public.learners for select to authenticated
  using (public.is_admin());

drop policy if exists learners_admin_update on public.learners;
create policy learners_admin_update
  on public.learners for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists learner_history_admin_select on public.learner_application_history;
create policy learner_history_admin_select
  on public.learner_application_history for select to authenticated
  using (public.is_admin());

-- Least-privilege table grants
revoke all on public.learners from anon, authenticated;
grant select on public.learners to authenticated;

revoke all on public.learner_application_history from anon, authenticated;
grant select on public.learner_application_history to authenticated;

-- 5) Safe admin-only RPC to approve/reject a learner application
--    - SET search_path = '' (follows repository security convention)
--    - Uses actual audit_logs columns: entity_type, entity_id
--    - Avoids lpad() truncation beyond 9,999 (SLC-LRN-10000, SLC-LRN-10001, ...)
--    - Issues an ~244-bit CSPRNG opaque verification token (two UUIDv4 values; stores SHA-256 hash only)
create or replace function public.admin_review_learner_application(
  p_application_id uuid,
  p_action text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.membership_applications%rowtype;
  v_seq bigint;
  v_suffix text;
  v_learner_id text;
  v_cert_id text;
  v_raw_token text;
  v_token_hash text;
  v_learner_uuid uuid;
begin
  if not public.is_admin() then
    raise exception 'Permission denied: Founder/Admin authorization required.' using errcode = '42501';
  end if;

  if p_action is null or p_action not in ('approve', 'reject') then
    raise exception 'Invalid action: must be approve or reject.';
  end if;

  select * into v_app
  from public.membership_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Application not found.';
  end if;

  if v_app.status <> 'pending' then
    raise exception 'Application has already been reviewed (%).', v_app.status;
  end if;

  if p_action = 'approve' then
    v_seq := pg_catalog.nextval('public.learner_number_seq');
    -- Prevent lpad() truncation at >= 10000
    v_suffix := case
      when v_seq < 10000 then pg_catalog.lpad(v_seq::text, 4, '0')
      else v_seq::text
    end;
    v_learner_id := 'SLC-LRN-' || v_suffix;
    v_cert_id := 'SLC-CERT-LRN-' || v_suffix;

    -- ~244-bit CSPRNG opaque token from two built-in pg_catalog.gen_random_uuid() (UUIDv4) values
    v_raw_token :=
      pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '') ||
      pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
    v_token_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')),
      'hex'
    );

    insert into public.learners (
      learner_id,
      application_id,
      full_name,
      email,
      contact_number,
      college,
      course,
      current_year,
      technical_interests,
      skills,
      github_url,
      linkedin_url,
      status,
      welcome_certificate_id,
      verification_token_hash,
      issued_by
    ) values (
      v_learner_id,
      v_app.id,
      v_app.full_name,
      v_app.email,
      v_app.contact_number,
      v_app.college,
      v_app.course,
      v_app.current_year,
      v_app.technical_interests,
      v_app.skills,
      v_app.github_url,
      v_app.linkedin_url,
      'active',
      v_cert_id,
      v_token_hash,
      auth.uid()
    )
    returning id into v_learner_uuid;

    update public.membership_applications
    set status = 'approved',
        reviewed_by = auth.uid(),
        reviewed_at = pg_catalog.now()
    where id = v_app.id;

    insert into public.learner_application_history (application_id, learner_uuid, action, actor_id, notes)
    values (
      v_app.id,
      v_learner_uuid,
      'approved',
      auth.uid(),
      coalesce(nullif(pg_catalog.btrim(p_notes), ''), 'Approved as SALTICOR Learner')
    );

    insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'learner_application_approved',
      'learner',
      v_learner_id,
      pg_catalog.jsonb_build_object('application_id', v_app.id, 'welcome_certificate_id', v_cert_id)
    );

    return pg_catalog.jsonb_build_object(
      'status', 'approved',
      'learner_id', v_learner_id,
      'welcome_certificate_id', v_cert_id,
      'verification_token', v_raw_token
    );
  else
    update public.membership_applications
    set status = 'rejected',
        reviewed_by = auth.uid(),
        reviewed_at = pg_catalog.now()
    where id = v_app.id;

    insert into public.learner_application_history (application_id, action, actor_id, notes)
    values (
      v_app.id,
      'rejected',
      auth.uid(),
      coalesce(nullif(pg_catalog.btrim(p_notes), ''), 'Application rejected')
    );

    insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'learner_application_rejected',
      'membership_application',
      v_app.id::text,
      pg_catalog.jsonb_build_object('notes', p_notes)
    );

    return pg_catalog.jsonb_build_object('status', 'rejected');
  end if;
end;
$$;

revoke all on function public.admin_review_learner_application(uuid, text, text) from public, anon;
grant execute on function public.admin_review_learner_application(uuid, text, text) to authenticated;

-- 6) Safe admin-only RPC to rotate a learner's opaque QR verification token
--    (invalidates previous QR token immediately; preserves Learner ID & status)
create or replace function public.admin_rotate_learner_verification_token(p_learner_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner public.learners%rowtype;
  v_raw_token text;
  v_token_hash text;
begin
  if not public.is_admin() then
    raise exception 'Permission denied: Founder/Admin authorization required.' using errcode = '42501';
  end if;

  select * into v_learner
  from public.learners
  where learner_id = pg_catalog.upper(pg_catalog.btrim(p_learner_id))
  for update;

  if not found then
    raise exception 'Learner credential not found.';
  end if;

  v_raw_token :=
    pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '') ||
    pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
  v_token_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')),
    'hex'
  );

  update public.learners
  set verification_token_hash = v_token_hash,
      updated_at = pg_catalog.now()
  where id = v_learner.id;

  insert into public.learner_application_history (application_id, learner_uuid, action, actor_id, notes)
  values (v_learner.application_id, v_learner.id, 'token_rotated', auth.uid(), 'Verification QR token rotated');

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'learner_verification_token_rotated',
    'learner',
    v_learner.learner_id,
    pg_catalog.jsonb_build_object('welcome_certificate_id', v_learner.welcome_certificate_id)
  );

  return pg_catalog.jsonb_build_object(
    'learner_id', v_learner.learner_id,
    'verification_token', v_raw_token
  );
end;
$$;

revoke all on function public.admin_rotate_learner_verification_token(text) from public, anon;
grant execute on function public.admin_rotate_learner_verification_token(text) to authenticated;

-- 7) Safe admin-only RPC to revoke an issued learner credential
create or replace function public.admin_revoke_learner_credential(
  p_learner_id text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner public.learners%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Permission denied: Founder/Admin authorization required.' using errcode = '42501';
  end if;

  select * into v_learner
  from public.learners
  where learner_id = pg_catalog.upper(pg_catalog.btrim(p_learner_id))
  for update;

  if not found then
    raise exception 'Learner credential not found.';
  end if;

  if v_learner.status = 'revoked' then
    return pg_catalog.jsonb_build_object('status', 'revoked', 'already_revoked', true, 'learner_id', v_learner.learner_id);
  end if;

  update public.learners
  set status = 'revoked',
      revoked_at = pg_catalog.now(),
      revoked_reason = coalesce(nullif(pg_catalog.btrim(p_reason), ''), 'Revoked by administrator'),
      revoked_by = auth.uid(),
      updated_at = pg_catalog.now()
  where id = v_learner.id;

  insert into public.learner_application_history (application_id, learner_uuid, action, actor_id, notes)
  values (
    v_learner.application_id,
    v_learner.id,
    'credential_revoked',
    auth.uid(),
    coalesce(nullif(pg_catalog.btrim(p_reason), ''), 'Learner credential revoked')
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'learner_credential_revoked',
    'learner',
    v_learner.learner_id,
    pg_catalog.jsonb_build_object('reason', p_reason)
  );

  return pg_catalog.jsonb_build_object('status', 'revoked', 'learner_id', v_learner.learner_id);
end;
$$;

revoke all on function public.admin_revoke_learner_credential(text, text) from public, anon;
grant execute on function public.admin_revoke_learner_credential(text, text) to authenticated;

-- 8) Safe PUBLIC verification RPC — requires non-guessable 64-hex CSPRNG token.
--    Does NOT accept sequential learner IDs (prevents enumeration/scraping).
--    Returns ONLY minimal non-private fields (ZERO email/phone/motivation/UUID!).
create or replace function public.verify_learner_credential(p_token text)
returns table (
  learner_id text,
  full_name text,
  status text,
  college text,
  course text,
  welcome_certificate_id text,
  issued_at timestamptz,
  revoked_at timestamptz,
  credential_label text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.learner_id,
    l.full_name,
    l.status,
    l.college,
    l.course,
    l.welcome_certificate_id,
    l.issued_at,
    l.revoked_at,
    'Organizer-issued SALTICOR learner credential (not government or university accredited)'::text
  from public.learners l
  where p_token ~ '^[0-9a-f]{64}$'
    and l.verification_token_hash = pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8')),
      'hex'
    )
  limit 1;
$$;

revoke all on function public.verify_learner_credential(text) from public;
grant execute on function public.verify_learner_credential(text) to anon, authenticated;

-- 9) DEFERRED: Unique index on pending application emails.
--    Do NOT uncomment until you run the separate read-only duplicate-email preflight query
--    and confirm zero duplicate pending rows exist!
-- create unique index if not exists membership_applications_unique_pending_email_idx
--   on public.membership_applications (pg_catalog.lower(pg_catalog.btrim(email)))
--   where status = 'pending';

-- Reload PostgREST schema cache
notify pgrst, 'reload schema';

commit;
