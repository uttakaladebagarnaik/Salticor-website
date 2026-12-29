-- SALTICOR — Phase 2.1: Multi-Type Basic Question Bank (MCQ + Theory + Terminal)
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables, templates, and legacy admin_review_application.
-- All SECURITY DEFINER functions use SET search_path = '' with schema-qualified references.
-- Plain coalesce() / nullif() are used (never pg_catalog.coalesce / pg_catalog.nullif).

begin;

-- 1) Extend public.exam_questions for mcq, theory, and terminal question types
alter table public.exam_questions
  add column if not exists question_type text not null default 'mcq',
  add column if not exists expected_keywords jsonb not null default '[]'::jsonb,
  add column if not exists min_keywords_match int not null default 1,
  add column if not exists terminal_prompt text,
  add column if not exists sandbox_kind text not null default 'linux',
  add column if not exists expected_command_pattern text;

-- Relax MCQ-only NOT NULL constraints so theory & terminal rows are valid
alter table public.exam_questions alter column options drop not null;
alter table public.exam_questions alter column correct_option_index drop not null;

-- Drop old check constraints safely if they exist, then add type-aware checks
do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.exam_questions'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) ilike '%correct_option_index%'
        or pg_get_constraintdef(oid) ilike '%jsonb_array_length(options)%'
      )
  loop
    execute pg_catalog.format('alter table public.exam_questions drop constraint %I', r.conname);
  end loop;
end;
$$;

alter table public.exam_questions
  drop constraint if exists exam_questions_type_chk,
  add constraint exam_questions_type_chk
    check (question_type in ('mcq', 'theory', 'terminal'));

alter table public.exam_questions
  drop constraint if exists exam_questions_sandbox_chk,
  add constraint exam_questions_sandbox_chk
    check (sandbox_kind in ('linux', 'sql', 'python', 'js'));

alter table public.exam_questions
  drop constraint if exists exam_questions_mcq_valid_chk,
  add constraint exam_questions_mcq_valid_chk
    check (
      question_type <> 'mcq'
      or (
        options is not null
        and pg_catalog.jsonb_typeof(options) = 'array'
        and pg_catalog.jsonb_array_length(options) = 4
        and correct_option_index between 0 and 3
      )
    );

-- 2) Curated beginner-friendly seed pack across all 5 departments (20 questions: 10 MCQ, 5 Theory, 5 Terminal)
--    Idempotent: inserts only if an identical (department, question_text) does not already exist.
insert into public.exam_questions (
  department, question_type, difficulty, question_text, options, correct_option_index,
  expected_keywords, min_keywords_match, terminal_prompt, sandbox_kind, expected_command_pattern, is_enabled
)
select v.department, v.question_type, v.difficulty, v.question_text, v.options, v.correct_option_index,
       v.expected_keywords, v.min_keywords_match, v.terminal_prompt, v.sandbox_kind, v.expected_command_pattern, true
from (
  values
    -- CYBERSECURITY (4)
    ('cybersecurity', 'mcq', 'basic', 'What does HTTPS provide over plain HTTP?',
      '["Encrypted communication", "Faster DNS only", "Free web hosting", "Automatic antivirus"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'linux', null),
    ('cybersecurity', 'mcq', 'basic', 'Which practice helps protect an account even if a password is leaked?',
      '["Multi-factor authentication (MFA)", "Reusing passwords", "Writing passwords in public notes", "Disabling lock screens"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'linux', null),
    ('cybersecurity', 'theory', 'basic', 'In one or two sentences, explain what phishing is and how a learner should respond to a suspicious email.',
      null::jsonb, null::int,
      '["fake","link","verify","password","report","suspicious","credentials","ignore"]'::jsonb, 2, null, 'linux', null),
    ('cybersecurity', 'terminal', 'basic', 'Check the current logged-in user inside the simulated Linux terminal.',
      null::jsonb, null::int,
      '["whoami"]'::jsonb, 1, 'salticor@exam:~$', 'linux', 'whoami'),

    -- AI & ML (4)
    ('ai_ml', 'mcq', 'basic', 'Which type of machine learning uses labeled training data?',
      '["Supervised learning", "Unsupervised clustering only", "Random guessing", "Static HTML"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'python', null),
    ('ai_ml', 'mcq', 'basic', 'What is a "prompt" when working with a generative AI model?',
      '["The instruction or input given to the model", "A database index", "A CSS stylesheet", "A network cable"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'python', null),
    ('ai_ml', 'theory', 'basic', 'Briefly explain the difference between training data and test data in machine learning.',
      null::jsonb, null::int,
      '["learn","train","unseen","evaluate","accuracy","test","measure","model"]'::jsonb, 2, null, 'python', null),
    ('ai_ml', 'terminal', 'basic', 'Write a basic Python statement to print "Hello AI" to stdout.',
      null::jsonb, null::int,
      '["print","hello"]'::jsonb, 2, '>>>', 'python', 'print'),

    -- SOFTWARE DEV (4)
    ('software_dev', 'mcq', 'basic', 'Which Git command downloads the latest commits from a remote repository without merging?',
      '["git fetch", "git delete", "git build", "git run"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'linux', null),
    ('software_dev', 'mcq', 'basic', 'Which HTTP status code indicates a resource was not found?',
      '["404", "200", "201", "301"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'linux', null),
    ('software_dev', 'theory', 'basic', 'Why is version control (like Git) important when building software in a team?',
      null::jsonb, null::int,
      '["history","track","collaborat","branch","revert","changes","team","backup"]'::jsonb, 2, null, 'linux', null),
    ('software_dev', 'terminal', 'basic', 'List all files in the current directory using the Linux terminal.',
      null::jsonb, null::int,
      '["ls"]'::jsonb, 1, 'salticor@exam:~$', 'linux', 'ls'),

    -- DATA ANALYTICS (4)
    ('data_analytics', 'mcq', 'basic', 'Which SQL clause filters rows returned by a SELECT query?',
      '["WHERE", "ORDER BY", "CREATE", "DROP"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'sql', null),
    ('data_analytics', 'mcq', 'basic', 'Which chart type is best suited for showing trends over time?',
      '["Line chart", "Pie chart with 20 slices", "Text paragraph", "Barcode"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'sql', null),
    ('data_analytics', 'theory', 'basic', 'What is data cleaning and why do analysts perform it before creating charts or reports?',
      null::jsonb, null::int,
      '["missing","duplicate","error","accurate","reliable","format","invalid","quality"]'::jsonb, 2, null, 'sql', null),
    ('data_analytics', 'terminal', 'basic', 'Write a basic SQL query to select all columns from the learners table.',
      null::jsonb, null::int,
      '["select","from","learners"]'::jsonb, 3, 'sql>', 'sql', 'select'),

    -- GENERAL TECH (4)
    ('general_tech', 'mcq', 'basic', 'What does CPU stand for?',
      '["Central Processing Unit", "Cloud Protocol Utility", "Compact Power Unit", "Code Parsing Upload"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'linux', null),
    ('general_tech', 'mcq', 'basic', 'Which of the following is an example of an open-source operating system?',
      '["Linux", "Proprietary BIOS", "Closed firmware", "USB stick"]'::jsonb, 0,
      '[]'::jsonb, 1, null, 'linux', null),
    ('general_tech', 'theory', 'basic', 'Explain in your own words what an API does when two software applications communicate.',
      null::jsonb, null::int,
      '["request","response","interface","communicate","data","connect","server","endpoint"]'::jsonb, 2, null, 'js', null),
    ('general_tech', 'terminal', 'basic', 'Print the full path of the current working directory in the simulated Linux terminal.',
      null::jsonb, null::int,
      '["pwd"]'::jsonb, 1, 'salticor@exam:~$', 'linux', 'pwd')
) as v(
  department, question_type, difficulty, question_text, options, correct_option_index,
  expected_keywords, min_keywords_match, terminal_prompt, sandbox_kind, expected_command_pattern
)
where not exists (
  select 1 from public.exam_questions eq
  where eq.department = v.department
    and eq.question_text = v.question_text
);

-- 3) Upgrade start_learner_exam() to return mcq/theory/terminal WITHOUT leaking answers or secrets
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
    select id, question_type, question_text, options, terminal_prompt, sandbox_kind
    from public.exam_questions
    where department = v_exam.department
      and is_enabled = true
    order by pg_catalog.random()
    limit v_exam.question_count
  loop
    if v_q.question_type = 'mcq' then
      select pg_catalog.array_agg(idx order by pg_catalog.random())
        into v_order
      from pg_catalog.generate_series(0, 3) as idx;

      select pg_catalog.jsonb_agg(v_q.options->(v_order[pos]) order by pos)
        into v_shuffled_opts
      from pg_catalog.generate_series(1, 4) as pos;

      v_assigned := v_assigned || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'question_id', v_q.id,
          'question_type', 'mcq',
          'option_order', pg_catalog.to_jsonb(v_order)
        )
      );

      v_client_questions := v_client_questions || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'id', v_q.id,
          'question_type', 'mcq',
          'question_text', v_q.question_text,
          'shuffled_options', v_shuffled_opts
        )
      );
    else
      v_assigned := v_assigned || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'question_id', v_q.id,
          'question_type', v_q.question_type
        )
      );

      v_client_questions := v_client_questions || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'id', v_q.id,
          'question_type', v_q.question_type,
          'question_text', v_q.question_text,
          'terminal_prompt', coalesce(v_q.terminal_prompt, 'salticor@exam:~$'),
          'sandbox_kind', coalesce(v_q.sandbox_kind, 'linux')
        )
      );
    end if;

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

-- 4) Upgrade submit_learner_exam() for server-side grading of mcq, theory, and terminal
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
  v_qtype text;
  v_order jsonb;
  v_selected_shuffled int;
  v_selected_orig int;
  v_correct_orig int;
  v_ans_text text;
  v_keywords jsonb;
  v_min_match int;
  v_pattern text;
  v_kw text;
  v_hits int;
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

  if pg_catalog.now() > (v_attempt.expires_at + pg_catalog.make_interval(secs => 30)) then
    v_final_status := 'auto_submitted_timeout';
  end if;

  for v_item in select pg_catalog.jsonb_array_elements(v_attempt.assigned_questions)
  loop
    v_total := v_total + 1;
    v_qid := (v_item->>'question_id')::uuid;
    v_qtype := coalesce(v_item->>'question_type', 'mcq');

    if not (p_answers ? (v_qid::text)) then
      continue;
    end if;

    if v_qtype = 'mcq' then
      v_order := v_item->'option_order';
      if nullif(pg_catalog.btrim(p_answers->>(v_qid::text)), '') ~ '^[0-3]$' then
        v_selected_shuffled := (p_answers->>(v_qid::text))::int;
        v_selected_orig := (v_order->>v_selected_shuffled)::int;
        select correct_option_index into v_correct_orig
        from public.exam_questions
        where id = v_qid;

        if v_selected_orig is not null and v_selected_orig = v_correct_orig then
          v_correct := v_correct + 1;
        end if;
      end if;
    elsif v_qtype = 'theory' then
      v_ans_text := pg_catalog.lower(coalesce(p_answers->>(v_qid::text), ''));
      select expected_keywords, greatest(1, coalesce(min_keywords_match, 1))
        into v_keywords, v_min_match
      from public.exam_questions
      where id = v_qid;

      v_hits := 0;
      if pg_catalog.length(pg_catalog.btrim(v_ans_text)) >= 10
         and v_keywords is not null
         and pg_catalog.jsonb_typeof(v_keywords) = 'array' then
        for v_kw in select pg_catalog.jsonb_array_elements_text(v_keywords)
        loop
          if position(pg_catalog.lower(v_kw) in v_ans_text) > 0 then
            v_hits := v_hits + 1;
          end if;
        end loop;
        if v_hits >= v_min_match then
          v_correct := v_correct + 1;
        end if;
      end if;
    elsif v_qtype = 'terminal' then
      v_ans_text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_answers->>(v_qid::text), '')));
      select expected_keywords, greatest(1, coalesce(min_keywords_match, 1)), pg_catalog.lower(coalesce(expected_command_pattern, ''))
        into v_keywords, v_min_match, v_pattern
      from public.exam_questions
      where id = v_qid;

      if v_ans_text <> '' then
        if v_pattern <> '' and position(v_pattern in v_ans_text) > 0 then
          v_hits := 0;
          if v_keywords is not null and pg_catalog.jsonb_typeof(v_keywords) = 'array' and pg_catalog.jsonb_array_length(v_keywords) > 0 then
            for v_kw in select pg_catalog.jsonb_array_elements_text(v_keywords)
            loop
              if position(pg_catalog.lower(v_kw) in v_ans_text) > 0 then
                v_hits := v_hits + 1;
              end if;
            end loop;
            if v_hits >= v_min_match then
              v_correct := v_correct + 1;
            end if;
          else
            v_correct := v_correct + 1;
          end if;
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
    v_suffix := case
      when v_seq < 10000 then pg_catalog.lpad(v_seq::text, 4, '0')
      else v_seq::text
    end;
    v_cert_id := 'SLC-CERT-ASSESS-' || v_suffix;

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

notify pgrst, 'reload schema';

commit;
