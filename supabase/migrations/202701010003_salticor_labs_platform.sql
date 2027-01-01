-- SALTICOR Master Prompt 5: SALTICOR Labs (Services, CRM, Projects, Client Portal & Finance)
-- Status: PREPARED FOR REVIEW ONLY — DO NOT apply to production without explicit Founder approval.
-- Strictly separates client project revenue from event prize pools and practice data.

-- ============================================================
-- UP MIGRATION
-- ============================================================

-- 1. Public Editable Service Catalogue
create table if not exists public.labs_services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null,
  title text not null,
  summary text not null default '',
  deliverables_json jsonb not null default '[]'::jsonb,
  scope_text text not null default '',
  use_cases_json jsonb not null default '[]'::jsonb,
  tech_options_json jsonb not null default '[]'::jsonb,
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 2. Client Enquiries & Internal CRM Pipeline
create table if not exists public.labs_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  client_name text not null,
  organization text not null default '',
  email text not null,
  phone text not null default '',
  project_type text not null,
  problem_description text not null,
  expected_deliverables text not null default '',
  budget_range text not null default '',
  timeline text not null default '',
  reference_links text not null default '',
  consent_to_contact boolean not null default false check (consent_to_contact = true),
  stage text not null default 'new_inquiry' check (stage in (
    'new_inquiry', 'contacted', 'requirement_discussion', 'qualified',
    'proposal_preparation', 'proposal_sent', 'negotiation', 'won', 'lost', 'on_hold'
  )),
  owner_member_id text not null default '',
  follow_up_date date,
  estimated_budget_inr integer check (estimated_budget_inr is null or estimated_budget_inr >= 0),
  lead_source text not null default 'website',
  next_action text not null default '',
  lost_reason text not null default '',
  internal_notes text not null default '',
  email_ack_status text not null default 'pending_config' check (email_ack_status in ('pending_config', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_labs_enquiries_stage on public.labs_enquiries (stage, created_at desc);

-- 3. Quotations (costing & client confirmation)
create table if not exists public.labs_quotations (
  id uuid primary key default gen_random_uuid(),
  quotation_number text not null unique,
  enquiry_id uuid references public.labs_enquiries(id) on delete set null,
  client_user_id uuid references auth.users(id),
  client_name text not null,
  project_title text not null,
  scope_of_work text not null default '',
  deliverables_json jsonb not null default '[]'::jsonb,
  milestones_json jsonb not null default '[]'::jsonb,
  estimated_timeline text not null default '',
  cost_breakdown_json jsonb not null default '[]'::jsonb,
  total_amount_inr integer not null default 0 check (total_amount_inr >= 0),
  payment_terms text not null default '',
  revision_limit integer not null default 2 check (revision_limit >= 0),
  valid_until date,
  exclusions text not null default '',
  status text not null default 'draft' check (status in ('draft', 'approved', 'sent', 'accepted', 'rejected', 'expired')),
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Client Projects & Lifecycle
create table if not exists public.labs_projects (
  id uuid primary key default gen_random_uuid(),
  project_code text not null unique,
  quotation_id uuid references public.labs_quotations(id) on delete set null,
  client_user_id uuid references auth.users(id),
  client_name text not null,
  title text not null,
  summary text not null default '',
  owner_member_id text not null default '',
  assigned_member_ids jsonb not null default '[]'::jsonb,
  stage text not null default 'requirements' check (stage in (
    'requirements', 'planning', 'ui_ux_design', 'development', 'internal_qa',
    'client_review', 'revisions', 'deployment', 'handover', 'maintenance'
  )),
  is_public_portfolio boolean not null default false,
  contracted_value_inr integer not null default 0 check (contracted_value_inr >= 0),
  start_date date,
  target_date date,
  risk_notes text not null default '',
  handover_checklist_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Tasks (progress computed from actual task completion)
create table if not exists public.labs_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.labs_projects(id) on delete cascade,
  title text not null,
  assignee_member_id text not null default '',
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'review', 'done')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Milestones & Client Delivery Approval
create table if not exists public.labs_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.labs_projects(id) on delete cascade,
  title text not null,
  deliverable_description text not null default '',
  review_status text not null default 'pending_review' check (review_status in ('pending_review', 'approved', 'revision_requested', 'rejected', 'resubmitted')),
  client_comments text not null default '',
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. Support Tickets
create table if not exists public.labs_support_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null unique,
  project_id uuid references public.labs_projects(id) on delete set null,
  client_user_id uuid references auth.users(id),
  client_name text not null,
  category text not null default 'general',
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  subject text not null,
  description text not null,
  assigned_member_id text not null default '',
  status text not null default 'open' check (status in ('open', 'in_progress', 'waiting_client', 'resolved', 'closed')),
  resolution_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Financial Operations Ledger (transaction-based, restricted strictly to admins)
create table if not exists public.labs_financial_transactions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.labs_projects(id) on delete set null,
  tx_type text not null check (tx_type in ('payment_received', 'expense', 'refund', 'vendor_cost', 'hosting_cost', 'maintenance_income')),
  amount_inr integer not null check (amount_inr >= 0),
  payment_ref text not null default '',
  invoice_ref text not null default '',
  payment_method text not null default '',
  status text not null default 'recorded' check (status in ('pending', 'recorded', 'reconciled', 'cancelled')),
  tx_date date not null default current_date,
  notes text not null default '',
  recorded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- 9. Private Project Documents (metadata only — private Supabase Storage bucket)
create table if not exists public.labs_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.labs_projects(id) on delete cascade,
  title text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 20971520),
  is_client_visible boolean not null default false,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- ============================================================
-- ROW LEVEL SECURITY (Strict Least-Privilege Policies)
-- ============================================================
alter table public.labs_services enable row level security;
alter table public.labs_enquiries enable row level security;
alter table public.labs_quotations enable row level security;
alter table public.labs_projects enable row level security;
alter table public.labs_tasks enable row level security;
alter table public.labs_milestones enable row level security;
alter table public.labs_support_tickets enable row level security;
alter table public.labs_financial_transactions enable row level security;
alter table public.labs_documents enable row level security;

-- Public read only on published services & public portfolio projects
create policy "public_read_labs_services" on public.labs_services for select using (is_published = true);
create policy "public_read_labs_portfolio" on public.labs_projects for select using (is_public_portfolio = true);

-- Public enquiry INSERT allowed (consent required; no public SELECT!)
create policy "public_insert_labs_enquiries" on public.labs_enquiries
  for insert with check (consent_to_contact = true);

-- Client Portal ownership policies (authenticated clients see ONLY their own records)
create policy "client_read_own_quotations" on public.labs_quotations
  for select using (auth.uid() is not null and client_user_id = auth.uid());

create policy "client_read_own_projects" on public.labs_projects
  for select using (auth.uid() is not null and client_user_id = auth.uid());

create policy "client_read_own_milestones" on public.labs_milestones
  for select using (
    exists (
      select 1 from public.labs_projects p
      where p.id = labs_milestones.project_id and p.client_user_id = auth.uid()
    )
  );

create policy "client_manage_own_tickets" on public.labs_support_tickets
  for all using (auth.uid() is not null and client_user_id = auth.uid())
  with check (auth.uid() is not null and client_user_id = auth.uid());

-- Strict admin-only access on internal CRM, tasks, finance, and private docs
create policy "admin_all_labs_services" on public.labs_services for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_enquiries" on public.labs_enquiries for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_quotations" on public.labs_quotations for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_projects" on public.labs_projects for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_tasks" on public.labs_tasks for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_milestones" on public.labs_milestones for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_tickets" on public.labs_support_tickets for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_finance" on public.labs_financial_transactions for all using (public.is_admin()) with check (public.is_admin());
create policy "admin_all_labs_docs" on public.labs_documents for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- DOWN / ROLLBACK (Run manually ONLY to revert)
-- ============================================================
-- drop table if exists public.labs_documents;
-- drop table if exists public.labs_financial_transactions;
-- drop table if exists public.labs_support_tickets;
-- drop table if exists public.labs_milestones;
-- drop table if exists public.labs_tasks;
-- drop table if exists public.labs_projects;
-- drop table if exists public.labs_quotations;
-- drop table if exists public.labs_enquiries;
-- drop table if exists public.labs_services;
