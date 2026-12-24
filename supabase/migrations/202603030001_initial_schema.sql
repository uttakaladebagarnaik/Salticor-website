-- SALTICOR membership platform. Apply with Supabase CLI or SQL editor.
create extension if not exists pgcrypto;

create type public.account_role as enum ('member', 'admin');
create type public.membership_status as enum ('pending', 'active', 'suspended', 'expired', 'revoked');
create type public.application_status as enum ('pending', 'approved', 'rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.account_role not null default 'member',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;

create or replace function public.on_auth_user_created()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, role) values (new.id, 'member') on conflict (id) do nothing;
  return new;
end;
$$;
create trigger auth_user_profile after insert on auth.users
for each row execute function public.on_auth_user_created();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  member_id text not null unique check (member_id ~ '^SLC-[FM][0-9]{3,5}$'),
  full_name text not null check (length(trim(full_name)) between 2 and 140),
  email text,
  contact_number text,
  designation text not null default 'Member',
  membership_type text not null default 'Student',
  institution text,
  department text,
  skills text[] not null default '{}',
  bio text,
  linkedin_url text,
  github_url text,
  portfolio_url text,
  avatar_url text,
  joined_at date,
  status public.membership_status not null default 'pending',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is null or email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  check (linkedin_url is null or linkedin_url ~* '^https://'),
  check (github_url is null or github_url ~* '^https://'),
  check (portfolio_url is null or portfolio_url ~* '^https://')
);
create index members_status_public_idx on public.members(status, is_public) where status = 'active';
create index members_user_id_idx on public.members(user_id) where user_id is not null;
create trigger members_touch_updated before update on public.members
for each row execute function public.touch_updated_at();

-- Reserve the five founding IDs without publishing member details prematurely.
insert into public.members(member_id, full_name, designation, membership_type, institution, status, is_public)
values
  ('SLC-F001', 'Uttakaladeba Garnaik', 'Founder & Team Leader', 'Founding Member', 'SALTICOR', 'pending', false),
  ('SLC-F002', 'Name pending', 'Founding Member', 'Founding Member', 'SALTICOR', 'pending', false),
  ('SLC-F003', 'Name pending', 'Founding Member', 'Founding Member', 'SALTICOR', 'pending', false),
  ('SLC-F004', 'Name pending', 'Founding Member', 'Founding Member', 'SALTICOR', 'pending', false),
  ('SLC-F005', 'Name pending', 'Founding Member', 'Founding Member', 'SALTICOR', 'pending', false);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  description text not null default '',
  lead_member_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger departments_touch_updated before update on public.departments
for each row execute function public.touch_updated_at();

create table public.member_departments (
  member_id uuid not null references public.members(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  responsibility text,
  assigned_at timestamptz not null default now(),
  primary key (member_id, department_id)
);
create index member_departments_department_idx on public.member_departments(department_id);

create table public.membership_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 140),
  email text not null check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'),
  contact_number text,
  college text not null,
  course text not null,
  current_year text not null,
  technical_interests text[] not null default '{}',
  skills text[] not null default '{}',
  github_url text,
  linkedin_url text,
  motivation text not null check (length(trim(motivation)) between 20 and 3000),
  privacy_consent boolean not null check (privacy_consent),
  status public.application_status not null default 'pending',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (github_url is null or github_url ~* '^https://'),
  check (linkedin_url is null or linkedin_url ~* '^https://')
);
create index membership_applications_status_created_idx on public.membership_applications(status, created_at);

create sequence public.member_number_seq start 6;
create table public.verification_records (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null unique references public.members(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);
create index verification_records_token_idx on public.verification_records(token);
insert into public.verification_records(member_id)
select id from public.members where member_id in ('SLC-F001', 'SLC-F002', 'SLC-F003', 'SLC-F004', 'SLC-F005');

create or replace function public.admin_update_member(
  p_member uuid,
  p_full_name text default null,
  p_email text default null,
  p_contact_number text default null,
  p_designation text default null,
  p_membership_type text default null,
  p_institution text default null,
  p_department text default null,
  p_skills text[] default null,
  p_bio text default null,
  p_linkedin_url text default null,
  p_github_url text default null,
  p_portfolio_url text default null,
  p_avatar_url text default null
)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Administrator role required' using errcode = '42501'; end if;
  update public.members set
    full_name = coalesce(p_full_name, full_name),
    email = coalesce(p_email, email),
    contact_number = coalesce(p_contact_number, contact_number),
    designation = coalesce(p_designation, designation),
    membership_type = coalesce(p_membership_type, membership_type),
    institution = coalesce(p_institution, institution),
    department = coalesce(p_department, department),
    skills = coalesce(p_skills, skills),
    bio = coalesce(p_bio, bio),
    linkedin_url = coalesce(p_linkedin_url, linkedin_url),
    github_url = coalesce(p_github_url, github_url),
    portfolio_url = coalesce(p_portfolio_url, portfolio_url),
    avatar_url = coalesce(p_avatar_url, avatar_url)
  where id = p_member;
  if not found then raise exception 'Member not found'; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  values (auth.uid(), 'member_profile_updated', 'member', p_member::text);
end;
$$;
revoke all on function public.admin_update_member(uuid, text, text, text, text, text, text, text[], text, text, text, text, text, text) from public;
grant execute on function public.admin_update_member(uuid, text, text, text, text, text, text, text[], text, text, text, text, text, text) to authenticated;

create or replace function public.admin_assign_department(
  p_department uuid, p_member uuid, p_responsibility text, p_as_lead boolean default false
)
returns void language plpgsql security definer set search_path = '' as $$
declare member_code text;
begin
  if not public.is_admin() then raise exception 'Administrator role required' using errcode = '42501'; end if;
  select member_id into member_code from public.members where id = p_member;
  if member_code is null then raise exception 'Member not found'; end if;
  if not exists (select 1 from public.departments where id = p_department) then raise exception 'Department not found'; end if;
  insert into public.member_departments(member_id, department_id, responsibility)
  values (p_member, p_department, nullif(trim(p_responsibility), ''))
  on conflict (member_id, department_id) do update set responsibility = excluded.responsibility;
  if p_as_lead then update public.departments set lead_member_id = p_member where id = p_department; end if;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), case when p_as_lead then 'department_lead_assigned' else 'department_member_assigned' end,
    'department', p_department::text, jsonb_build_object('member_id', member_code, 'responsibility', p_responsibility));
end;
$$;
revoke all on function public.admin_assign_department(uuid, uuid, text, boolean) from public;
grant execute on function public.admin_assign_department(uuid, uuid, text, boolean) to authenticated;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  technologies text[] not null default '{}',
  image_url text,
  github_url text,
  demo_url text,
  status text not null default 'planning' check (status in ('planning', 'in_progress', 'completed', 'archived')),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger projects_touch_updated before update on public.projects
for each row execute function public.touch_updated_at();
create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  contribution text,
  primary key (project_id, member_id)
);
create table public.achievements (
  id uuid primary key default gen_random_uuid(), title text not null,
  description text not null default '', achievement_date date,
  category text not null default 'milestone', image_url text,
  published boolean not null default false, created_at timestamptz not null default now()
);
create table public.events (
  id uuid primary key default gen_random_uuid(), title text not null,
  description text not null default '', starts_at timestamptz, ends_at timestamptz,
  location text, event_url text, published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger events_touch_updated before update on public.events
for each row execute function public.touch_updated_at();
create table public.announcements (
  id uuid primary key default gen_random_uuid(), title text not null,
  body text not null, published boolean not null default false,
  published_at timestamptz, created_at timestamptz not null default now()
);
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id), action text not null,
  entity_type text not null, entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create or replace function public.audit_admin_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare record_data jsonb; entity_key text;
begin
  record_data := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  entity_key := coalesce(record_data->>'id', record_data->>'member_id', record_data->>'slug');
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), lower(tg_op) || '_' || tg_table_name, tg_table_name, entity_key,
    jsonb_strip_nulls(jsonb_build_object('published', record_data->'published', 'name', record_data->'name')));
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$$;

create trigger audit_projects after insert or update or delete on public.projects
for each row execute function public.audit_admin_change();
create trigger audit_departments after insert or update or delete on public.departments
for each row execute function public.audit_admin_change();
create trigger audit_member_departments after insert or update or delete on public.member_departments
for each row execute function public.audit_admin_change();
create trigger audit_achievements after insert or update or delete on public.achievements
for each row execute function public.audit_admin_change();
create trigger audit_events after insert or update or delete on public.events
for each row execute function public.audit_admin_change();
create trigger audit_announcements after insert or update or delete on public.announcements
for each row execute function public.audit_admin_change();

-- The only public member projection. Sensitive contact fields and private rows are excluded.
create view public.public_member_directory with (security_barrier = true) as
select member_id, full_name, designation, membership_type, institution,
       department, skills, bio, linkedin_url, github_url, portfolio_url,
       avatar_url, joined_at, status
from public.members
where status = 'active' and is_public = true;

create view public.public_project_members with (security_barrier = true) as
select pm.project_id, m.member_id, m.full_name, pm.contribution
from public.project_members pm
join public.projects p on p.id = pm.project_id and p.published = true
join public.members m on m.id = pm.member_id and m.status = 'active' and m.is_public = true;

create view public.public_departments with (security_barrier = true) as
select d.slug, d.name, d.description,
       lead.member_id as lead_member_id, lead.full_name as lead_name,
       coalesce((select jsonb_agg(jsonb_build_object('member_id', m.member_id, 'name', m.full_name, 'responsibility', md.responsibility)
         order by m.full_name)
         from public.member_departments md
         join public.members m on m.id = md.member_id and m.status = 'active' and m.is_public = true
         where md.department_id = d.id), '[]'::jsonb) as active_members
from public.departments d
left join public.members lead on lead.id = d.lead_member_id and lead.status = 'active' and lead.is_public = true;

create or replace function public.verify_member(p_token uuid)
returns table (
  member_id text, full_name text, designation text, membership_type text,
  institution text, department text, skills text[], bio text,
  linkedin_url text, github_url text, portfolio_url text,
  avatar_url text, joined_at date, status public.membership_status
)
language sql stable security definer set search_path = '' as $$
  select m.member_id, m.full_name, m.designation, m.membership_type,
         m.institution, m.department, m.skills, m.bio,
         m.linkedin_url, m.github_url, m.portfolio_url,
         m.avatar_url, m.joined_at, m.status
  from public.verification_records v
  join public.members m on m.id = v.member_id
  where v.token = p_token and m.status = 'active' and m.is_public = true;
$$;
revoke all on function public.verify_member(uuid) from public;
grant execute on function public.verify_member(uuid) to anon, authenticated;

create or replace function public.member_qr_token()
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_token uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select v.token into v_token
    from public.members m join public.verification_records v on v.member_id = m.id
   where m.user_id = auth.uid() and m.status = 'active' and m.is_public = true;
  return v_token;
end;
$$;
revoke all on function public.member_qr_token() from public;
grant execute on function public.member_qr_token() to authenticated;

create or replace function public.admin_review_application(p_application uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare a public.membership_applications%rowtype; new_id text; member_uuid uuid;
begin
  if not public.is_admin() then raise exception 'Administrator role required' using errcode = '42501'; end if;
  select * into a from public.membership_applications where id = p_application for update;
  if not found then raise exception 'Application not found'; end if;
  if a.status <> 'pending' then raise exception 'Application has already been reviewed'; end if;
  if p_approve then
    new_id := 'SLC-M' || lpad(nextval('public.member_number_seq')::text, 4, '0');
    insert into public.members(member_id, full_name, email, contact_number, designation,
      membership_type, institution, department, skills, linkedin_url, github_url, status, is_public)
    values (new_id, a.full_name, a.email, a.contact_number, 'Member', 'Student',
      a.college, a.course, a.skills, a.linkedin_url, a.github_url, 'pending', false)
    returning id into member_uuid;
    insert into public.verification_records(member_id, created_by) values (member_uuid, auth.uid());
    update public.membership_applications set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() where id = a.id;
    insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
    values (auth.uid(), 'application_approved', 'membership_application', a.id::text, jsonb_build_object('member_id', new_id));
    return new_id;
  else
    update public.membership_applications set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now() where id = a.id;
    insert into public.audit_logs(actor_id, action, entity_type, entity_id)
    values (auth.uid(), 'application_rejected', 'membership_application', a.id::text);
    return 'rejected';
  end if;
end;
$$;
revoke all on function public.admin_review_application(uuid, boolean) from public;
grant execute on function public.admin_review_application(uuid, boolean) to authenticated;

create or replace function public.admin_set_member_status(p_member uuid, p_status public.membership_status)
returns void language plpgsql security definer set search_path = '' as $$
declare old_status public.membership_status; current_name text;
begin
  if not public.is_admin() then raise exception 'Administrator role required' using errcode = '42501'; end if;
  select status, full_name into old_status, current_name from public.members where id = p_member for update;
  if not found then raise exception 'Member not found'; end if;
  if p_status = 'active' and lower(trim(current_name)) in ('name pending', 'profile details forthcoming', '') then
    raise exception 'Complete the member name before activating this identity';
  end if;
  update public.members set status = p_status, is_public = (p_status = 'active'),
    joined_at = case when p_status = 'active' then coalesce(joined_at, current_date) else joined_at end
  where id = p_member;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'member_status_changed', 'member', p_member::text,
          jsonb_build_object('from', old_status, 'to', p_status));
end;
$$;
revoke all on function public.admin_set_member_status(uuid, public.membership_status) from public;
grant execute on function public.admin_set_member_status(uuid, public.membership_status) to authenticated;

insert into public.departments(slug, name, description) values
('software-development','Software Development','Software engineering and collaborative product development.'),
('ai-machine-learning','Artificial Intelligence & Machine Learning','Applied AI exploration and machine learning.'),
('cybersecurity','Cybersecurity & Ethical Hacking','Ethical security learning and defense.'),
('web-development','Web Development','Accessible web experiences and modern web systems.'),
('app-development','App Development','Mobile applications and connected services.'),
('ui-ux-design','UI/UX & Graphic Design','Research, interface design and visual communication.'),
('research-innovation','Research & Innovation','Technical research, exploration and experiments.'),
('hackathons-competitions','Hackathons & Competitions','Team practice and technology competitions.'),
('media-communications','Media & Communications','Organization storytelling and communication.');

alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.departments enable row level security;
alter table public.member_departments enable row level security;
alter table public.membership_applications enable row level security;
alter table public.verification_records enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.achievements enable row level security;
alter table public.events enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_read_self_or_admin on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_admin());
create policy members_read_self_or_admin on public.members for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());
create policy members_update_own_profile on public.members for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy departments_public_read on public.departments for select to anon, authenticated using (true);
create policy departments_admin_write on public.departments for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy member_departments_read_own_or_admin on public.member_departments for select to authenticated
using (public.is_admin() or exists (select 1 from public.members m where m.id = member_id and m.user_id = (select auth.uid())));
create policy member_departments_admin_write on public.member_departments for all to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy applications_public_submit on public.membership_applications for insert to anon, authenticated
with check (status = 'pending' and reviewed_by is null and reviewed_at is null and privacy_consent = true);
create policy applications_admin_read on public.membership_applications for select to authenticated using (public.is_admin());
create policy applications_admin_update on public.membership_applications for update to authenticated
using (public.is_admin()) with check (public.is_admin());
create policy verification_admin_read on public.verification_records for select to authenticated using (public.is_admin());
create policy projects_public_read on public.projects for select to anon, authenticated
using (published or public.is_admin() or exists (select 1 from public.project_members pm where pm.project_id = id));
create policy projects_admin_write on public.projects for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy project_members_read_self_or_admin on public.project_members for select to authenticated
using (public.is_admin() or exists (select 1 from public.members m where m.id = member_id and m.user_id = (select auth.uid())));
create policy project_members_admin_write on public.project_members for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy achievements_public_read on public.achievements for select to anon, authenticated using (published or public.is_admin());
create policy achievements_admin_write on public.achievements for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy events_public_read on public.events for select to anon, authenticated using (published or public.is_admin());
create policy events_admin_write on public.events for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy announcements_member_read on public.announcements for select to authenticated using (published or public.is_admin());
create policy announcements_admin_write on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_admin());

-- Keep member self-service column-limited: no role, status, IDs or private contact updates.
revoke all on public.profiles, public.members, public.membership_applications, public.verification_records, public.audit_logs from anon, authenticated;
grant select on public.profiles, public.members to authenticated;
grant update (skills, bio, linkedin_url, github_url, portfolio_url) on public.members to authenticated;
grant insert (full_name, email, contact_number, college, course, current_year, technical_interests,
  skills, github_url, linkedin_url, motivation, privacy_consent)
on public.membership_applications to anon, authenticated;
grant select on public.membership_applications, public.verification_records, public.audit_logs to authenticated;
revoke all on public.departments from anon, authenticated;
grant select on public.departments to authenticated;
grant select, insert, update, delete on public.member_departments,
  public.projects, public.project_members, public.achievements, public.events, public.announcements to authenticated;
grant select on public.projects,
  public.achievements, public.events to anon;
grant select on public.public_member_directory to anon, authenticated;
grant select on public.public_project_members, public.public_departments to anon, authenticated;

-- Public avatar delivery; only administrator accounts may upload or alter files.
insert into storage.buckets (id, name, public)
values ('member-avatars', 'member-avatars', true)
on conflict (id) do update set public = excluded.public;
create policy member_avatars_public_read on storage.objects for select to anon, authenticated
using (bucket_id = 'member-avatars');
create policy member_avatars_admin_insert on storage.objects for insert to authenticated
with check (bucket_id = 'member-avatars' and public.is_admin());
create policy member_avatars_admin_update on storage.objects for update to authenticated
using (bucket_id = 'member-avatars' and public.is_admin())
with check (bucket_id = 'member-avatars' and public.is_admin());
create policy member_avatars_admin_delete on storage.objects for delete to authenticated
using (bucket_id = 'member-avatars' and public.is_admin());

-- No public admin signup. Provision the first administrator in Supabase Auth, then promote
-- the matching profile id once using a trusted SQL editor: UPDATE public.profiles SET role='admin' WHERE id='<auth uid>';

