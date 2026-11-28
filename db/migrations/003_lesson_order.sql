-- Prumo · ordem dos módulos da aula
alter table public.lessons add column if not exists position int not null default 0;
