-- ============================================================================
-- SALTICOR — FINAL IDEMPOTENT public.team_portfolios MIGRATION
-- ============================================================================
-- STATUS: LOCAL SQL FILE ONLY — DO NOT AUTO-EXECUTE ON PRODUCTION.
-- Fixes: "Could not find the table public.team_portfolios"
--
-- Features:
--   - UUID primary key + FK `member_uuid` referencing public.members(id)
--   - Unique `member_id` accepting legacy & new SLC-(FOU|MBR)-[A-Z0-9]{4} IDs
--   - All portfolio fields including `project_updates`
--   - Automatic `updated_at` trigger
--   - RLS: public read only when `is_public = true`; Founder-only writes
--   - Explicit least-privilege REVOKE/GRANT
--   - Triggers PostgREST schema cache reload (`notify pgrst, 'reload schema'`)
-- ============================================================================

create table if not exists public.team_portfolios (
  id uuid primary key default gen_random_uuid(),
  member_uuid uuid unique references public.members(id) on delete cascade,
  member_id text not null unique check (
    member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|FOU|MBR)-([0-9]{4,6}|[A-Z0-9]{4}))$'
  ),
  full_name text not null check (length(trim(full_name)) between 2 and 140),
  designation text not null default 'Member',
  photo_url text,
  tagline text not null default '',
  bio text not null default '',
  vision text not null default '',
  philosophy text not null default '',
  education jsonb not null default '[]'::jsonb,
  skills text[] not null default '{}',
  languages text[] not null default '{}',
  tools text[] not null default '{}',
  projects jsonb not null default '[]'::jsonb,
  achievements jsonb not null default '[]'::jsonb,
  certifications jsonb not null default '[]'::jsonb,
  experience jsonb not null default '[]'::jsonb,
  career_interests text[] not null default '{}',
  social_links jsonb not null default '{}'::jsonb,
  project_updates jsonb not null default '[]'::jsonb,
  approved_contact text,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (photo_url is null or photo_url ~* '^(https://|/assets/)')
);

-- If an earlier version of team_portfolios existed without member_uuid or project_updates:
alter table public.team_portfolios
  add column if not exists member_uuid uuid unique references public.members(id) on delete cascade;

alter table public.team_portfolios
  add column if not exists project_updates jsonb not null default '[]'::jsonb;

alter table public.team_portfolios
  drop constraint if exists team_portfolios_member_id_check;
alter table public.team_portfolios
  add constraint team_portfolios_member_id_check check (
    member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|FOU|MBR)-([0-9]{4,6}|[A-Z0-9]{4}))$'
  );

create index if not exists team_portfolios_public_idx
  on public.team_portfolios (is_public, member_id);

drop trigger if exists team_portfolios_touch_updated on public.team_portfolios;
create trigger team_portfolios_touch_updated
  before update on public.team_portfolios
  for each row execute function public.touch_updated_at();

alter table public.team_portfolios enable row level security;

drop policy if exists team_portfolios_public_read on public.team_portfolios;
create policy team_portfolios_public_read on public.team_portfolios
  for select to anon, authenticated
  using (is_public = true or public.is_admin());

drop policy if exists team_portfolios_admin_insert on public.team_portfolios;
create policy team_portfolios_admin_insert on public.team_portfolios
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists team_portfolios_admin_update on public.team_portfolios;
create policy team_portfolios_admin_update on public.team_portfolios
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists team_portfolios_admin_delete on public.team_portfolios;
create policy team_portfolios_admin_delete on public.team_portfolios
  for delete to authenticated
  using (public.is_admin());

revoke all on public.team_portfolios from anon, authenticated;
grant select on public.team_portfolios to anon, authenticated;
grant insert, update, delete on public.team_portfolios to authenticated;

-- Immediately refresh PostgREST schema cache so /rest/v1/team_portfolios works right away
notify pgrst, 'reload schema';
