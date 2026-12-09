-- Prumo · anexos de PDF no chat "Fale com o Prumo".
-- Aditiva: um anexo por mensagem, binário no Blob privado, texto extraído no banco.
-- Aplicar com: node --env-file=.env.local db/migrate.mjs

create table if not exists public.agent_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  message_id uuid references public.agent_messages(id) on delete cascade,
  filename text not null,
  bytes integer not null,
  mime text not null default 'application/pdf',
  blob_path text not null,
  extraction_status text not null default 'pending'
    check (extraction_status in ('pending','ok','empty','failed')),
  extracted_text text,
  created_at timestamptz not null default now()
);
create index if not exists agent_attachments_message_idx
  on public.agent_attachments (message_id);
create index if not exists agent_attachments_user_idx
  on public.agent_attachments (user_id, created_at desc);
create unique index if not exists agent_attachments_message_uidx
  on public.agent_attachments (message_id) where message_id is not null;
