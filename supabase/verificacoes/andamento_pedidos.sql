-- Metadados não substituem os testes diretos de autorização/transição/concorrência.
select
 (select relrowsecurity and relforcerowsecurity from pg_class where oid='privado.andamentos_pedidos'::regclass) as trilha_com_rls_forcado,
 not has_schema_privilege('authenticated','privado','USAGE') and not has_schema_privilege('anon','privado','USAGE') as schema_privado_restrito,
 not has_table_privilege('authenticated','privado.andamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as cliente_sem_trilha_direta,
 not has_table_privilege('anon','privado.andamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as visitante_sem_trilha_direta,
 not has_table_privilege('service_role','privado.andamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as operador_api_sem_edicao_direta_da_trilha,
 not exists(select 1 from pg_class c,aclexplode(c.relacl) a where c.oid='privado.andamentos_pedidos'::regclass and a.grantee=0) as trilha_sem_concessao_publica,
 (select count(*)=0 from pg_policy where polrelid='privado.andamentos_pedidos'::regclass) as trilha_sem_politica_direta,
 has_function_privilege('authenticated','public.avancar_pedido(uuid,uuid,text)','EXECUTE') as sessao_chama_operacao_validada,
 not has_function_privilege('anon','public.avancar_pedido(uuid,uuid,text)','EXECUTE') as visitante_sem_operacao,
 not exists(select 1 from pg_proc p,aclexplode(p.proacl) a where p.oid='public.avancar_pedido(uuid,uuid,text)'::regprocedure and a.grantee=0) as operacao_sem_execute_publico,
 (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid='public.avancar_pedido(uuid,uuid,text)'::regprocedure) as operacao_com_caminho_fixo,
 (select count(*)=1 from pg_constraint where conrelid='privado.andamentos_pedidos'::regclass and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (pedido_id, status)') as evento_unico_por_etapa,
 (select count(*)=1 from pg_constraint where conrelid='public.pedidos_clientes'::regclass and conname='andamento_coerente') as coerencia_das_datas_e_etapas,
 (select count(*)=3 from pg_attribute where attrelid='public.pedidos_clientes'::regclass and attname in ('preparando_em','enviado_em','entregue_em') and not attisdropped) as datas_historicas_disponiveis,
 not has_any_column_privilege('authenticated','public.pedidos_clientes','UPDATE') and not has_any_column_privilege('authenticated','public.produtos','UPDATE') as escrita_direta_de_status_e_estoque_negada,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261120000300') as migracao_unica;
