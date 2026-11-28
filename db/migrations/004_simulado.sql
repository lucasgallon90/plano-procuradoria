-- Prumo · placar detalhado do simulado
alter table public.study_sessions add column if not exists breakdown jsonb;
alter table public.study_sessions add column if not exists finished_at timestamptz;
