-- SALTICOR — Phase 2: Department-wise Dynamic Question Bank, Focus-Mode Exams & 70%+ Verified Assessment Certificates
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables, Member ID/Certificate templates, and legacy admin_review_application.
-- All SECURITY DEFINER functions use SET search_path = '' with schema-qualified references.
-- Plain coalesce() / nullif() are used (never pg_catalog.coalesce / pg_catalog.nullif).

begin;

-- 1) Sequence for Assessment Certificate IDs (no lpad() truncation beyond 9,999)
create sequence if not exists public.assessment_cert_seq start 1;

-- 2) Department Exam Settings
create table if not exists public.learner_exams (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  department text not null unique,
  title text not null,
  question_count int not null default 10 check (question_count >= 1 and question_count <= 100),
  duration_minutes int not null default 15 check (duration_minutes >= 1 and duration_minutes <= 180),
  pass_percentage numeric not null default 70 check (pass_percentage > 0 and pass_percentage <= 100),
  max_violations int not null default 3 check (max_violations >= 1 and max_violations <= 10),
  is_published boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

drop trigger if exists learner_exams_touch_updated on public.learner_exams;
create trigger learner_exams_touch_updated
  before update on public.learner_exams
  for each row execute function public.touch_updated_at();

-- Seed default department exam configurations (unpublished until Founder adds questions & enables)
insert into public.learner_exams (department, title, question_count, duration_minutes, pass_percentage, max_violations, is_published)
values
  ('cybersecurity', 'Cybersecurity Fundamentals Assessment', 10, 15, 70, 3, false),
  ('ai_ml', 'AI & Machine Learning Foundations Assessment', 10, 15, 70, 3, false),
  ('software_dev', 'Software Development Core Assessment', 10, 15, 70, 3, false),
  ('data_analytics', 'Data Analytics Foundations Assessment', 10, 15, 70, 3, false),
  ('general_tech', 'General Technology & Innovation Assessment', 10, 15, 70, 3, false)
on conflict (department) do nothing;

-- 3) MCQ Question Bank (STRICT ADMIN-ONLY RLS — learners can NEVER query this table)
create table if not exists public.exam_questions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  department text not null references public.learner_exams(department) on update cascade on delete restrict,
  question_text text not null check (pg_catalog.length(pg_catalog.btrim(question_text)) >= 5),
  options jsonb not null check (pg_catalog.jsonb_typeof(options) = 'array' and pg_catalog.jsonb_array_length(options) = 4),
  correct_option_index int not null check (correct_option_index between 0 and 3),
  difficulty text not null default 'standard',
  is_enabled boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists exam_questions_dept_enabled_idx
  on public.exam_questions(department, is_enabled);

drop trigger if exists exam_questions_touch_updated on public.exam_questions;
create trigger exam_questions_touch_updated
  before update on public.exam_questions
  for each row execute function public.touch_updated_at();

-- 4) Exam Attempts
create table if not exists public.learner_exam_attempts (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  learner_id text not null references public.learners(learner_id) on delete restrict,
  exam_id uuid not null references public.learner_exams(id) on delete restrict,
  department text not null,
  -- Array of { question_id: uuid, option_order: [int, int, int, int] } (server-only!)
  assigned_questions jsonb not null,
  submitted_answers jsonb,
  score_percentage numeric,
  correct_count int,
  total_questions int not null,
  passed boolean not null default false,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'submitted', 'auto_submitted_violation', 'auto_submitted_timeout')),
  violation_count int not null default 0,
  started_at timestamptz not null default pg_catalog.now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  assessment_certificate_id text unique,
  -- SHA-256 hex digest of an ~244-bit CSPRNG opaque token (two UUIDv4 values; raw token NEVER stored)
  verification_token_hash text unique check (verification_token_hash is null or verification_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists learner_exam_attempts_learner_idx
  on public.learner_exam_attempts(learner_id, started_at desc);
create index if not exists learner_exam_attempts_status_idx
  on public.learner_exam_attempts(status);

drop trigger if exists learner_exam_attempts_touch_updated on public.learner_exam_attempts;
create trigger learner_exam_attempts_touch_updated
  before update on public.learner_exam_attempts
  for each row execute function public.touch_updated_at();

-- 5) Exam Violation Events
create table if not exists public.learner_exam_violations (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  attempt_id uuid not null references public.learner_exam_attempts(id) on delete cascade,
  violation_type text not null
    check (violation_type in ('fullscreen_exit', 'tab_switch', 'window_blur', 'copy_attempt', 'context_menu', 'shortcut_blocked')),
  details text,
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists learner_exam_violations_attempt_idx
  on public.learner_exam_violations(attempt_id, created_at desc);

-- 6) Strict Row Level Security & Least-Privilege Grants
alter table public.learner_exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.learner_exam_attempts enable row level security;
alter table public.learner_exam_violations enable row level security;

-- learner_exams: published metadata visible publicly; admin full CRUD
drop policy if exists learner_exams_public_read on public.learner_exams;
create policy learner_exams_public_read
  on public.learner_exams for select to anon, authenticated
  using (is_published = true or public.is_admin());

drop policy if exists learner_exams_admin_all on public.learner_exams;
create policy learner_exams_admin_all
  on public.learner_exams for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- exam_questions: STRICT ADMIN-ONLY (correct answers never exposed!)
drop policy if exists exam_questions_admin_all on public.exam_questions;
create policy exam_questions_admin_all
  on public.exam_questions for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- learner_exam_attempts: STRICT ADMIN-ONLY direct read (learners use RPCs only)
drop policy if exists learner_attempts_admin_select on public.learner_exam_attempts;
create policy learner_attempts_admin_select
  on public.learner_exam_attempts for select to authenticated
  using (public.is_admin());

-- learner_exam_violations: STRICT ADMIN-ONLY direct read
drop policy if exists learner_violations_admin_select on public.learner_exam_violations;
create policy learner_violations_admin_select
  on public.learner_exam_violations for select to authenticated
  using (public.is_admin());

revoke all on public.learner_exams from anon, authenticated;
grant select on public.learner_exams to anon, authenticated;
grant insert, update, delete on public.learner_exams to authenticated;

revoke all on public.exam_questions from anon, authenticated;
grant select, insert, update, delete on public.exam_questions to authenticated;

revoke all on public.learner_exam_attempts from anon, authenticated;
grant select on public.learner_exam_attempts to authenticated;

revoke all on public.learner_exam_violations from anon, authenticated;
grant select on public.learner_exam_violations to authenticated;

-- 7) RPC: start_learner_exam(p_learner_id, p_exam_id)
--    Randomizes question subset + option order server-side; NEVER returns correct_option_index!
create or replace function public.start_learner_exam(
  p_learner_id text,
  p_exam_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner public.learners%rowtype;
  v_exam public.learner_exams%rowtype;
  v_assigned jsonb := '[]'::jsonb;
  v_client_questions jsonb := '[]'::jsonb;
  v_q record;
  v_order int[];
  v_shuffled_opts jsonb;
  v_count int := 0;
  v_attempt_id uuid;
  v_expires_at timestamptz;
begin
  select * into v_learner
  from public.learners
  where learner_id = pg_catalog.upper(pg_catalog.btrim(p_learner_id))
    and status = 'active';

  if not found then
    raise exception 'Verified learner ID not found or credential revoked.';
  end if;

  select * into v_exam
  from public.learner_exams
  where id = p_exam_id
    and is_published = true;

  if not found then
    raise exception 'Exam is not published or does not exist.';
  end if;

  for v_q in
    select id, question_text, options
    from public.exam_questions
    where department = v_exam.department
      and is_enabled = true
    order by pg_catalog.random()
    limit v_exam.question_count
  loop
    select pg_catalog.array_agg(idx order by pg_catalog.random())
      into v_order
    from pg_catalog.generate_series(0, 3) as idx;

    select pg_catalog.jsonb_agg(v_q.options->(v_order[pos]) order by pos)
      into v_shuffled_opts
    from pg_catalog.generate_series(1, 4) as pos;

    v_assigned := v_assigned || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('question_id', v_q.id, 'option_order', pg_catalog.to_jsonb(v_order))
    );

    v_client_questions := v_client_questions || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', v_q.id,
        'question_text', v_q.question_text,
        'shuffled_options', v_shuffled_opts
      )
    );

    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'No enabled questions are available for this exam yet.';
  end if;

  v_expires_at := pg_catalog.now() + pg_catalog.make_interval(mins => v_exam.duration_minutes);

  insert into public.learner_exam_attempts (
    learner_id,
    exam_id,
    department,
    assigned_questions,
    total_questions,
    status,
    expires_at
  ) values (
    v_learner.learner_id,
    v_exam.id,
    v_exam.department,
    v_assigned,
    v_count,
    'in_progress',
    v_expires_at
  )
  returning id into v_attempt_id;

  return pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt_id,
    'learner_id', v_learner.learner_id,
    'learner_name', v_learner.full_name,
    'title', v_exam.title,
    'department', v_exam.department,
    'duration_minutes', v_exam.duration_minutes,
    'pass_percentage', v_exam.pass_percentage,
    'expires_at', v_expires_at,
    'max_violations', v_exam.max_violations,
    'questions', v_client_questions
  );
end;
$$;

revoke all on function public.start_learner_exam(text, uuid) from public;
grant execute on function public.start_learner_exam(text, uuid) to anon, authenticated;

-- 8) RPC: record_exam_violation(p_attempt_id, p_violation_type, p_details)
create or replace function public.record_exam_violation(
  p_attempt_id uuid,
  p_violation_type text,
  p_details text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.learner_exam_attempts%rowtype;
  v_max int;
  v_new_count int;
begin
  if p_violation_type is null or p_violation_type not in (
    'fullscreen_exit', 'tab_switch', 'window_blur', 'copy_attempt', 'context_menu', 'shortcut_blocked'
  ) then
    raise exception 'Invalid violation type.';
  end if;

  select * into v_attempt
  from public.learner_exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  if v_attempt.status <> 'in_progress' then
    return pg_catalog.jsonb_build_object(
      'violation_count', v_attempt.violation_count,
      'max_reached', false,
      'status', v_attempt.status
    );
  end if;

  select max_violations into v_max
  from public.learner_exams
  where id = v_attempt.exam_id;

  v_max := coalesce(v_max, 3);

  insert into public.learner_exam_violations (attempt_id, violation_type, details)
  values (v_attempt.id, p_violation_type, nullif(pg_catalog.btrim(p_details), ''));

  v_new_count := v_attempt.violation_count + 1;

  update public.learner_exam_attempts
  set violation_count = v_new_count,
      updated_at = pg_catalog.now()
  where id = v_attempt.id;

  return pg_catalog.jsonb_build_object(
    'violation_count', v_new_count,
    'max_violations', v_max,
    'max_reached', (v_new_count >= v_max)
  );
end;
$$;

revoke all on function public.record_exam_violation(uuid, text, text) from public;
grant execute on function public.record_exam_violation(uuid, text, text) to anon, authenticated;

-- 9) RPC: submit_learner_exam(p_attempt_id, p_answers, p_reason)
--    Scores 100% server-side using stored option_order + exam_questions.correct_option_index.
--    Issues SLC-CERT-ASSESS-XXXX + ~244-bit CSPRNG token hash ONLY when score >= pass_percentage (70%+).
create or replace function public.submit_learner_exam(
  p_attempt_id uuid,
  p_answers jsonb default '{}'::jsonb,
  p_reason text default 'submitted'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.learner_exam_attempts%rowtype;
  v_exam public.learner_exams%rowtype;
  v_learner public.learners%rowtype;
  v_item jsonb;
  v_qid uuid;
  v_order jsonb;
  v_selected_shuffled int;
  v_selected_orig int;
  v_correct_orig int;
  v_correct int := 0;
  v_total int := 0;
  v_score numeric := 0;
  v_passed boolean := false;
  v_final_status text;
  v_seq bigint;
  v_suffix text;
  v_cert_id text := null;
  v_raw_token text := null;
  v_token_hash text := null;
  v_submitted_at timestamptz := pg_catalog.now();
begin
  if p_reason is null or p_reason not in ('submitted', 'auto_submitted_violation', 'auto_submitted_timeout') then
    v_final_status := 'submitted';
  else
    v_final_status := p_reason;
  end if;

  select * into v_attempt
  from public.learner_exam_attempts
  where id = p_attempt_id
  for update;

  if not found then
    raise exception 'Exam attempt not found.';
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'This exam attempt has already been submitted.';
  end if;

  select * into v_exam from public.learner_exams where id = v_attempt.exam_id;
  select * into v_learner from public.learners where learner_id = v_attempt.learner_id;

  -- Enforce server-side timeout if submitted past grace window
  if pg_catalog.now() > (v_attempt.expires_at + pg_catalog.make_interval(secs => 30)) then
    v_final_status := 'auto_submitted_timeout';
  end if;

  for v_item in select pg_catalog.jsonb_array_elements(v_attempt.assigned_questions)
  loop
    v_total := v_total + 1;
    v_qid := (v_item->>'question_id')::uuid;
    v_order := v_item->'option_order';

    if p_answers ? (v_qid::text) then
      v_selected_shuffled := nullif(p_answers->>(v_qid::text), '')::int;
      if v_selected_shuffled between 0 and 3 then
        v_selected_orig := (v_order->>v_selected_shuffled)::int;
        select correct_option_index into v_correct_orig
        from public.exam_questions
        where id = v_qid;

        if v_selected_orig is not null and v_selected_orig = v_correct_orig then
          v_correct := v_correct + 1;
        end if;
      end if;
    end if;
  end loop;

  if v_total > 0 then
    v_score := pg_catalog.round((v_correct::numeric / v_total::numeric) * 100, 2);
  end if;

  v_passed := (v_score >= coalesce(v_exam.pass_percentage, 70));

  if v_passed then
    v_seq := pg_catalog.nextval('public.assessment_cert_seq');
    -- Avoid lpad() truncation beyond 9,999
    v_suffix := case
      when v_seq < 10000 then pg_catalog.lpad(v_seq::text, 4, '0')
      else v_seq::text
    end;
    v_cert_id := 'SLC-CERT-ASSESS-' || v_suffix;

    -- ~244-bit CSPRNG opaque token (two UUIDv4 values; store SHA-256 hash only)
    v_raw_token :=
      pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '') ||
      pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
    v_token_hash := pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')),
      'hex'
    );
  end if;

  update public.learner_exam_attempts
  set submitted_answers = coalesce(p_answers, '{}'::jsonb),
      correct_count = v_correct,
      total_questions = v_total,
      score_percentage = v_score,
      passed = v_passed,
      status = v_final_status,
      submitted_at = v_submitted_at,
      assessment_certificate_id = v_cert_id,
      verification_token_hash = v_token_hash,
      updated_at = pg_catalog.now()
  where id = v_attempt.id;

  -- Record audit event using actual audit_logs columns: entity_type, entity_id
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    null,
    case when v_passed then 'learner_exam_passed' else 'learner_exam_completed' end,
    'learner_exam_attempt',
    v_attempt.id::text,
    pg_catalog.jsonb_build_object(
      'learner_id', v_attempt.learner_id,
      'department', v_attempt.department,
      'score_percentage', v_score,
      'passed', v_passed,
      'status', v_final_status,
      'assessment_certificate_id', v_cert_id
    )
  );

  return pg_catalog.jsonb_build_object(
    'attempt_id', v_attempt.id,
    'learner_id', v_attempt.learner_id,
    'learner_name', v_learner.full_name,
    'college', v_learner.college,
    'course', v_learner.course,
    'current_year', v_learner.current_year,
    'exam_name', v_exam.title,
    'department', v_exam.department,
    'score_percentage', v_score,
    'correct_count', v_correct,
    'total_questions', v_total,
    'pass_percentage', v_exam.pass_percentage,
    'passed', v_passed,
    'status', v_final_status,
    'submitted_at', v_submitted_at,
    'assessment_certificate_id', v_cert_id,
    'verification_token', v_raw_token
  );
end;
$$;

revoke all on function public.submit_learner_exam(uuid, jsonb, text) from public;
grant execute on function public.submit_learner_exam(uuid, jsonb, text) to anon, authenticated;

-- 10) Extend verify_learner_credential(p_token) to verify BOTH Welcome Credentials & Assessment Certificates
--     Strictly opaque 64-hex token lookup; returns ONLY minimal non-private public fields.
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
  exam_date timestamptz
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
    'Organizer-issued SALTICOR learner credential (not government or university accredited)'::text,
    null::text,
    null::timestamptz
  from public.learners l
  where p_token ~ '^[0-9a-f]{64}$'
    and l.verification_token_hash = pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8')),
      'hex'
    )
  union all
  select
    l.learner_id,
    l.full_name,
    l.status,
    l.college,
    l.course,
    a.assessment_certificate_id,
    a.submitted_at,
    l.revoked_at,
    'Organizer-issued SALTICOR assessment certificate (not government or university accredited)'::text,
    e.title,
    a.submitted_at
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
