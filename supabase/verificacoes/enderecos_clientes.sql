-- Auditoria de leitura como operador do banco; todos os indicadores devem ser true.
-- Complementa a API A/B, sem substituí-la.
select
    relrowsecurity as rls_habilitado,
    relforcerowsecurity as rls_forcado,
    not has_table_privilege('anon', oid,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as visitante_sem_concessoes,
    not exists (select 1 from aclexplode(relacl) where grantee = 0) as publico_sem_concessoes,
    has_table_privilege('authenticated', oid, 'SELECT') as cliente_pode_consultar,
    not has_table_privilege('authenticated', oid,
        'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as cliente_sem_escrita_irrestrita,
    has_column_privilege('authenticated', oid, 'cliente_id', 'INSERT') as cliente_pode_inserir_identidade,
    not has_column_privilege('authenticated', oid, 'cliente_id', 'UPDATE') as identidade_imutavel,
    not has_column_privilege('authenticated', oid, 'criado_em', 'INSERT') as data_gerada_no_banco,
    not has_column_privilege('authenticated', oid, 'criado_em', 'UPDATE') as data_imutavel,
    (
        select bool_and(
            has_column_privilege('authenticated', pg_class.oid, campo, 'INSERT')
            and has_column_privilege('authenticated', pg_class.oid, campo, 'UPDATE')
        )
        from unnest(array['cep', 'cidade', 'uf', 'bairro', 'logradouro', 'numero', 'complemento']) as campo
    ) as campos_endereco_editaveis,
    (select count(*) = 3 from pg_policies where schemaname = 'public'
        and tablename = 'enderecos_clientes') as tres_politicas,
    (select count(*) = 1 from supabase_migrations.schema_migrations
        where version = '20261119000100') as versao_registrada_uma_vez
from pg_class
where oid = 'public.enderecos_clientes'::regclass;
