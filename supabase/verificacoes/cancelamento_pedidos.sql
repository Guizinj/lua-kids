-- Somente metadados. A devolução e a concorrência exigem chamadas reais à API.
with alvo as (select coalesce(to_regprocedure('public.cancelar_pedido(uuid,uuid,text)'),to_regprocedure('public.cancelar_pedido(uuid,uuid)')) as operacao)
select
 (select relrowsecurity and relforcerowsecurity from pg_class where oid='privado.cancelamentos_pedidos'::regclass) as cancelamentos_com_rls_forcado,
 not has_schema_privilege('authenticated','privado','USAGE') and not has_schema_privilege('anon','privado','USAGE') as schema_privado_nao_exposto,
 not has_table_privilege('authenticated','privado.cancelamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') and not has_table_privilege('anon','privado.cancelamentos_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as clientes_sem_acesso_direto_ao_registro,
 not has_any_column_privilege('authenticated','privado.reservas_pedidos','INSERT,UPDATE') as cliente_nao_escreve_devolucao,
 not exists(select 1 from pg_class c,aclexplode(c.relacl) a where c.oid='privado.cancelamentos_pedidos'::regclass and a.grantee=0) as registro_sem_concessao_publica,
 (select count(*)=0 from pg_policy where polrelid='privado.cancelamentos_pedidos'::regclass) as registro_sem_politicas_diretas,
 has_function_privilege('authenticated',(select operacao from alvo),'EXECUTE') as sessao_pode_chamar_operacao_validada,
 not has_function_privilege('anon',(select operacao from alvo),'EXECUTE') as visitante_sem_operacao,
 not exists(select 1 from pg_proc p,aclexplode(p.proacl) a where p.oid=(select operacao from alvo) and a.grantee=0) as funcao_sem_execute_publico,
 (select prosecdef and proconfig @> array['search_path=""'] from pg_proc where oid=(select operacao from alvo)) as funcao_com_caminho_fixo,
 (select count(*)=1 from pg_constraint where conrelid='privado.cancelamentos_pedidos'::regclass and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (pedido_id)') as cancelamento_unico_por_pedido,
 (select count(*)=1 from pg_constraint where conrelid='public.pedidos_clientes'::regclass and conname='cancelamento_coerente') as status_data_reserva_coerentes,
 (select count(*)=1 from pg_constraint where conrelid='privado.reservas_pedidos'::regclass and conname='devolucao_coerente') as devolucao_data_autor_coerentes,
 (select count(*)=2 from pg_attribute where attrelid='privado.reservas_pedidos'::regclass and attname in ('devolvido_em','devolvido_por') and not attisdropped) as reserva_conserva_dados_da_devolucao,
 not has_any_column_privilege('authenticated','public.pedidos_clientes','UPDATE') and not has_any_column_privilege('authenticated','public.produtos','UPDATE') as sem_edicao_direta_status_estoque,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261120000200') as migracao_unica;
