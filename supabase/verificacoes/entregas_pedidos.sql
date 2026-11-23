-- Metadados não substituem testes diretos com visitante, A, B e administrador.
select
 (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.entregas_pedidos'::regclass) as entrega_com_rls_forcado,
 (select relrowsecurity and relforcerowsecurity from pg_class where oid='privado.alteracoes_entregas_pedidos'::regclass) as trilha_com_rls_forcado,
 has_table_privilege('authenticated','public.entregas_pedidos','SELECT') as conta_pode_consultar,
 not has_table_privilege('anon','public.entregas_pedidos','SELECT,INSERT,UPDATE,DELETE') as visitante_sem_acesso,
 not has_table_privilege('authenticated','public.entregas_pedidos','INSERT,UPDATE,DELETE,TRUNCATE') as conta_sem_escrita_direta,
 not has_table_privilege('service_role','public.entregas_pedidos','INSERT,UPDATE,DELETE,TRUNCATE') as operador_api_sem_escrita_direta,
 not has_table_privilege('authenticated','privado.alteracoes_entregas_pedidos','SELECT,INSERT,UPDATE,DELETE') as trilha_privada,
 not has_table_privilege('service_role','privado.alteracoes_entregas_pedidos','SELECT,INSERT,UPDATE,DELETE') as trilha_sem_operador_api,
 not has_schema_privilege('authenticated','privado','USAGE') as schema_privado_fechado,
 (select count(*)=1 from pg_policy where polrelid='public.entregas_pedidos'::regclass and polcmd='r') as somente_politica_leitura,
 (select pg_get_expr(polqual,polrelid) like '%consultar_sessao_comprovante%' from pg_policy where polrelid='public.entregas_pedidos'::regclass) as leitura_exige_sessao_ativa,
 (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid='public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid)'::regprocedure) as operacao_com_caminho_fixo,
 has_function_privilege('authenticated','public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid)','EXECUTE') as sessao_chama_operacao_validada,
 not has_function_privilege('anon','public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid)','EXECUTE') as visitante_sem_operacao,
 not exists(select 1 from pg_proc p,aclexplode(p.proacl) a where p.oid='public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid)'::regprocedure and a.grantee=0) as sem_execute_publico,
 (select count(*)=1 from pg_constraint where conrelid='public.entregas_pedidos'::regclass and contype='p') as entrega_unica_por_pedido,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261123000000') as migracao_unica;
