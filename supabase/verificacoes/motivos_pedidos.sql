select
 to_regprocedure('public.cancelar_pedido(uuid,uuid)') is null as cancelamento_sem_motivo_removido,
 has_function_privilege('authenticated','public.cancelar_pedido(uuid,uuid,text)','EXECUTE') as sessao_chama_cancelamento_validado,
 not has_function_privilege('anon','public.cancelar_pedido(uuid,uuid,text)','EXECUTE') as visitante_sem_cancelamento,
 (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid='public.cancelar_pedido(uuid,uuid,text)'::regprocedure) as cancelamento_com_caminho_fixo,
 not has_any_column_privilege('authenticated','public.pedidos_clientes','UPDATE') as motivos_sem_escrita_direta,
 not has_table_privilege('authenticated','privado.cancelamentos_pedidos','SELECT,INSERT,UPDATE,DELETE') as cancelamento_privado_protegido,
 not has_table_privilege('authenticated','privado.alteracoes_pagamentos_pedidos','SELECT,INSERT,UPDATE,DELETE') as pagamento_privado_protegido,
 (select count(*)=2 from pg_constraint where conrelid='public.pedidos_clientes'::regclass and conname in ('correcao_publica_coerente','cancelamento_motivo_publico_valido')) as motivos_publicos_coerentes,
 not exists(select 1 from pg_publication_tables where tablename in ('pedidos_clientes','cancelamentos_pedidos','alteracoes_pagamentos_pedidos')) as motivos_fora_do_realtime_publicado,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261205000100') as migracao_adicional_unica;
