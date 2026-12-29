-- SALTICOR — Phase 3: Exam Difficulty Levels (Beginner / Intermediate / Professional) & Passed Applicant Leads
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables, templates, and legacy admin_review_application.
-- Keeps Learners strictly separate from Core Team Members (max 5).

begin;

-- 1) Add level column to exam_questions and learner_exam_attempts
alter table public.exam_questions
  add column if not exists level text not null default 'beginner';

alter table public.exam_questions
  drop constraint if exists exam_questions_level_chk,
  add constraint exam_questions_level_chk
    check (level in ('beginner', 'intermediate', 'professional'));

alter table public.learner_exam_attempts
  add column if not exists level text not null default 'beginner';

alter table public.learner_exam_attempts
  drop constraint if exists learner_exam_attempts_level_chk,
  add constraint learner_exam_attempts_level_chk
    check (level in ('beginner', 'intermediate', 'professional'));

-- 2) Passed Applicant Exam Leads (automatically shown inside /admin -> Learners dashboard)
--    Strictly Admin-only RLS (private applicant email/phone never publicly readable).
create table if not exists public.learner_exam_leads (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  application_id uuid references public.membership_applications(id) on delete set null,
  full_name text not null,
  email text not null,
  college text not null default '',
  course text not null default '',
  current_year text not null default '',
  domain text not null check (domain in ('cybersecurity', 'ai_ml', 'software_dev', 'data_analytics', 'general_tech')),
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'professional')),
  score_percentage numeric not null check (score_percentage >= 0 and score_percentage <= 100),
  passed boolean not null default false,
  exam_date timestamptz not null default pg_catalog.now(),
  review_status text not null default 'pending_review' check (review_status in ('pending_review', 'approved', 'rejected')),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists learner_exam_leads_status_idx
  on public.learner_exam_leads(review_status, passed, exam_date desc);

drop trigger if exists learner_exam_leads_touch_updated on public.learner_exam_leads;
create trigger learner_exam_leads_touch_updated
  before update on public.learner_exam_leads
  for each row execute function public.touch_updated_at();

alter table public.learner_exam_leads enable row level security;

drop policy if exists learner_exam_leads_admin_select on public.learner_exam_leads;
create policy learner_exam_leads_admin_select
  on public.learner_exam_leads for select to authenticated
  using (public.is_admin());

drop policy if exists learner_exam_leads_admin_update on public.learner_exam_leads;
create policy learner_exam_leads_admin_update
  on public.learner_exam_leads for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.learner_exam_leads from anon, authenticated;
grant select, update on public.learner_exam_leads to authenticated;

notify pgrst, 'reload schema';

commit;
