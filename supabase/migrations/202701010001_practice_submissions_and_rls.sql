-- SALTICOR Master Prompt 2: Practice Submissions & Strict RLS Ownership
-- Status: PREPARED FOR REVIEW ONLY (DO NOT apply to production without Founder approval).
-- Compatible with existing public.learners table (id uuid, learner_id text).

-- ============================================================
-- UP MIGRATION
-- ============================================================
create table if not exists public.practice_submissions (
  id uuid primary key default gen_random_uuid(),
  learner_id text not null references public.learners(learner_id) on delete cascade,
  challenge_id text not null,
  domain text not null,
  tool text not null,
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  status text not null check (status in ('passed', 'failed')),
  verification_mode text not null default 'practice_only' check (verification_mode in ('practice_only', 'server_verified')),
  duration_ms integer not null default 0 check (duration_ms >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_practice_submissions_learner_created
  on public.practice_submissions (learner_id, created_at desc);

create index if not exists idx_practice_submissions_challenge
  on public.practice_submissions (challenge_id, status);

-- Prevent duplicate server-verified XP awards for the same learner + challenge
create unique index if not exists uq_practice_verified_completion
  on public.practice_submissions (learner_id, challenge_id)
  where verification_mode = 'server_verified' and status = 'passed';

-- Strict Row Level Security:
-- Browser clients MUST NOT insert 'server_verified' records or modify other learners' progress.
alter table public.practice_submissions enable row level security;

revoke all on table public.practice_submissions from anon, authenticated;

-- Admin read/manage access (service_role bypasses RLS for trusted backend grading workers)
drop policy if exists "practice_submissions_admin_all" on public.practice_submissions;
create policy "practice_submissions_admin_all"
  on public.practice_submissions
  for all
  using (public.is_admin())
  with check (public.is_admin());

-- Optional future authenticated learner read-own-history policy (when learner auth links to auth.uid())
-- NOTE: No public INSERT policy is granted so untrusted clients cannot forge verified XP.
grant select, insert, update, delete on table public.practice_submissions to service_role;

-- ============================================================
-- DOWN / ROLLBACK (Run manually ONLY if reverting this migration)
-- ============================================================
-- drop policy if exists "practice_submissions_admin_all" on public.practice_submissions;
-- drop index if exists public.uq_practice_verified_completion;
-- drop index if exists public.idx_practice_submissions_challenge;
-- drop index if exists public.idx_practice_submissions_learner_created;
-- drop table if exists public.practice_submissions;
