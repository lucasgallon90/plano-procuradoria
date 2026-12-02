-- Prumo · rollback da 0014 (histórico de andamento dos pedidos).
-- Bloqueia se houver observações de andamento, para não apagar histórico por acidente.

do $$
declare n int;
begin
  if to_regclass('public.agent_request_updates') is not null then
    execute 'select count(*) from public.agent_request_updates' into n;
    if n > 2 then
      raise exception 'rollback bloqueado: ha % atualizacoes de andamento', n;
    end if;
  end if;
end $$;

drop table if exists public.agent_request_updates;
delete from public.schema_migrations where version = '0014_agent_request_updates.sql';
