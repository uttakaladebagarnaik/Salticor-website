-- ============================================================================
-- SALTICOR MASTER PROMPT 6 — INNOVATION LAB, COMMUNITY & CAMPUS AMBASSADORS
-- Reversible migration (NOT executed remotely automatically).
-- Reuses existing auth.users, public.profiles, public.colleges (from Events),
-- and public.is_admin() where present.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. COMMUNITY POSTS
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_label text not null,
  post_type text not null check (post_type in ('text', 'image', 'link', 'project_showcase', 'question', 'resource', 'event_announcement')),
  visibility text not null default 'public' check (visibility in ('public', 'members_only')),
  group_slug text,
  title text not null,
  body text not null,
  external_url text,
  moderation_status text not null default 'visible' check (moderation_status in ('visible', 'hidden', 'flagged', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. COMMUNITY COMMENTS & REPLIES
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  parent_comment_id uuid references public.community_comments(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_label text not null,
  body text not null,
  moderation_status text not null default 'visible' check (moderation_status in ('visible', 'hidden', 'removed')),
  created_at timestamptz not null default now()
);

-- 3. COMMUNITY REACTIONS & BOOKMARKS
create table if not exists public.community_reactions (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction_type text not null default 'like' check (reaction_type in ('like', 'helpful', 'insightful', 'bookmark')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, reaction_type)
);

-- 4. DEVELOPER GROUPS & MEMBERSHIPS
create table if not exists public.community_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  description text not null default '',
  visibility text not null default 'public' check (visibility in ('public', 'private', 'invite_only')),
  created_by uuid references auth.users(id) on delete set null,
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.community_group_members (
  group_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator', 'lead')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'removed')),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 5. PROJECT COLLABORATION NETWORK
create table if not exists public.community_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  summary text not null,
  required_skills text[] not null default '{}',
  repo_url text,
  demo_url text,
  status text not null default 'idea' check (status in ('idea', 'looking_for_team', 'team_formation', 'development', 'testing', 'pilot', 'completed', 'archived')),
  visibility text not null default 'public' check (visibility in ('public', 'members_only', 'private')),
  promoted_labs_project_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_project_applications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.community_projects(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  role_requested text not null check (role_requested in ('developer', 'designer', 'researcher', 'tester', 'contributor')),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  unique (project_id, applicant_id)
);

-- 6. CAMPUS AMBASSADOR APPLICATIONS (Reuses public.colleges where available)
create table if not exists public.campus_ambassador_applications (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  applicant_name text not null,
  verified_identity_code text,
  college_name text not null,
  course_and_year text not null,
  contact_email text not null,
  technical_interests text not null default '',
  motivation text not null,
  previous_involvement text not null default '',
  consent_given boolean not null default false check (consent_given = true),
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'shortlisted', 'interview', 'approved', 'rejected', 'withdrawn')),
  referral_code text unique,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. INNOVATION LAB — PROBLEMS, IDEAS & CONTRIBUTOR IP RECORDS
create table if not exists public.innovation_problems (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  reference_code text not null unique,
  submitted_by uuid references auth.users(id) on delete set null,
  title text not null,
  description text not null,
  affected_users text not null default '',
  domain text not null,
  location_region text not null default '',
  existing_challenges text not null default '',
  expected_impact text not null default '',
  visibility text not null default 'public' check (visibility in ('public', 'private', 'restricted')),
  consent_given boolean not null default false check (consent_given = true),
  stage text not null default 'problem_submitted' check (stage in (
    'problem_submitted', 'initial_review', 'accepted_for_exploration', 'idea_development',
    'team_formation', 'prototype', 'internal_review', 'pilot_testing',
    'product_development', 'launched', 'archived_or_rejected'
  )),
  created_at timestamptz not null default now()
);

create table if not exists public.innovation_contributor_agreements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.community_projects(id) on delete cascade,
  contributor_name text not null,
  contribution_summary text not null,
  ownership_note text not null,
  license_note text not null,
  status text not null default 'draft_unsigned' check (status in ('draft_unsigned', 'pending_review', 'signed_confirmed', 'archived')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 8. MODERATION REPORTS & SHARED NOTIFICATIONS
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  target_type text not null check (target_type in ('post', 'comment', 'member')),
  target_id text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  moderator_note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.community_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  message text not null,
  is_read boolean not null default false,
  email_status text not null default 'in_app_only' check (email_status in ('in_app_only', 'pending_config', 'sent')),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_comm_posts_created on public.community_posts (created_at desc);
create index if not exists idx_comm_comments_post on public.community_comments (post_id);
create index if not exists idx_amb_apps_status on public.campus_ambassador_applications (status);
create index if not exists idx_innov_problems_stage on public.innovation_problems (stage);
create index if not exists idx_comm_notif_user on public.community_notifications (user_id, is_read);

-- Enable RLS
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_reactions enable row level security;
alter table public.community_groups enable row level security;
alter table public.community_group_members enable row level security;
alter table public.community_projects enable row level security;
alter table public.community_project_applications enable row level security;
alter table public.campus_ambassador_applications enable row level security;
alter table public.innovation_problems enable row level security;
alter table public.innovation_contributor_agreements enable row level security;
alter table public.community_reports enable row level security;
alter table public.community_notifications enable row level security;

-- Public read policies (strictly non-private records)
drop policy if exists "public_read_visible_posts" on public.community_posts;
create policy "public_read_visible_posts" on public.community_posts
  for select using (
    moderation_status = 'visible' and (visibility = 'public' or auth.uid() is not null)
  );

drop policy if exists "auth_manage_own_posts" on public.community_posts;
create policy "auth_manage_own_posts" on public.community_posts
  for all using (auth.uid() = author_id or public.is_admin())
  with check (auth.uid() = author_id or public.is_admin());

drop policy if exists "public_read_visible_groups" on public.community_groups;
create policy "public_read_visible_groups" on public.community_groups
  for select using (
    visibility = 'public' or exists (
      select 1 from public.community_group_members m
      where m.group_id = community_groups.id and m.user_id = auth.uid() and m.status = 'approved'
    ) or public.is_admin()
  );

drop policy if exists "admin_manage_ambassadors" on public.campus_ambassador_applications;
create policy "admin_manage_ambassadors" on public.campus_ambassador_applications
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "admin_update_ambassadors" on public.campus_ambassador_applications;
create policy "admin_update_ambassadors" on public.campus_ambassador_applications
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public_read_problems" on public.innovation_problems;
create policy "public_read_problems" on public.innovation_problems
  for select using (visibility = 'public' or auth.uid() = submitted_by or public.is_admin());

drop policy if exists "admin_manage_reports" on public.community_reports;
create policy "admin_manage_reports" on public.community_reports
  for select using (public.is_admin());

drop policy if exists "user_manage_notifications" on public.community_notifications;
create policy "user_manage_notifications" on public.community_notifications
  for all using (auth.uid() = user_id or public.is_admin())
  with check (auth.uid() = user_id or public.is_admin());

-- ============================================================================
-- DOWN ROLLBACK (Run manually only if reverting this migration)
-- ============================================================================
-- drop table if exists public.community_notifications;
-- drop table if exists public.community_reports;
-- drop table if exists public.innovation_contributor_agreements;
-- drop table if exists public.innovation_problems;
-- drop table if exists public.campus_ambassador_applications;
-- drop table if exists public.community_project_applications;
-- drop table if exists public.community_projects;
-- drop table if exists public.community_group_members;
-- drop table if exists public.community_groups;
-- drop table if exists public.community_reactions;
-- drop table if exists public.community_comments;
-- drop table if exists public.community_posts;
