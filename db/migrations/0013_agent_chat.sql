-- Prumo · canal "Fale com o Prumo": conversa (chat) e quadro de pedidos.
-- Aditiva: não altera dados de estudo e não promove ninguém.
-- Aplicar com: node --env-file=.env.local db/migrate.mjs

create table if not exists public.agent_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  author text not null check (author in ('user', 'agent')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  client_id text,
  created_at timestamptz not null default now()
);
create unique index if not exists agent_messages_client_uidx
  on public.agent_messages (user_id, client_id) where client_id is not null;
create index if not exists agent_messages_user_created_idx
  on public.agent_messages (user_id, created_at desc);

create table if not exists public.agent_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  what_changes text not null default '' check (char_length(what_changes) <= 1000),
  status text not null default 'todo'
    check (status in ('todo', 'doing', 'done', 'deferred', 'rejected')),
  reason text not null default '' check (char_length(reason) <= 500),
  link_target text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists agent_requests_user_status_idx
  on public.agent_requests (user_id, status, updated_at desc);

alter table public.users
  add column if not exists role text not null default 'user'
    check (role in ('user', 'admin'));
