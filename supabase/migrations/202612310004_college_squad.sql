-- SALTICOR — Campus Wars: Optional College / Squad Tag on Learners
-- DO NOT execute remotely without Founder review.
-- Adds nullable college_squad text column with zero breaking changes to existing rows.
-- ZERO PII exposed publicly.

begin;

alter table public.learners
  add column if not exists college_squad text null;

create index if not exists learners_college_squad_idx
  on public.learners(college_squad)
  where college_squad is not null;

-- Update public non-PII Leaderboard RPC to also expose college_squad
drop function if exists public.get_learner_leaderboard(integer, text);
create or replace function public.get_learner_leaderboard(
  p_limit integer default 50,
  p_department text default null
)
returns table (
  rank bigint,
  learner_id text,
  full_name text,
  department text,
  subtrack text,
  level text,
  score_percentage numeric,
  focus_verified boolean,
  xp_points integer,
  practice_xp integer,
  practice_solved_count integer,
  ctf_xp integer,
  college_squad text,
  photo_data_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    row_number() over (order by coalesce(l.xp_points, 0) desc, coalesce(l.score_percentage, 0) desc, l.issued_at asc) as rank,
    l.learner_id,
    l.full_name,
    coalesce(l.technical_interests[1], 'general_tech')::text as department,
    l.subtrack,
    l.level,
    l.score_percentage,
    l.focus_verified,
    coalesce(l.xp_points, 0) as xp_points,
    coalesce(l.practice_xp, 0) as practice_xp,
    coalesce(l.practice_solved_count, 0) as practice_solved_count,
    coalesce(l.ctf_xp, 0) as ctf_xp,
    l.college_squad,
    l.photo_data_url
  from public.learners l
  where l.status = 'active'
    and (
      nullif(pg_catalog.btrim(p_department), '') is null
      or pg_catalog.lower(coalesce(l.technical_interests[1], '')) = pg_catalog.lower(pg_catalog.btrim(p_department))
    )
  order by coalesce(l.xp_points, 0) desc, coalesce(l.score_percentage, 0) desc, l.issued_at asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

revoke all on function public.get_learner_leaderboard(integer, text) from public;
grant execute on function public.get_learner_leaderboard(integer, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
