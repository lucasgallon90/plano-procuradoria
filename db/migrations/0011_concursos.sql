-- Prumo · F0 multi-concurso: esqueleto no banco, invisível para o app.
-- Aplicar com: node --env-file=.env.local db/migrate.mjs
-- UUID fixo de Caxias: 5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35
-- O default transitório existe porque o código atual não conhece concurso_id;
-- ele sai na F1, quando as rotas passarem a gravar o concurso explícito.

create table if not exists public.concursos (
  id uuid primary key,
  slug text not null unique,
  name text not null,
  orgao text not null,
  banca text not null,
  exam_date date,
  edital_url text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.concursos (id, slug, name, orgao, banca, exam_date, status)
values (
  '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35',
  'caxias-procuradoria-2027',
  'Procurador Municipal',
  'Prefeitura de Caxias do Sul',
  'FUNDATEC',
  '2027-01-24',
  'active'
)
on conflict do nothing;

create table if not exists public.user_concursos (
  user_id uuid not null references public.users(id) on delete cascade,
  concurso_id uuid not null references public.concursos(id) on delete cascade,
  role text not null default 'aluna',
  created_at timestamptz not null default now(),
  primary key (user_id, concurso_id)
);

insert into public.user_concursos (user_id, concurso_id)
select u.id, '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid
from public.users u
on conflict do nothing;

-- concurso ativo da pessoa
alter table public.users add column if not exists concurso_id uuid;
update public.users set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.users alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.users alter column concurso_id set not null;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'users_concurso_id_fkey') then
    alter table public.users add constraint users_concurso_id_fkey
      foreign key (concurso_id) references public.concursos(id);
  end if;
end $$;

-- conteúdo e progresso escopados por concurso (default transitório)
alter table public.lessons add column if not exists concurso_id uuid;
update public.lessons set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.lessons alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.lessons alter column concurso_id set not null;

alter table public.lesson_questions add column if not exists concurso_id uuid;
update public.lesson_questions set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.lesson_questions alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.lesson_questions alter column concurso_id set not null;

alter table public.day_progress add column if not exists concurso_id uuid;
update public.day_progress set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.day_progress alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.day_progress alter column concurso_id set not null;

alter table public.lesson_progress add column if not exists concurso_id uuid;
update public.lesson_progress set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.lesson_progress alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.lesson_progress alter column concurso_id set not null;

alter table public.study_sessions add column if not exists concurso_id uuid;
update public.study_sessions set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.study_sessions alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.study_sessions alter column concurso_id set not null;

alter table public.question_attempts add column if not exists concurso_id uuid;
update public.question_attempts set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.question_attempts alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.question_attempts alter column concurso_id set not null;

alter table public.wrong_answers add column if not exists concurso_id uuid;
update public.wrong_answers set concurso_id = '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid where concurso_id is null;
alter table public.wrong_answers alter column concurso_id set default '5f0c9a2e-3b7d-4c61-8e94-1a2d7b6c0f35'::uuid;
alter table public.wrong_answers alter column concurso_id set not null;

-- chaves com o concurso
alter table public.lessons drop constraint if exists lessons_date_module_slug_key;
alter table public.lessons add constraint lessons_concurso_date_module_slug_key unique (concurso_id, date, module_slug);

alter table public.lesson_questions drop constraint if exists lesson_questions_date_number_key;
alter table public.lesson_questions add constraint lesson_questions_concurso_date_number_key unique (concurso_id, date, number);

alter table public.day_progress drop constraint if exists day_progress_pkey;
alter table public.day_progress add constraint day_progress_pkey primary key (user_id, concurso_id, date);

alter table public.lesson_progress drop constraint if exists lesson_progress_pkey;
alter table public.lesson_progress add constraint lesson_progress_pkey primary key (user_id, concurso_id, date);
