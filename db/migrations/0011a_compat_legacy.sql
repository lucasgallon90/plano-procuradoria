-- Compatibilidade transitória F0 → deploy da F1.
-- O código em produção ainda usa ON CONFLICT (date, module_slug), (date, number)
-- e (user_id, date); a 0011 trocou as chaves. Estes índices mantêm a escrita antiga
-- funcionando até o deploy da F1. São removidos na 0012, depois do deploy.

create unique index if not exists lessons_date_module_slug_compat on public.lessons (date, module_slug);
create unique index if not exists lesson_questions_date_number_compat on public.lesson_questions (date, number);
create unique index if not exists day_progress_user_date_compat on public.day_progress (user_id, date);
create unique index if not exists lesson_progress_user_date_compat on public.lesson_progress (user_id, date);
