-- Metadados somente leitura; chamadas API e concorrência são verificadas separadamente.
select
 (select bool_and(relrowsecurity and relforcerowsecurity) from pg_class where oid in ('privado.administradores'::regclass,'privado.reservas_pedidos'::regclass)) as tabelas_privadas_com_rls_forcado,
 not has_schema_privilege('authenticated','privado','USAGE') and not has_schema_privilege('anon','privado','USAGE') as schema_nao_concedido,
 not has_table_privilege('authenticated','privado.administradores','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') and not has_table_privilege('anon','privado.administradores','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as papeis_sem_acesso_a_concessoes,
 not has_table_privilege('authenticated','privado.reservas_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') and not has_table_privilege('anon','privado.reservas_pedidos','SELECT,INSERT,UPDATE,DELETE,TRUNCATE') as reservas_sem_acesso_direto,
 not exists(select 1 from pg_class c,aclexplode(c.relacl) a where c.oid in ('privado.administradores'::regclass,'privado.reservas_pedidos'::regclass) and a.grantee=0) as tabelas_sem_public,
 (select count(*)=0 from pg_policy where polrelid in ('privado.administradores'::regclass,'privado.reservas_pedidos'::regclass)) as sem_politicas_de_escrita_privada,
 (select count(*)=2 and bool_and(prosecdef and proconfig @> array['search_path=""']) from pg_proc where oid in ('public.consultar_acesso_administrativo()'::regprocedure,'public.confirmar_pedido(uuid,uuid)'::regprocedure)) as funcoes_com_caminho_fixo,
 has_function_privilege('authenticated','public.confirmar_pedido(uuid,uuid)','EXECUTE') and has_function_privilege('authenticated','public.consultar_acesso_administrativo()','EXECUTE') as funcoes_executaveis_com_sessao,
 not has_function_privilege('anon','public.confirmar_pedido(uuid,uuid)','EXECUTE') and not has_function_privilege('anon','public.consultar_acesso_administrativo()','EXECUTE') as funcoes_negadas_ao_visitante,
 not exists(select 1 from pg_proc p,aclexplode(p.proacl) a where p.oid in ('public.consultar_acesso_administrativo()'::regprocedure,'public.confirmar_pedido(uuid,uuid)'::regprocedure) and a.grantee=0) as funcoes_sem_public,
 not has_table_privilege('authenticated','public.produtos','UPDATE,INSERT,DELETE') and not has_table_privilege('authenticated','public.pedidos_clientes','UPDATE,INSERT,DELETE') as sem_escrita_direta_estoque_pedidos,
 (select count(*)=1 from pg_constraint where conrelid='privado.reservas_pedidos'::regclass and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (pedido_id, produto_id)') as reserva_unica_por_item,
 (select count(*)=1 from pg_constraint where conrelid='public.pedidos_clientes'::regclass and conname='confirmacao_coerente') as confirmacao_coerente,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261120000100') as migracao_unica;
