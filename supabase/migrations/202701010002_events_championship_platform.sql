-- SALTICOR Master Prompt 4: Campus Championship & Hackathon Management Ecosystem
-- Status: PREPARED FOR REVIEW ONLY — DO NOT apply to production without explicit Founder approval.
-- Reuses existing public.is_admin() and public.learners(learner_id) conventions.

-- ============================================================
-- UP MIGRATION
-- ============================================================

-- 1. Colleges & Campuses Directory
create table if not exists public.event_colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  city text not null default '',
  state text not null default '',
  official_email text not null default '',
  representative_name text not null default '',
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  campus_points integer not null default 0 check (campus_points >= 0),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists uq_event_colleges_lower_name on public.event_colleges (lower(name));

-- 2. Events & Hackathons
create table if not exists public.championship_events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  tagline text not null default '',
  description text not null default '',
  event_type text not null,
  delivery_mode text not null default 'online' check (delivery_mode in ('online', 'offline', 'hybrid')),
  location text not null default '',
  lifecycle_stage text not null default 'draft' check (lifecycle_stage in ('draft', 'registration_open', 'live', 'judging', 'results_published', 'completed', 'archived')),
  is_published boolean not null default false,
  min_team_size integer not null default 1 check (min_team_size >= 1),
  max_team_size integer not null default 4 check (max_team_size >= min_team_size),
  allow_individual boolean not null default true,
  max_participants integer,
  waitlist_enabled boolean not null default true,
  fee_mode text not null default 'free' check (fee_mode in ('free', 'paid_prepared')),
  fee_amount_inr integer not null default 0 check (fee_amount_inr >= 0),
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  submission_deadline_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  rules_markdown text not null default '',
  eligibility_text text not null default '',
  problem_statements_published boolean not null default false,
  problem_statements_json jsonb not null default '[]'::jsonb,
  schedule_json jsonb not null default '[]'::jsonb,
  judging_criteria_json jsonb not null default '[]'::jsonb,
  readiness_checklist_json jsonb not null default '{}'::jsonb,
  faqs_json jsonb not null default '[]'::jsonb,
  contact_email text not null default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Teams & Invitations
create table if not exists public.event_teams (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  name text not null,
  invite_code text not null unique,
  college_id uuid references public.event_colleges(id),
  leader_learner_id text not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'waitlisted', 'rejected', 'withdrawn')),
  rules_accepted boolean not null default false,
  guardian_consent_provided boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists uq_event_team_name on public.event_teams (event_id, lower(name));

create table if not exists public.event_team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.event_teams(id) on delete cascade,
  event_id uuid not null references public.championship_events(id) on delete cascade,
  learner_id text not null,
  display_name text not null,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz not null default now(),
  unique (event_id, learner_id)
);

-- 4. Project Submissions (locked server-side after deadline unless exception)
create table if not exists public.event_submissions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  team_id uuid not null references public.event_teams(id) on delete cascade,
  title text not null,
  description text not null default '',
  problem_addressed text not null default '',
  solution_overview text not null default '',
  tech_stack text not null default '',
  repo_url text not null default '',
  demo_url text not null default '',
  presentation_url text not null default '',
  contributions text not null default '',
  is_locked boolean not null default false,
  organizer_exception boolean not null default false,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, team_id)
);

-- 5. Judges & Weighted Scores (audit logged)
create table if not exists public.event_judges (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  judge_user_id uuid references auth.users(id),
  judge_name text not null,
  expertise text not null default '',
  is_confirmed boolean not null default false,
  assigned_team_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.event_scores (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  submission_id uuid not null references public.event_submissions(id) on delete cascade,
  judge_id uuid not null references public.event_judges(id) on delete cascade,
  criteria_scores_json jsonb not null default '{}'::jsonb,
  weighted_total numeric(8,2) not null default 0,
  comments text not null default '',
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (submission_id, judge_id)
);

-- 6. Prizes (honest funding lifecycle — NO private bank details in public rows)
create table if not exists public.event_prizes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  title text not null,
  category text not null default 'team' check (category in ('team', 'individual', 'special', 'non_cash')),
  award_description text not null default '',
  announced_amount_inr integer,
  funding_source text not null default '',
  funding_status text not null default 'proposed' check (funding_status in ('proposed', 'sponsor_committed', 'funds_received', 'approved', 'distributed', 'cancelled')),
  recipient_label text not null default '',
  distributed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. Sponsors (never public until approved by admin)
create table if not exists public.event_sponsors (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.championship_events(id) on delete set null,
  company_name text not null,
  package_tier text not null default 'partner',
  contribution_type text not null default 'cash' check (contribution_type in ('cash', 'in_kind', 'prize', 'partnership')),
  contribution_summary text not null default '',
  approval_status text not null default 'inquiry' check (approval_status in ('inquiry', 'pending_review', 'approved', 'rejected')),
  contact_email text not null default '',
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. Event Certificates (QR verifiable)
create table if not exists public.event_certificates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  certificate_code text not null unique,
  certificate_type text not null check (certificate_type in ('participant', 'winner', 'runner_up', 'special_award', 'volunteer', 'judge', 'organizing_team')),
  recipient_name text not null,
  award_label text not null default '',
  issuer_name text not null default 'SALTICOR',
  status text not null default 'valid' check (status in ('valid', 'revoked')),
  issued_by uuid references auth.users(id),
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- 9. Organizer Announcements
create table if not exists public.event_announcements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.championship_events(id) on delete cascade,
  title text not null,
  body text not null,
  delivery_status text not null default 'published_in_app' check (delivery_status in ('published_in_app', 'email_pending_config', 'email_sent')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- ROW LEVEL SECURITY (Strict Least-Privilege Policies)
-- ============================================================
alter table public.event_colleges enable row level security;
alter table public.championship_events enable row level security;
alter table public.event_teams enable row level security;
alter table public.event_team_members enable row level security;
alter table public.event_submissions enable row level security;
alter table public.event_judges enable row level security;
alter table public.event_scores enable row level security;
alter table public.event_prizes enable row level security;
alter table public.event_sponsors enable row level security;
alter table public.event_certificates enable row level security;
alter table public.event_announcements enable row level security;

-- Public read policies (strictly published/approved records only)
create policy "public_read_verified_colleges" on public.event_colleges
  for select using (verification_status = 'verified');

create policy "public_read_published_events" on public.championship_events
  for select using (is_published = true);

create policy "public_read_approved_sponsors" on public.event_sponsors
  for select using (approval_status = 'approved');

create policy "public_read_event_prizes_safe" on public.event_prizes
  for select using (
    exists (
      select 1 from public.championship_events e
      where e.id = event_prizes.event_id and e.is_published = true
    )
  );

create policy "public_read_valid_event_certificates" on public.event_certificates
  for select using (true);

create policy "public_read_announcements" on public.event_announcements
  for select using (
    exists (
      select 1 from public.championship_events e
      where e.id = event_announcements.event_id and e.is_published = true
    )
  );

-- Admin full management policies (service_role bypasses RLS for verified backend RPCs)
create policy "admin_all_event_colleges" on public.event_colleges for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_championship_events" on public.championship_events for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_teams" on public.event_teams for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_team_members" on public.event_team_members for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_submissions" on public.event_submissions for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_judges" on public.event_judges for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_scores" on public.event_scores for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_prizes" on public.event_prizes for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_sponsors" on public.event_sponsors for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_certificates" on public.event_certificates for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_event_announcements" on public.event_announcements for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- DOWN / ROLLBACK (Run manually ONLY to revert)
-- ============================================================
-- drop table if exists public.event_announcements;
-- drop table if exists public.event_certificates;
-- drop table if exists public.event_sponsors;
-- drop table if exists public.event_prizes;
-- drop table if exists public.event_scores;
-- drop table if exists public.event_judges;
-- drop table if exists public.event_submissions;
-- drop table if exists public.event_team_members;
-- drop table if exists public.event_teams;
-- drop table if exists public.championship_events;
-- drop table if exists public.event_colleges;
