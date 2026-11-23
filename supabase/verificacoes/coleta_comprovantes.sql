-- Complementar às chamadas diretas de API e aos testes reais de Storage/Cron.
select
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261121000300') migracao_unica,
 (select count(*)=3 from supabase_migrations.schema_migrations where version in ('20261121000400','20261121000500','20261121000600')) correcoes_de_concessoes_registradas,
 has_table_privilege('postgres','net.http_request_queue','INSERT') and not has_table_privilege('authenticated','net.http_request_queue','INSERT') disparo_privado_do_operador,
 has_table_privilege('postgres','net.http_request_queue','DELETE') and has_table_privilege('postgres','net._http_response','INSERT') trabalhador_http_operante,
 (select count(*)=2 and bool_and(relrowsecurity and relforcerowsecurity) from pg_class
   where oid in ('privado.configuracao_coleta_comprovantes'::regclass,'privado.execucoes_coleta_comprovantes'::regclass)) tabelas_com_rls_forcado,
 not has_table_privilege('authenticated','privado.configuracao_coleta_comprovantes','SELECT,INSERT,UPDATE,DELETE') configuracao_privada,
 not has_table_privilege('service_role','privado.configuracao_coleta_comprovantes','SELECT,INSERT,UPDATE,DELETE') servidor_sem_escrita_direta,
 not has_table_privilege('authenticated','privado.execucoes_coleta_comprovantes','SELECT,INSERT,UPDATE,DELETE') historico_privado,
 not has_table_privilege('authenticated','vault.decrypted_secrets','SELECT') segredo_fora_dos_clientes,
 not has_table_privilege('service_role','vault.decrypted_secrets','SELECT') segredo_somente_por_funcao,
 not has_table_privilege('authenticated','net.http_request_queue','SELECT') cabecalhos_privados,
 not has_table_privilege('authenticated','net._http_response','SELECT') respostas_http_privadas,
 not has_table_privilege('authenticated','cron.job','SELECT,INSERT,UPDATE,DELETE') agendamento_privado,
 (select count(*)=1 and bool_and(schedule='*/15 * * * *' and command='select privado.disparar_coleta_comprovantes();')
   from cron.job where jobname='lua-kids-limpar-comprovantes') cron_unico_sem_segredo,
 (select count(*)=3 and bool_and(p.prosecdef and p.proconfig @> array['search_path=""']
   and not has_function_privilege('authenticated',p.oid,'EXECUTE') and not has_function_privilege('anon',p.oid,'EXECUTE'))
   from pg_proc p where oid in ('public.iniciar_coleta_comprovantes(text,uuid)'::regprocedure,
   'public.finalizar_coleta_comprovantes(uuid,boolean,integer)'::regprocedure,'privado.disparar_coleta_comprovantes()'::regprocedure)) funcoes_com_caminho_fixo_e_restritas,
 has_function_privilege('service_role','public.iniciar_coleta_comprovantes(text,uuid)','EXECUTE') servidor_inicia,
 has_function_privilege('service_role','public.finalizar_coleta_comprovantes(uuid,boolean,integer)','EXECUTE') servidor_confere_resultado,
 not has_function_privilege('service_role','privado.disparar_coleta_comprovantes()','EXECUTE') disparo_so_operador,
 (select prosrc like '%for update of o skip locked%' and prosrc like '%o.limpo_em is null or exists%'
   and prosrc like '%not exists(select 1 from storage.objects%' from pg_proc
   where oid='public.limpar_comprovantes(uuid[])'::regprocedure) coleta_serializada_e_reconfere_arquivo;
