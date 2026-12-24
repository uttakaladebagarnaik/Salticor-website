-- ============================================================================
-- SALTICOR — PERMANENT ORGANIZATION ID CARD TEMPLATES (RLS PROTECTED)
-- ============================================================================
-- Stores versioned JSON design configurations (front + back layouts,
-- individual text styles/positions/visibility, photo/QR/signature layout,
-- theme preset and background selection).
-- NEVER stores private member data (name, email, phone, photo blobs, etc.).

create table if not exists public.id_card_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 120),
  schema_version integer not null default 1 check (schema_version >= 1),
  config jsonb not null,
  is_default boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Guarantee at most ONE active organization-wide default template.
create unique index if not exists id_card_templates_single_default_idx
  on public.id_card_templates (is_default)
  where is_default = true;

create trigger id_card_templates_touch_updated
  before update on public.id_card_templates
  for each row execute function public.touch_updated_at();

alter table public.id_card_templates enable row level security;

-- Public & member accounts may READ the approved organization-wide template
-- so every member card across devices renders the Founder's exact design.
drop policy if exists id_card_templates_public_read on public.id_card_templates;
create policy id_card_templates_public_read on public.id_card_templates
  for select to anon, authenticated using (true);

-- ONLY authenticated Founder/Admin (public.is_admin()) may create, update or delete templates.
drop policy if exists id_card_templates_admin_insert on public.id_card_templates;
create policy id_card_templates_admin_insert on public.id_card_templates
  for insert to authenticated with check (public.is_admin());

drop policy if exists id_card_templates_admin_update on public.id_card_templates;
create policy id_card_templates_admin_update on public.id_card_templates
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists id_card_templates_admin_delete on public.id_card_templates;
create policy id_card_templates_admin_delete on public.id_card_templates
  for delete to authenticated using (public.is_admin());

grant select on public.id_card_templates to anon, authenticated;
grant insert, update, delete on public.id_card_templates to authenticated;
