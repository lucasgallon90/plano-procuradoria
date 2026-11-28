-- Prumo · esquema inicial (Postgres 13+; gen_random_uuid é nativo)
-- Aplicar com: node --env-file=.env.local db/migrate.mjs

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists users_email_lower_uidx on users (lower(email));

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_idx on sessions(user_id);
create index if not exists sessions_expires_idx on sessions(expires_at);

create table if not exists study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  client_id text not null,
  date date not null,
  kind text not null default 'simulado' check (kind in ('revisao','simulado','bloco')),
  title text not null,
  total int not null check (total >= 0),
  hits int not null check (hits >= 0 and hits <= total),
  seconds int not null default 0 check (seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists study_sessions_user_date_idx on study_sessions(user_id, date desc);

create table if not exists wrong_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  client_id text not null,
  session_id uuid references study_sessions(id) on delete cascade,
  date date not null,
  discipline text not null,
  question text not null,
  chosen int,
  answer int,
  explanation text,
  reason text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists wrong_answers_user_date_idx on wrong_answers(user_id, date desc);
create index if not exists wrong_answers_session_idx on wrong_answers(session_id);
create index if not exists wrong_answers_discipline_idx on wrong_answers(discipline);

create table if not exists day_progress (
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  blocks_done jsonb not null default '{}'::jsonb,
  minutes int not null default 0,
  notes text not null default '',
  checkin boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table if not exists backups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('daily','weekly')),
  bytes bigint not null,
  sha256 text not null,
  location text not null,
  restored_at timestamptz
);
create index if not exists backups_created_idx on backups(created_at desc);

create table if not exists login_attempts (
  id bigserial primary key,
  email text not null default '',
  ip text not null default '',
  at timestamptz not null default now()
);
create index if not exists login_attempts_at_idx on login_attempts(at desc);
create index if not exists login_attempts_email_idx on login_attempts(lower(email), at desc);
