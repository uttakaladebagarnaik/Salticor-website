-- ============================================================================
-- SALTICOR MASTER PROMPT 7 — ORGANIZATION OS, ENTITLEMENTS & MONETIZATION
-- Reversible migration (NOT executed remotely automatically).
-- Live payments / Razorpay activation MUST remain disabled until founder approval.
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. ORGANIZATION DIVISIONS & OPERATIONAL STATUS
create table if not exists public.org_divisions (
  slug text primary key,
  name text not null,
  owner_member_id text not null,
  status text not null default 'in_progress' check (status in (
    'not_started', 'in_progress', 'configuration_required', 'testing',
    'blocked', 'ready_for_review', 'approved_for_launch', 'live'
  )),
  notes text not null default '',
  updated_at timestamptz not null default now()
);

-- 2. EMPAIR SEPARATE PRODUCT TRACKER (Isolated from SALTICOR funds)
create table if not exists public.empair_tracker_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  item_type text not null check (item_type in ('objective', 'milestone', 'expense', 'approved_allocation', 'roadmap')),
  amount_inr numeric(12, 2) not null default 0 check (amount_inr >= 0),
  status text not null default 'planned',
  notes text not null default '',
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. CONFIGURABLE SUBSCRIPTION PLANS (Drafts only until founder approves pricing)
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  tier text not null check (tier in ('free', 'premium', 'institutional')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('none', 'monthly', 'annual', 'custom')),
  price_inr numeric(10, 2) check (price_inr is null or price_inr >= 0),
  ai_request_limit integer not null default 0 check (ai_request_limit >= 0),
  is_published boolean not null default false,
  approval_status text not null default 'draft_pending_approval' check (approval_status in ('draft_pending_approval', 'approved', 'retired')),
  features jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 4. USER SUBSCRIPTIONS & SERVER-SIDE ENTITLEMENT AUTHORITY
create table if not exists public.user_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  status text not null default 'inactive' check (status in ('inactive', 'trial', 'paid', 'grace_period', 'cancelled', 'expired', 'payment_failed')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  grace_until timestamptz,
  razorpay_subscription_ref text,
  updated_at timestamptz not null default now(),
  unique (user_id, plan_code)
);

-- 5. IDEMPOTENT PAYMENT WEBHOOK EVENTS (Prepared only — Razorpay live inactive)
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'razorpay',
  provider_event_id text not null unique,
  event_type text not null,
  payload_summary jsonb not null default '{}'::jsonb,
  signature_verified boolean not null default false,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. AI USAGE TRACKING (Actual counts only — never fabricate token costs)
create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  category text not null,
  provider_status text not null check (provider_status in ('ok', 'rate_limited', 'error', 'fallback')),
  created_at timestamptz not null default now()
);

-- 7. LEGAL & POLICY DOCUMENT DRAFTS (Never mark lawyer-reviewed without evidence)
create table if not exists public.org_policy_documents (
  slug text primary key,
  title text not null,
  review_status text not null default 'draft_unreviewed' check (review_status in ('draft_unreviewed', 'pending_review', 'approved_by_founder', 'published')),
  content_md text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_user_subs_user on public.user_subscriptions (user_id, status);
create index if not exists idx_ai_usage_created on public.ai_usage_logs (created_at desc);

-- Enable strict RLS
alter table public.org_divisions enable row level security;
alter table public.empair_tracker_items enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.org_policy_documents enable row level security;

-- Admin-only financial, EMPAIR, webhook, and AI usage policies
drop policy if exists "admin_all_org_divisions" on public.org_divisions;
create policy "admin_all_org_divisions" on public.org_divisions
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_all_empair" on public.empair_tracker_items;
create policy "admin_all_empair" on public.empair_tracker_items
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public_read_published_plans" on public.subscription_plans;
create policy "public_read_published_plans" on public.subscription_plans
  for select using (is_published = true or public.is_admin());

drop policy if exists "admin_manage_plans" on public.subscription_plans;
create policy "admin_manage_plans" on public.subscription_plans
  for all using (public.is_admin()) with check (public.is_admin());

-- Users can READ their own subscription, NEVER self-update or self-insert
drop policy if exists "user_read_own_sub" on public.user_subscriptions;
create policy "user_read_own_sub" on public.user_subscriptions
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "admin_write_subs" on public.user_subscriptions;
create policy "admin_write_subs" on public.user_subscriptions
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_only_webhooks" on public.payment_webhook_events;
create policy "admin_only_webhooks" on public.payment_webhook_events
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin_only_ai_usage" on public.ai_usage_logs;
create policy "admin_only_ai_usage" on public.ai_usage_logs
  for select using (public.is_admin());

drop policy if exists "public_read_published_policies" on public.org_policy_documents;
create policy "public_read_published_policies" on public.org_policy_documents
  for select using (review_status = 'published' or public.is_admin());

drop policy if exists "admin_manage_policies" on public.org_policy_documents;
create policy "admin_manage_policies" on public.org_policy_documents
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
-- DOWN ROLLBACK (Run manually only if reverting this migration)
-- ============================================================================
-- drop table if exists public.org_policy_documents;
-- drop table if exists public.ai_usage_logs;
-- drop table if exists public.payment_webhook_events;
-- drop table if exists public.user_subscriptions;
-- drop table if exists public.subscription_plans;
-- drop table if exists public.empair_tracker_items;
-- drop table if exists public.org_divisions;
