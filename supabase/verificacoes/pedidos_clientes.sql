-- Leitura de metadados; complementa a API e a validação concorrente da criação.
select
    (select bool_and(relrowsecurity and relforcerowsecurity) from pg_class where oid in
        ('public.pedidos_clientes'::regclass,'public.itens_pedidos_clientes'::regclass)) as rls_forcado_nas_duas_tabelas,
    not has_table_privilege('anon','public.pedidos_clientes','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        and not has_table_privilege('anon','public.itens_pedidos_clientes','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as visitante_sem_concessoes,
    not exists(select 1 from pg_class c,aclexplode(c.relacl) a where c.oid in
        ('public.pedidos_clientes'::regclass,'public.itens_pedidos_clientes'::regclass) and a.grantee=0) as publico_sem_concessoes,
    has_table_privilege('authenticated','public.pedidos_clientes','SELECT')
        and has_table_privilege('authenticated','public.itens_pedidos_clientes','SELECT') as cliente_pode_consultar,
    not has_table_privilege('authenticated','public.pedidos_clientes','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        and not has_table_privilege('authenticated','public.itens_pedidos_clientes','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as cliente_sem_escrita_direta,
    not has_any_column_privilege('authenticated','public.pedidos_clientes','INSERT,UPDATE')
        and not has_any_column_privilege('authenticated','public.itens_pedidos_clientes','INSERT,UPDATE') as colunas_sem_escrita_direta,
    not has_sequence_privilege('authenticated','public.pedidos_clientes_numero_seq','USAGE,SELECT,UPDATE')
        and not has_sequence_privilege('anon','public.pedidos_clientes_numero_seq','USAGE,SELECT,UPDATE') as sequencia_nao_exposta,
    (select count(*)=2 and bool_and(polcmd='r') from pg_policy where polrelid in
        ('public.pedidos_clientes'::regclass,'public.itens_pedidos_clientes'::regclass)) as somente_duas_politicas_leitura,
    has_function_privilege('authenticated','public.registrar_pedido(uuid,uuid,jsonb,jsonb)','EXECUTE') as cliente_pode_chamar_operacao,
    not has_function_privilege('anon','public.registrar_pedido(uuid,uuid,jsonb,jsonb)','EXECUTE') as visitante_sem_operacao,
    not exists(select 1 from pg_proc p,aclexplode(p.proacl) a
        where p.oid='public.registrar_pedido(uuid,uuid,jsonb,jsonb)'::regprocedure and a.grantee=0) as publico_sem_operacao,
    (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
        where oid='public.registrar_pedido(uuid,uuid,jsonb,jsonb)'::regprocedure) as operacao_privilegiada_com_caminho_fixo,
    (select count(*)=1 from pg_constraint where conrelid='public.pedidos_clientes'::regclass
        and contype='u' and pg_get_constraintdef(oid)='UNIQUE (cliente_id, solicitacao_id)') as repeticao_unica_por_cliente,
    (select count(*)=1 from pg_constraint where conrelid='public.itens_pedidos_clientes'::regclass
        and contype='p' and pg_get_constraintdef(oid)='PRIMARY KEY (pedido_id, produto_id)') as modelo_unico_por_pedido,
    (select count(*)=0 from pg_constraint where conrelid='public.itens_pedidos_clientes'::regclass
        and contype='f' and confrelid='public.produtos'::regclass) as historico_independente_do_catalogo,
    (select count(*)=2 and bool_and(attgenerated='s') from pg_attribute where attrelid='public.itens_pedidos_clientes'::regclass
        and attname in ('subtotal_centavos','unidades_total')) as totais_dos_itens_gerados,
    (select count(*)=1 from supabase_migrations.schema_migrations where version='20261120000000') as migracao_registrada_uma_vez;
