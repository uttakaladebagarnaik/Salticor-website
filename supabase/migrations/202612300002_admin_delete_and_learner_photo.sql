-- SALTICOR — Permanent Admin Delete RPC + Zero-Storage-Bucket Compressed Learner Photo
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables (max 5), templates, and legacy admin_review_application.
-- All SECURITY DEFINER functions use SET search_path = '' with plain coalesce()/nullif().

begin;

-- 1) Optional compressed data URL photo column on public.learners (max ~70 KB)
alter table public.learners
  add column if not exists photo_data_url text null;

alter table public.learners
  drop constraint if exists learners_photo_data_url_chk,
  add constraint learners_photo_data_url_chk
    check (
      photo_data_url is null
      or (
        pg_catalog.length(photo_data_url) <= 70000
        and photo_data_url ~ '^data:image/(webp|jpeg|png);base64,'
      )
    );

-- 2) Admin-only RPC to permanently delete a learner or membership application record
create or replace function public.admin_delete_learner_record(
  p_record_kind text,
  p_record_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner public.learners%rowtype;
  v_app_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Permission denied: Founder/Admin authorization required.' using errcode = '42501';
  end if;

  if p_record_kind is null or p_record_kind not in ('application', 'learner') then
    raise exception 'Invalid record kind: must be application or learner.';
  end if;

  if p_record_kind = 'learner' then
    select * into v_learner
    from public.learners
    where id = p_record_id
    for update;

    if not found then
      raise exception 'Learner record not found.';
    end if;

    delete from public.learner_exam_attempts where learner_id = v_learner.learner_id;
    delete from public.learners where id = v_learner.id;

    insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'delete_learner_record',
      'learner',
      v_learner.learner_id,
      pg_catalog.jsonb_build_object('kind', 'learner')
    );

    return pg_catalog.jsonb_build_object('deleted', true, 'kind', 'learner', 'learner_id', v_learner.learner_id);
  else
    select id into v_app_id
    from public.membership_applications
    where id = p_record_id
    for update;

    if not found then
      raise exception 'Application record not found.';
    end if;

    -- Clean up any linked learner row first (ON DELETE RESTRICT on learners.application_id)
    delete from public.learner_exam_attempts
    where learner_id in (select learner_id from public.learners where application_id = v_app_id);
    delete from public.learners where application_id = v_app_id;
    delete from public.membership_applications where id = v_app_id;

    insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
    values (
      auth.uid(),
      'delete_learner_record',
      'membership_application',
      v_app_id::text,
      pg_catalog.jsonb_build_object('kind', 'application')
    );

    return pg_catalog.jsonb_build_object('deleted', true, 'kind', 'application', 'id', v_app_id);
  end if;
end;
$$;

revoke all on function public.admin_delete_learner_record(text, uuid) from public, anon;
grant execute on function public.admin_delete_learner_record(text, uuid) to authenticated;

-- 3) Update SERVICE-ROLE-ONLY auto-approval RPC to accept optional validated compressed photo
drop function if exists public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric);
create or replace function public.server_auto_approve_passed_learner(
  p_full_name text,
  p_email text,
  p_contact_number text default null,
  p_college text default '',
  p_course text default '',
  p_current_year text default '',
  p_department text default 'general_tech',
  p_subtrack text default null,
  p_level text default 'beginner',
  p_score_percentage numeric default 70,
  p_photo_data_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(pg_catalog.btrim(p_email));
  v_name text := pg_catalog.btrim(p_full_name);
  v_photo text := null;
  v_existing public.learners%rowtype;
  v_app_id uuid;
  v_seq bigint;
  v_suffix text;
  v_learner_id text;
  v_cert_id text;
  v_raw_token text;
  v_token_hash text;
begin
  if p_score_percentage is null or p_score_percentage < 70 then
    raise exception 'Auto-approval requires a server-verified score of at least 70%%.';
  end if;
  if v_email = '' or v_name = '' then
    raise exception 'Full name and email are required.';
  end if;

  if p_photo_data_url is not null
     and pg_catalog.length(p_photo_data_url) <= 70000
     and p_photo_data_url ~ '^data:image/(webp|jpeg|png);base64,' then
    v_photo := p_photo_data_url;
  end if;

  select * into v_existing
  from public.learners
  where pg_catalog.lower(pg_catalog.btrim(email)) = v_email
  limit 1;

  if found then
    update public.learners
    set subtrack = coalesce(nullif(pg_catalog.btrim(p_subtrack), ''), subtrack),
        level = coalesce(nullif(pg_catalog.btrim(p_level), ''), level),
        score_percentage = greatest(coalesce(score_percentage, 0), p_score_percentage),
        photo_data_url = coalesce(v_photo, photo_data_url),
        updated_at = pg_catalog.now()
    where id = v_existing.id;

    return pg_catalog.jsonb_build_object(
      'learner_id', v_existing.learner_id,
      'welcome_certificate_id', v_existing.welcome_certificate_id,
      'deduplicated', true
    );
  end if;

  insert into public.membership_applications (
    full_name, email, contact_number, college, course, current_year,
    technical_interests, skills, motivation, privacy_consent, status, reviewed_at
  ) values (
    v_name, v_email, nullif(pg_catalog.btrim(p_contact_number), ''),
    coalesce(nullif(pg_catalog.btrim(p_college), ''), 'Not specified'),
    coalesce(nullif(pg_catalog.btrim(p_course), ''), coalesce(nullif(pg_catalog.btrim(p_subtrack), ''), p_department)),
    coalesce(nullif(pg_catalog.btrim(p_current_year), ''), 'Not specified'),
    array[p_department],
    case when nullif(pg_catalog.btrim(p_subtrack), '') is not null then array[pg_catalog.btrim(p_subtrack)] else array[]::text[] end,
    'Auto-approved after passing SALTICOR onboarding assessment with ' || p_score_percentage::text || '%.',
    true, 'approved', pg_catalog.now()
  )
  returning id into v_app_id;

  v_seq := pg_catalog.nextval('public.learner_number_seq');
  v_suffix := case when v_seq < 10000 then pg_catalog.lpad(v_seq::text, 4, '0') else v_seq::text end;
  v_learner_id := 'SLC-LRN-' || v_suffix;
  v_cert_id := 'SLC-CERT-LRN-' || v_suffix;

  v_raw_token :=
    pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '') ||
    pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
  v_token_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')),
    'hex'
  );

  insert into public.learners (
    learner_id, application_id, full_name, email, contact_number, college, course, current_year,
    technical_interests, skills, status, welcome_certificate_id, verification_token_hash,
    subtrack, level, score_percentage, photo_data_url, mail_sent_at
  ) values (
    v_learner_id, v_app_id, v_name, v_email, nullif(pg_catalog.btrim(p_contact_number), ''),
    coalesce(nullif(pg_catalog.btrim(p_college), ''), 'Not specified'),
    coalesce(nullif(pg_catalog.btrim(p_course), ''), coalesce(nullif(pg_catalog.btrim(p_subtrack), ''), p_department)),
    coalesce(nullif(pg_catalog.btrim(p_current_year), ''), 'Not specified'),
    array[p_department],
    case when nullif(pg_catalog.btrim(p_subtrack), '') is not null then array[pg_catalog.btrim(p_subtrack)] else array[]::text[] end,
    'active', v_cert_id, v_token_hash,
    nullif(pg_catalog.btrim(p_subtrack), ''),
    coalesce(nullif(pg_catalog.btrim(p_level), ''), 'beginner'),
    p_score_percentage, v_photo, null
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null, 'learner_auto_approved_exam_pass', 'learner', v_learner_id,
    pg_catalog.jsonb_build_object(
      'department', p_department, 'subtrack', p_subtrack, 'level', p_level,
      'score_percentage', p_score_percentage, 'welcome_certificate_id', v_cert_id
    )
  );

  return pg_catalog.jsonb_build_object(
    'learner_id', v_learner_id,
    'welcome_certificate_id', v_cert_id,
    'verification_token', v_raw_token,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric, text) to service_role;

-- 4) Update public verification RPC to return non-private photo_data_url, subtrack, level, score_percentage
drop function if exists public.verify_learner_credential(text);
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
  credential_label text,
  exam_name text,
  exam_date timestamptz,
  photo_data_url text,
  subtrack text,
  level text,
  score_percentage numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.learner_id, l.full_name, l.status, l.college, l.course, l.welcome_certificate_id,
    l.issued_at, l.revoked_at,
    'Organizer-issued SALTICOR learner credential (not government or university accredited)'::text,
    null::text, null::timestamptz,
    l.photo_data_url, l.subtrack, l.level, l.score_percentage
  from public.learners l
  where p_token ~ '^[0-9a-f]{64}$'
    and l.verification_token_hash = pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8')),
      'hex'
    )
  union all
  select
    l.learner_id, l.full_name, l.status, l.college, l.course, a.assessment_certificate_id,
    a.submitted_at, l.revoked_at,
    'Organizer-issued SALTICOR assessment certificate (not government or university accredited)'::text,
    e.title, a.submitted_at,
    l.photo_data_url, l.subtrack, l.level, a.score_percentage
  from public.learner_exam_attempts a
  join public.learners l on l.learner_id = a.learner_id
  join public.learner_exams e on e.id = a.exam_id
  where p_token ~ '^[0-9a-f]{64}$'
    and a.passed = true
    and a.verification_token_hash = pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8')),
      'hex'
    )
  limit 1;
$$;

revoke all on function public.verify_learner_credential(text) from public;
grant execute on function public.verify_learner_credential(text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
