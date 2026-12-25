-- ============================================================================
-- SALTICOR — UNIVERSAL PORTFOLIO: PROJECT UPDATES & MILESTONES COLUMN
-- ============================================================================
-- STATUS: LOCAL ADDITIVE MIGRATION ONLY — DO NOT AUTO-EXECUTE ON PRODUCTION.
-- Extends existing public.team_portfolios with optional published project
-- updates (zero new tables, preserves all existing RLS policies & grants).

alter table public.team_portfolios
  add column if not exists project_updates jsonb not null default '[]'::jsonb;
