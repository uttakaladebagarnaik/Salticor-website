-- SALTICOR — Mail Tracking & Server-Side Auto-Approval on 70%+ Exam Pass
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables (max 5), templates, and legacy admin_review_application.
-- All SECURITY DEFINER functions use SET search_path = '' with plain coalesce()/nullif().

begin;

-- 1) Add mail tracking & verified exam metadata columns to public.learners
alter table public.learners
  add column if not exists mail_sent_at timestamptz null,
  add column if not exists mail_sent_by uuid null references public.profiles(id),
  add column if not exists subtrack text null,
  add column if not exists level text null,
  add column if not exists score_percentage numeric null;

create index if not exists learners_mail_pending_idx
  on public.learners(status, mail_sent_at)
  where status = 'active' and mail_sent_at is null;

-- 2) Admin-only RPC to mark learner credentials as Mailed or Reset to Pending
create or replace function public.admin_set_learner_mail_status(
  p_learner_id text,
  p_sent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner public.learners%rowtype;
  v_sent_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Permission denied: Founder/Admin authorization required.' using errcode = '42501';
  end if;

  select * into v_learner
  from public.learners
  where learner_id = pg_catalog.upper(pg_catalog.btrim(p_learner_id))
  for update;

  if not found then
    raise exception 'Learner not found.';
  end if;

  v_sent_at := case when p_sent then pg_catalog.now() else null end;

  update public.learners
  set mail_sent_at = v_sent_at,
      mail_sent_by = case when p_sent then auth.uid() else null end,
      updated_at = pg_catalog.now()
  where id = v_learner.id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    case when p_sent then 'learner_mail_marked_sent' else 'learner_mail_reset_pending' end,
    'learner',
    v_learner.learner_id,
    pg_catalog.jsonb_build_object('mail_sent_at', v_sent_at)
  );

  return pg_catalog.jsonb_build_object(
    'learner_id', v_learner.learner_id,
    'mail_sent_at', v_sent_at
  );
end;
$$;

revoke all on function public.admin_set_learner_mail_status(text, boolean) from public, anon;
grant execute on function public.admin_set_learner_mail_status(text, boolean) to authenticated;

-- 3) SERVICE-ROLE-ONLY RPC called by Cloudflare Worker when server-side grading confirms score >= 70%
--    Never callable by anon or authenticated browser users!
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
  p_score_percentage numeric default 70
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(pg_catalog.btrim(p_email));
  v_name text := pg_catalog.btrim(p_full_name);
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

  -- Deduplicate: if email already has a learner record, update exam metadata cleanly instead of spamming duplicates
  select * into v_existing
  from public.learners
  where pg_catalog.lower(pg_catalog.btrim(email)) = v_email
  limit 1;

  if found then
    update public.learners
    set subtrack = coalesce(nullif(pg_catalog.btrim(p_subtrack), ''), subtrack),
        level = coalesce(nullif(pg_catalog.btrim(p_level), ''), level),
        score_percentage = greatest(coalesce(score_percentage, 0), p_score_percentage),
        updated_at = pg_catalog.now()
    where id = v_existing.id;

    return pg_catalog.jsonb_build_object(
      'learner_id', v_existing.learner_id,
      'welcome_certificate_id', v_existing.welcome_certificate_id,
      'deduplicated', true
    );
  end if;

  insert into public.membership_applications (
    full_name,
    email,
    contact_number,
    college,
    course,
    current_year,
    technical_interests,
    skills,
    motivation,
    privacy_consent,
    status,
    reviewed_at
  ) values (
    v_name,
    v_email,
    nullif(pg_catalog.btrim(p_contact_number), ''),
    coalesce(nullif(pg_catalog.btrim(p_college), ''), 'Not specified'),
    coalesce(nullif(pg_catalog.btrim(p_course), ''), coalesce(nullif(pg_catalog.btrim(p_subtrack), ''), p_department)),
    coalesce(nullif(pg_catalog.btrim(p_current_year), ''), 'Not specified'),
    array[p_department],
    case when nullif(pg_catalog.btrim(p_subtrack), '') is not null then array[pg_catalog.btrim(p_subtrack)] else array[]::text[] end,
    'Auto-approved after passing SALTICOR onboarding assessment with ' || p_score_percentage::text || '%.',
    true,
    'approved',
    pg_catalog.now()
  )
  returning id into v_app_id;

  v_seq := pg_catalog.nextval('public.learner_number_seq');
  v_suffix := case
    when v_seq < 10000 then pg_catalog.lpad(v_seq::text, 4, '0')
    else v_seq::text
  end;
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
    status,
    welcome_certificate_id,
    verification_token_hash,
    subtrack,
    level,
    score_percentage,
    mail_sent_at
  ) values (
    v_learner_id,
    v_app_id,
    v_name,
    v_email,
    nullif(pg_catalog.btrim(p_contact_number), ''),
    coalesce(nullif(pg_catalog.btrim(p_college), ''), 'Not specified'),
    coalesce(nullif(pg_catalog.btrim(p_course), ''), coalesce(nullif(pg_catalog.btrim(p_subtrack), ''), p_department)),
    coalesce(nullif(pg_catalog.btrim(p_current_year), ''), 'Not specified'),
    array[p_department],
    case when nullif(pg_catalog.btrim(p_subtrack), '') is not null then array[pg_catalog.btrim(p_subtrack)] else array[]::text[] end,
    'active',
    v_cert_id,
    v_token_hash,
    nullif(pg_catalog.btrim(p_subtrack), ''),
    coalesce(nullif(pg_catalog.btrim(p_level), ''), 'beginner'),
    p_score_percentage,
    null
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null,
    'learner_auto_approved_exam_pass',
    'learner',
    v_learner_id,
    pg_catalog.jsonb_build_object(
      'department', p_department,
      'subtrack', p_subtrack,
      'level', p_level,
      'score_percentage', p_score_percentage,
      'welcome_certificate_id', v_cert_id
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

revoke all on function public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric) to service_role;

notify pgrst, 'reload schema';

commit;
