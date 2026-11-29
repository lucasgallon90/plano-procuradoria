-- Prumo · rollback da 0013 (canal "Fale com o Prumo").
-- Testado em banco descartável. NÃO fica em migrations/ para não rodar sozinho.
-- Bloqueia se já houver conversa ou pedidos, para não apagar nada por acidente.

do $$
declare
  n int;
begin
  if to_regclass('public.agent_messages') is not null then
    execute 'select count(*) from public.agent_messages' into n;
    if n > 0 then
      raise exception 'rollback bloqueado: ha % mensagens no canal', n;
    end if;
  end if;
  if to_regclass('public.agent_requests') is not null then
    execute 'select count(*) from public.agent_requests' into n;
    if n > 0 then
      raise exception 'rollback bloqueado: ha % pedidos no quadro', n;
    end if;
  end if;
end $$;

drop table if exists public.agent_messages;
drop table if exists public.agent_requests;
alter table public.users drop column if exists role;

delete from public.schema_migrations where version = '0013_agent_chat.sql';
