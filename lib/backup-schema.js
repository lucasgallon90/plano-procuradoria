// Esquema lógico do backup — manter igual ao public (0013).
// Usado pelo cron de backup e por db/restore.mjs para não divergirem.

export const BACKUP_FORMAT = "prumo-backup-v2";

// Ordem de inserção respeita as FKs (concursos antes de users, etc.).
export const BACKUP_TABLES = [
  "concursos", "users", "user_concursos", "lessons", "lesson_sections",
  "lesson_questions", "question_attempts", "lesson_progress", "sessions",
  "study_sessions", "wrong_answers", "day_progress", "backups",
  "login_attempts", "schema_migrations", "agent_messages", "agent_attachments", "agent_requests",
];

export const BACKUP_DDL = `
create table concursos (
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
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  concurso_id uuid not null references concursos(id),
  role text not null default 'user' check (role in ('user', 'admin'))
);
create table user_concursos (
  user_id uuid not null references users(id) on delete cascade,
  concurso_id uuid not null references concursos(id) on delete cascade,
  role text not null default 'aluna',
  created_at timestamptz not null default now(),
  primary key (user_id, concurso_id)
);
create table lessons (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  module_slug text not null,
  title text not null,
  discipline text not null,
  jurisprudence jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  position int not null default 0,
  concurso_id uuid not null,
  unique (concurso_id, date, module_slug)
);
create table lesson_sections (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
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
create table lesson_questions (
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
  concurso_id uuid not null,
  unique (concurso_id, date, number)
);
create table question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  question_id uuid not null references lesson_questions(id) on delete cascade,
  attempts int not null default 1,
  last_choice int not null check (last_choice between 0 and 3),
  last_correct boolean not null,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  concurso_id uuid not null,
  unique (user_id, question_id)
);
create table lesson_progress (
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  sections_read jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  concurso_id uuid not null,
  primary key (user_id, concurso_id, date)
);
create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create table study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  client_id text not null,
  date date not null,
  kind text not null default 'simulado' check (kind in ('revisao', 'simulado', 'bloco', 'lesson')),
  title text not null,
  total int not null check (total >= 0),
  hits int not null check (hits >= 0 and hits <= total),
  seconds int not null default 0 check (seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  breakdown jsonb,
  finished_at timestamptz,
  concurso_id uuid not null,
  unique (user_id, client_id)
);
create table wrong_answers (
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
  concurso_id uuid not null,
  unique (user_id, client_id)
);
create table day_progress (
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  blocks_done jsonb not null default '{}'::jsonb,
  minutes int not null default 0,
  notes text not null default '',
  checkin boolean not null default false,
  updated_at timestamptz not null default now(),
  concurso_id uuid not null,
  primary key (user_id, concurso_id, date)
);
create table backups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('daily', 'weekly')),
  bytes bigint not null,
  sha256 text not null,
  location text not null,
  restored_at timestamptz
);
create table login_attempts (
  id bigserial primary key,
  email text not null default '',
  ip text not null default '',
  at timestamptz not null default now()
);
create table schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);
create table agent_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  author text not null check (author in ('user', 'agent')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  client_id text,
  created_at timestamptz not null default now()
);
create unique index agent_messages_client_uidx on agent_messages (user_id, client_id) where client_id is not null;
create table agent_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  message_id uuid references agent_messages(id) on delete cascade,
  filename text not null,
  bytes integer not null,
  mime text not null default 'application/pdf',
  blob_path text not null,
  extraction_status text not null default 'pending' check (extraction_status in ('pending','ok','empty','failed')),
  extracted_text text,
  created_at timestamptz not null default now()
);
create index agent_attachments_message_idx on agent_attachments (message_id);
create index agent_attachments_user_idx on agent_attachments (user_id, created_at desc);
create unique index agent_attachments_message_uidx on agent_attachments (message_id) where message_id is not null;
create table agent_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  what_changes text not null default '' check (char_length(what_changes) <= 1000),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done', 'deferred', 'rejected')),
  reason text not null default '' check (char_length(reason) <= 500),
  link_target text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  done_at timestamptz
);
`;

// Assinatura de colunas (nome, tipo, nullabilidade, default) para comparar
// o schema restaurado com o public.
export const COLUMN_QUERY = `
  select table_name, column_name, data_type, is_nullable, column_default, ordinal_position
  from information_schema.columns
  where table_schema = $1 and table_name = any($2::text[])
  order by table_name, ordinal_position
`;

export const SEQUENCE_FIX = `
  select setval(
    pg_get_serial_sequence('login_attempts', 'id'),
    coalesce((select max(id) from login_attempts), 1),
    exists (select 1 from login_attempts)
  )
`;

// Defaults de sequence aparecem como 'public.x_seq' ou 'x_seq' conforme o
// search_path; a comparação ignora o prefixo do schema.
export function columnSignature(rows, schema) {
  const strip = (value) => String(value ?? "").split(`${schema}.`).join("").split("public.").join("");
  return rows
    .map((r) => `${r.table_name}.${r.column_name}:${r.data_type}:${r.is_nullable}:${strip(r.column_default)}`)
    .join("\n");
}
