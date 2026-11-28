-- Prumo · aulas, questões e tentativas (idempotente)
alter table public.study_sessions drop constraint if exists study_sessions_kind_check;
alter table public.study_sessions add constraint study_sessions_kind_check
  check (kind in ('revisao','simulado','bloco','lesson'));

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  module_slug text not null,
  title text not null,
  discipline text not null,
  jurisprudence jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (date, module_slug)
);
create index if not exists lessons_date_idx on public.lessons (date);

create table if not exists public.lesson_sections (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  position int not null,
  heading text not null,
  body text not null,
  example text,
  law text,
  trap text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lesson_id, position)
);
create index if not exists lesson_sections_lesson_idx on public.lesson_sections (lesson_id, position);

create table if not exists public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  number int not null,
  discipline text not null,
  stem text not null,
  alternatives jsonb not null,
  answer_index int not null check (answer_index between 0 and 3),
  explanation text not null,
  law text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (date, number)
);
create index if not exists lesson_questions_date_idx on public.lesson_questions (date, number);

create table if not exists public.question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  question_id uuid not null references public.lesson_questions(id) on delete cascade,
  attempts int not null default 1,
  last_choice int not null check (last_choice between 0 and 3),
  last_correct boolean not null,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, question_id)
);
create index if not exists question_attempts_user_question_idx on public.question_attempts (user_id, question_id);

create table if not exists public.lesson_progress (
  user_id uuid not null references public.users(id) on delete cascade,
  date date not null,
  sections_read jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);
create index if not exists lesson_progress_user_date_idx on public.lesson_progress (user_id, date);
