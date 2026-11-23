-- As extensões pertencem a supabase_admin. Preparação pelo dono da extensão pode ser
-- necessária antes da CLI: REVOKE por outro grantor pode apenas emitir aviso e não mudar ACL.
-- Reaplicação é idempotente; o bloco final impede registrar proteção inefetiva no histórico.
revoke all on net.http_request_queue,net._http_response from public,anon,authenticated,service_role;
revoke all on all tables in schema cron from public,anon,authenticated,service_role;
revoke all on vault.secrets,vault.decrypted_secrets from public,anon,authenticated,service_role;

-- O operador postgres precisa monitorar/configurar a tarefa; a função não usa papéis do cliente.
-- Essas concessões já fazem parte do ambiente Supabase observado; preservá-las explicitamente.
grant select on net.http_request_queue,net._http_response to postgres;
grant select on cron.job,cron.job_run_details to postgres;

do $$ begin
    if has_table_privilege('authenticated','net.http_request_queue','SELECT')
        or has_table_privilege('anon','net.http_request_queue','SELECT')
        or has_table_privilege('authenticated','net._http_response','SELECT')
        or has_table_privilege('authenticated','cron.job','SELECT')
        or has_table_privilege('service_role','vault.decrypted_secrets','SELECT') then
        raise exception 'Concessões das extensões precisam ser restringidas pelo proprietário antes de continuar. Não marcar a proteção como verificada.';
    end if;
end $$;
