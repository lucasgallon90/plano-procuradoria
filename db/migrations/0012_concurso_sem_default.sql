-- Prumo · F1: remove o default transitório de concurso_id.
-- Aplicar SOMENTE depois que o deploy da F1 estiver no ar (30/11, <= 09:00 BRT):
-- o código antigo não grava concurso_id explícito e depende do default.
-- Não altera dados; só retira os defaults.

alter table public.users alter column concurso_id drop default;
alter table public.lessons alter column concurso_id drop default;
alter table public.lesson_questions alter column concurso_id drop default;
alter table public.day_progress alter column concurso_id drop default;
alter table public.lesson_progress alter column concurso_id drop default;
alter table public.study_sessions alter column concurso_id drop default;
alter table public.question_attempts alter column concurso_id drop default;
alter table public.wrong_answers alter column concurso_id drop default;

-- remove o shim de compatibilidade criado na 0011a (o app antigo já não está no ar)
drop index if exists public.lessons_date_module_slug_compat;
drop index if exists public.lesson_questions_date_number_compat;
drop index if exists public.day_progress_user_date_compat;
drop index if exists public.lesson_progress_user_date_compat;
