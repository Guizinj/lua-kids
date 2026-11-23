-- Conferência de leitura da versão e da estrutura aplicadas no desenvolvimento.
-- Consulta histórica da primeira etapa, antes da tabela de endereços.
-- Para o estado com as duas tabelas, usar depois_dos_enderecos_online.sql.
-- Não consulta nomes, telefones ou outros dados pessoais de clientes.
-- O histórico e os metadados complementam os testes de permissão pela API.

select
    (
        select count(*) = 1 from supabase_migrations.schema_migrations
        where version = '20261119000000'
    ) as versao_registrada_uma_vez,
    (
        select count(*) = 1 from supabase_migrations.schema_migrations
    ) as apenas_primeira_migracao,
    (
        select count(*) = 0 from public.perfis_clientes
    ) as ficha_sem_registros,
    (
        select array_agg(column_name::text order by ordinal_position) = array['id', 'nome', 'criado_em']
        from information_schema.columns
        where table_schema = 'public' and table_name = 'perfis_clientes'
    ) as apenas_colunas_previstas,
    (
        select count(*) = 1 from pg_class as tabela
        join pg_namespace as esquema on esquema.oid = tabela.relnamespace
        where esquema.nspname = 'public' and tabela.relkind in ('r', 'p')
    ) as apenas_uma_tabela_publica;
