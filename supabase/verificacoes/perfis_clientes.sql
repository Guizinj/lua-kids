-- Consulta de leitura: todas as colunas devem retornar true.
-- Complementa os testes da API; roda pela CLI local como operador do banco.
select
    relrowsecurity as rls_habilitado,
    relforcerowsecurity as rls_forcado,
    not has_table_privilege('anon', oid,
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as visitante_sem_concessoes,
    not exists (
        select 1 from aclexplode(relacl) where grantee = 0
    ) as publico_sem_concessoes,
    has_table_privilege('authenticated', oid, 'SELECT') as cliente_pode_consultar,
    not has_table_privilege('authenticated', oid,
        'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as cliente_sem_escrita_irrestrita,
    has_column_privilege('authenticated', oid, 'id', 'INSERT') as cliente_pode_inserir_id,
    has_column_privilege('authenticated', oid, 'nome', 'INSERT') as cliente_pode_inserir_nome,
    has_column_privilege('authenticated', oid, 'nome', 'UPDATE') as cliente_pode_atualizar_nome,
    not has_column_privilege('authenticated', oid, 'id', 'UPDATE') as identidade_imutavel,
    not has_column_privilege('authenticated', oid, 'criado_em', 'INSERT') as data_gerada_no_banco,
    not has_column_privilege('authenticated', oid, 'criado_em', 'UPDATE') as data_imutavel,
    (select count(*) = 3 from pg_policies
        where schemaname = 'public' and tablename = 'perfis_clientes') as tres_politicas
from pg_class
where oid = 'public.perfis_clientes'::regclass;
