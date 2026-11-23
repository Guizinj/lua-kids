-- No ambiente local observado pg_net.username=postgres. Além de enfileirar, o
-- trabalhador precisa consumir pedidos e gravar/expirar respostas após retirar PUBLIC.
grant select,insert,delete on net.http_request_queue,net._http_response to postgres;
do $$ begin
    if not has_table_privilege('postgres','net.http_request_queue','DELETE')
        or not has_table_privilege('postgres','net._http_response','INSERT')
        or has_table_privilege('authenticated','net.http_request_queue','SELECT,INSERT,DELETE')
        or has_table_privilege('anon','net._http_response','SELECT,INSERT,DELETE') then
        raise exception 'Conferir com o proprietário da extensão as permissões do trabalhador HTTP.';
    end if;
end $$;
