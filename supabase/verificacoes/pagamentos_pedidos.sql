-- Auditoria de permissões; os testes reais cobrem sessão, concorrência e transições.
select
 (select relrowsecurity and relforcerowsecurity from pg_class where oid='privado.alteracoes_pagamentos_pedidos'::regclass) as trilha_com_rls_forcado,
 not has_table_privilege('anon','privado.alteracoes_pagamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as visitante_sem_trilha,
 not has_table_privilege('authenticated','privado.alteracoes_pagamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as sessao_sem_trilha_direta,
 not has_table_privilege('service_role','privado.alteracoes_pagamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as operador_api_sem_trilha_direta,
 not has_any_column_privilege('authenticated','public.pedidos_clientes','UPDATE') as pagamento_sem_update_direto,
 has_function_privilege('authenticated','public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text)','EXECUTE') as sessao_chama_operacao_validada,
 not has_function_privilege('anon','public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text)','EXECUTE') as visitante_sem_operacao,
 (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid='public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text)'::regprocedure) as operacao_com_caminho_fixo,
 not exists(select 1 from pg_publication_tables where schemaname='privado' or tablename in ('pedidos_clientes','alteracoes_pagamentos_pedidos')) as dados_de_pagamento_fora_da_publicacao,
 (select count(*)=1 from pg_constraint where conrelid='public.pedidos_clientes'::regclass and conname='pagamento_coerente') as estado_e_data_coerentes,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261205000000') as migracao_local_unica;
