-- Auditoria de leitura como operador; complementa os testes diretos da API A/B.
select
    relrowsecurity as rls_habilitado,
    relforcerowsecurity as rls_forcado,
    not has_table_privilege('anon', oid,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as visitante_sem_concessoes,
    not exists (select 1 from aclexplode(relacl) where grantee = 0) as publico_sem_concessoes,
    has_table_privilege('authenticated', oid, 'SELECT') as cliente_pode_consultar,
    has_table_privilege('authenticated', oid, 'DELETE') as cliente_pode_remover,
    not has_table_privilege('authenticated', oid,
        'INSERT,UPDATE,TRUNCATE,REFERENCES,TRIGGER') as cliente_sem_escrita_irrestrita,
    has_column_privilege('authenticated', oid, 'cliente_id', 'INSERT') as cliente_pode_inserir_identidade,
    has_column_privilege('authenticated', oid, 'produto_id', 'INSERT') as cliente_pode_inserir_produto,
    not has_column_privilege('authenticated', oid, 'criado_em', 'INSERT') as data_gerada_no_banco,
    not exists (
        select 1 from pg_attribute a where a.attrelid = pg_class.oid and a.attnum > 0 and not a.attisdropped
        and has_column_privilege('authenticated', pg_class.oid, a.attname, 'UPDATE')
    ) as colunas_sem_atualizacao,
    (select count(*) = 3 from pg_policies where schemaname = 'public'
        and tablename = 'favoritos_clientes') as tres_politicas,
    (select count(*) = 1 from pg_constraint where conrelid = pg_class.oid and contype = 'p'
        and pg_get_constraintdef(oid) = 'PRIMARY KEY (cliente_id, produto_id)') as favorito_unico_por_conta,
    (select count(*) = 2 from pg_constraint where conrelid = pg_class.oid and contype = 'f'
        and confdeltype = 'c') as referencias_com_exclusao_em_cascata,
    (select count(*) = 1 from supabase_migrations.schema_migrations
        where version = '20261119000500') as versao_registrada_uma_vez
from pg_class
where oid = 'public.favoritos_clientes'::regclass;
