-- Prumo · rollback da 0011 (F0 multi-concurso).
-- Usar apenas se a F0 precisar ser desfeita antes da F1.
-- Testado em schema descartável; NÃO fica em migrations/ para não ser aplicado sozinho.
-- Bloqueia se houver conteúdo/progresso de mais de um concurso (aí o rollback perderia dados).

do $$
declare
  v_multi boolean;
begin
  select count(distinct concurso_id) > 1 into v_multi from (
    select concurso_id from public.lessons
    union all select concurso_id from public.lesson_questions
    union all select concurso_id from public.day_progress
    union all select concurso_id from public.lesson_progress
    union all select concurso_id from public.study_sessions
    union all select concurso_id from public.question_attempts
    union all select concurso_id from public.wrong_answers
  ) x;
  if v_multi then
    raise exception 'rollback bloqueado: ha dados de mais de um concurso';
  end if;
end $$;

-- restaura chaves antigas
alter table public.lessons drop constraint if exists lessons_concurso_date_module_slug_key;
alter table public.lessons add constraint lessons_date_module_slug_key unique (date, module_slug);

alter table public.lesson_questions drop constraint if exists lesson_questions_concurso_date_number_key;
alter table public.lesson_questions add constraint lesson_questions_date_number_key unique (date, number);

alter table public.day_progress drop constraint if exists day_progress_pkey;
alter table public.day_progress add constraint day_progress_pkey primary key (user_id, date);

alter table public.lesson_progress drop constraint if exists lesson_progress_pkey;
alter table public.lesson_progress add constraint lesson_progress_pkey primary key (user_id, date);

-- remove colunas (levam junto as FKs e defaults)
alter table public.wrong_answers drop column if exists concurso_id;
alter table public.question_attempts drop column if exists concurso_id;
alter table public.study_sessions drop column if exists concurso_id;
alter table public.lesson_progress drop column if exists concurso_id;
alter table public.day_progress drop column if exists concurso_id;
alter table public.lesson_questions drop column if exists concurso_id;
alter table public.lessons drop column if exists concurso_id;
alter table public.users drop column if exists concurso_id;

drop table if exists public.user_concursos;
drop table if exists public.concursos;
