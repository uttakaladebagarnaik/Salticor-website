-- SALTICOR — Affordable Pro / Micro-Pack Manual UPI Requests
-- DO NOT execute remotely without Founder review.
-- Zero payment-gateway fees; strictly locked to service_role via RLS.

begin;

alter table public.learners
  add column if not exists plan_tier text not null default 'free',
  add column if not exists pro_until timestamptz null;

create table if not exists public.plan_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  learner_id text not null,
  plan_code text not null,
  amount_inr integer not null check (amount_inr >= 0),
  utr_ref text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default pg_catalog.now(),
  reviewed_at timestamptz null
);

create index if not exists plan_requests_status_idx
  on public.plan_requests(status, created_at desc);

alter table public.plan_requests enable row level security;

revoke all on table public.plan_requests from public, anon, authenticated;
grant all on table public.plan_requests to service_role;

notify pgrst, 'reload schema';

commit;
