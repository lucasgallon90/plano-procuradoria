-- Prumo · garante um único registro por objeto no Blob (upload direto do PDF).
-- Aditiva e idempotente. Aplicar com: node --env-file=.env.local db/migrate.mjs

create unique index if not exists agent_attachments_blob_uidx
  on public.agent_attachments (blob_path);
