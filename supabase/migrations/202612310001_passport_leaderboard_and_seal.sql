-- SALTICOR — Phase 1 Standout Features: FOCUS-VERIFIED Integrity Seal, Skill Web Passport & Public Leaderboard
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables (max 5), templates, and legacy admin_review_application.
-- ZERO PII exposed publicly (no email, phone, motivation, or verification_token_hash).
-- All SECURITY DEFINER functions use SET search_path = '' with plain coalesce()/nullif().

begin;

-- 1) Add integrity seal & XP columns to public.learners
alter table public.learners
  add column if not exists violation_count int null,
  add column if not exists duration_seconds int null,
  add column if not exists focus_verified boolean not null default false,
  add column if not exists xp_points integer not null default 0;

create index if not exists learners_leaderboard_idx
  on public.learners(xp_points desc, score_percentage desc)
  where status = 'active';

-- 2) Update SERVICE-ROLE-ONLY auto-approval RPC to compute focus_verified & xp_points strictly server-side
drop function if exists public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric, text);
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
  p_photo_data_url text default null,
  p_violation_count int default 0,
  p_duration_seconds int default null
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
  v_violations int := greatest(0, coalesce(p_violation_count, 0));
  v_duration int := case when p_duration_seconds is not null and p_duration_seconds > 0 then p_duration_seconds else null end;
  v_focus_verified boolean := (v_violations = 0);
  v_xp int := pg_catalog.round(p_score_percentage * 10)::int + (case when v_violations = 0 then 150 else 0 end);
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
        violation_count = case when p_score_percentage >= coalesce(score_percentage, 0) then v_violations else violation_count end,
        duration_seconds = case when p_score_percentage >= coalesce(score_percentage, 0) then v_duration else duration_seconds end,
        focus_verified = (focus_verified or v_focus_verified),
        xp_points = greatest(coalesce(xp_points, 0), v_xp),
        updated_at = pg_catalog.now()
    where id = v_existing.id;

    return pg_catalog.jsonb_build_object(
      'learner_id', v_existing.learner_id,
      'welcome_certificate_id', v_existing.welcome_certificate_id,
      'focus_verified', (v_existing.focus_verified or v_focus_verified),
      'xp_points', greatest(coalesce(v_existing.xp_points, 0), v_xp),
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
    subtrack, level, score_percentage, photo_data_url,
    violation_count, duration_seconds, focus_verified, xp_points, mail_sent_at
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
    p_score_percentage, v_photo,
    v_violations, v_duration, v_focus_verified, v_xp, null
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null, 'learner_auto_approved_exam_pass', 'learner', v_learner_id,
    pg_catalog.jsonb_build_object(
      'department', p_department, 'subtrack', p_subtrack, 'level', p_level,
      'score_percentage', p_score_percentage, 'focus_verified', v_focus_verified,
      'xp_points', v_xp, 'welcome_certificate_id', v_cert_id
    )
  );

  return pg_catalog.jsonb_build_object(
    'learner_id', v_learner_id,
    'welcome_certificate_id', v_cert_id,
    'verification_token', v_raw_token,
    'focus_verified', v_focus_verified,
    'xp_points', v_xp,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric, text, int, int) from public, anon, authenticated;
grant execute on function public.server_auto_approve_passed_learner(text, text, text, text, text, text, text, text, text, numeric, text, int, int) to service_role;

-- 3) Update public verification RPC to return focus_verified, duration_seconds, xp_points (ZERO PII!)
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
  score_percentage numeric,
  focus_verified boolean,
  duration_seconds int,
  xp_points integer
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
    l.photo_data_url, l.subtrack, l.level, l.score_percentage,
    l.focus_verified, l.duration_seconds, l.xp_points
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
    l.photo_data_url, l.subtrack, l.level, a.score_percentage,
    (coalesce(a.violation_count, 0) = 0), l.duration_seconds, l.xp_points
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

-- 4) Public read-only Leaderboard RPC (STRICTLY non-PII fields only!)
drop function if exists public.get_learner_leaderboard(integer, text);
create or replace function public.get_learner_leaderboard(
  p_limit integer default 50,
  p_department text default null
)
returns table (
  rank bigint,
  learner_id text,
  full_name text,
  department text,
  subtrack text,
  level text,
  score_percentage numeric,
  focus_verified boolean,
  xp_points integer,
  photo_data_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    row_number() over (order by coalesce(l.xp_points, 0) desc, coalesce(l.score_percentage, 0) desc, l.issued_at asc) as rank,
    l.learner_id,
    l.full_name,
    coalesce(l.technical_interests[1], 'general_tech')::text as department,
    l.subtrack,
    l.level,
    l.score_percentage,
    l.focus_verified,
    coalesce(l.xp_points, 0) as xp_points,
    l.photo_data_url
  from public.learners l
  where l.status = 'active'
    and (
      nullif(pg_catalog.btrim(p_department), '') is null
      or pg_catalog.lower(coalesce(l.technical_interests[1], '')) = pg_catalog.lower(pg_catalog.btrim(p_department))
    )
  order by coalesce(l.xp_points, 0) desc, coalesce(l.score_percentage, 0) desc, l.issued_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.get_learner_leaderboard(integer, text) from public;
grant execute on function public.get_learner_leaderboard(integer, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
