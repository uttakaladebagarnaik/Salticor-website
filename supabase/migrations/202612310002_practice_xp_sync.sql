-- SALTICOR — Practice & CTF XP Sync to Public Leaderboard
-- DO NOT execute remotely without Founder review.
-- Preserves all core team Member tables, exam_xp, focus_verified, and existing RLS.
-- ZERO PII exposed publicly.
-- All SECURITY DEFINER functions use SET search_path = '' with plain coalesce()/nullif()/greatest()/least().

begin;

-- 1) Add practice & CTF XP tracking columns to public.learners
alter table public.learners
  add column if not exists practice_xp integer not null default 0,
  add column if not exists practice_solved_count integer not null default 0,
  add column if not exists ctf_xp integer not null default 0;

-- 2) Service-role-only RPC to safely sync learner Practice + CTF XP and recompute total xp_points
drop function if exists public.sync_learner_practice_xp(text, integer, integer, integer);
create or replace function public.sync_learner_practice_xp(
  p_learner_id text,
  p_practice_xp integer default 0,
  p_solved_count integer default 0,
  p_ctf_xp integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_learner_id, '')));
  v_row public.learners%rowtype;
  v_in_practice integer := least(greatest(coalesce(p_practice_xp, 0), 0), 250000);
  v_in_solved integer := least(greatest(coalesce(p_solved_count, 0), 0), 10000);
  v_in_ctf integer := least(greatest(coalesce(p_ctf_xp, 0), 0), 10000);
  v_next_practice integer;
  v_next_solved integer;
  v_next_ctf integer;
  v_exam_xp integer;
  v_total_xp integer;
begin
  if v_id !~ '^SLC-LRN-[0-9]{4,}$' then
    raise exception 'Invalid learner ID format.';
  end if;

  select * into v_row
  from public.learners
  where learner_id = v_id
    and status = 'active'
  limit 1;

  if not found then
    raise exception 'Verified learner record not found.';
  end if;

  -- Monotonic non-decreasing sync bounded by max caps (prevents accidental wipe or extreme spoof)
  v_next_practice := greatest(coalesce(v_row.practice_xp, 0), v_in_practice);
  v_next_solved := greatest(coalesce(v_row.practice_solved_count, 0), v_in_solved);
  v_next_ctf := greatest(coalesce(v_row.ctf_xp, 0), v_in_ctf);

  -- Preserve existing exam XP formula: score_percentage * 10 + (150 if focus_verified)
  v_exam_xp := pg_catalog.round(coalesce(v_row.score_percentage, 0) * 10)::integer
               + (case when coalesce(v_row.focus_verified, false) then 150 else 0 end);
  v_total_xp := greatest(coalesce(v_row.xp_points, 0), v_exam_xp + v_next_practice + v_next_ctf);

  update public.learners
  set practice_xp = v_next_practice,
      practice_solved_count = v_next_solved,
      ctf_xp = v_next_ctf,
      xp_points = v_total_xp,
      updated_at = pg_catalog.now()
  where id = v_row.id;

  return pg_catalog.jsonb_build_object(
    'learner_id', v_row.learner_id,
    'practice_xp', v_next_practice,
    'practice_solved_count', v_next_solved,
    'ctf_xp', v_next_ctf,
    'total_xp', v_total_xp
  );
end;
$$;

revoke all on function public.sync_learner_practice_xp(text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.sync_learner_practice_xp(text, integer, integer, integer) to service_role;

-- 3) Update public read-only Leaderboard RPC to expose total xp_points plus practice_xp/ctf_xp (ZERO PII)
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
