-- ============================================================================
-- SALTICOR — FOUR CORE MEMBERS PORTFOLIO SYSTEM (RLS PROTECTED)
-- ============================================================================
-- STATUS: LOCAL MIGRATION FILE ONLY — DO NOT AUTO-EXECUTE ON PRODUCTION.
-- Stores rich optional PUBLIC portfolio content linked 1:1 by canonical
-- member_id (never duplicates member identities and never stores private
-- personal email, phone, passwords, or internal admin notes).

create table if not exists public.team_portfolios (
  id uuid primary key default gen_random_uuid(),
  member_id text not null unique check (member_id ~ '^SLC-([FM][0-9]{3,5}|(FND|MBR)-[0-9]{4,6})$'),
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
  approved_contact text,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (photo_url is null or photo_url ~* '^(https://|/assets/)')
);

create index if not exists team_portfolios_public_idx
  on public.team_portfolios (is_public, member_id);

drop trigger if exists team_portfolios_touch_updated on public.team_portfolios;
create trigger team_portfolios_touch_updated
  before update on public.team_portfolios
  for each row execute function public.touch_updated_at();

alter table public.team_portfolios enable row level security;

-- Public visitors can read ONLY Founder-approved published portfolios.
drop policy if exists team_portfolios_public_read on public.team_portfolios;
create policy team_portfolios_public_read on public.team_portfolios
  for select to anon, authenticated
  using (is_public = true or public.is_admin());

-- ONLY authenticated Founder/Admin may create, update, publish or delete.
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
