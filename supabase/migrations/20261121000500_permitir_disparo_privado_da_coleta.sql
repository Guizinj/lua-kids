-- Após retirar PUBLIC, o operador que executa o Cron precisa poder enfileirar HTTP.
-- Preparar como proprietário da extensão quando necessário; nunca conceder aos clientes.
grant insert on net.http_request_queue to postgres;
grant usage,select on all sequences in schema net to postgres;
do $$ begin
    if not has_table_privilege('postgres','net.http_request_queue','INSERT')
        or has_table_privilege('authenticated','net.http_request_queue','SELECT,INSERT,UPDATE,DELETE')
        or has_table_privilege('anon','net.http_request_queue','SELECT,INSERT,UPDATE,DELETE') then
        raise exception 'Conferir com o proprietário da extensão as permissões privadas de disparo.';
    end if;
end $$;
