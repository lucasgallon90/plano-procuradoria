-- Prumo · histórico de andamento dos pedidos do canal.
-- Aditiva: cada mudança de status ou observação vira uma linha com data/hora.
-- Aplicar com: node --env-file=.env.local db/migrate.mjs

create table if not exists public.agent_request_updates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.agent_requests(id) on delete cascade,
  status text not null check (status in ('todo', 'doing', 'done', 'deferred', 'rejected')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists agent_request_updates_request_idx
  on public.agent_request_updates (request_id, created_at);

-- Backfill dos pedidos existentes: criação e, quando houve, o estado atual.
insert into public.agent_request_updates (request_id, status, note, created_at)
select r.id, 'todo', 'Pedido criado', r.created_at
from public.agent_requests r
where not exists (select 1 from public.agent_request_updates u where u.request_id = r.id);

insert into public.agent_request_updates (request_id, status, note, created_at)
select r.id, r.status, '', r.updated_at
from public.agent_requests r
where r.updated_at > r.created_at + interval '1 second'
  and not exists (
    select 1 from public.agent_request_updates u
    where u.request_id = r.id and u.created_at = r.updated_at
  );
