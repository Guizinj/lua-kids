-- Conferência de leitura após a migração de endereço no desenvolvimento online.
select
    (select count(*) = 1 from supabase_migrations.schema_migrations
        where version = '20261119000100') as versao_endereco_unica,
    (select count(*) = 1 from supabase_migrations.schema_migrations
        where version = '20261119000000') as versao_perfil_preservada,
    (select count(*) = 2 from supabase_migrations.schema_migrations) as duas_versoes,
    (select count(*) = 0 from public.enderecos_clientes) as enderecos_sem_registros,
    (
        select array_agg(column_name::text order by ordinal_position) =
            array['cliente_id', 'cep', 'cidade', 'uf', 'bairro', 'logradouro', 'numero', 'complemento', 'criado_em']
        from information_schema.columns
        where table_schema = 'public' and table_name = 'enderecos_clientes'
    ) as apenas_colunas_previstas,
    (
        select count(*) = 2 from pg_class as tabela
        join pg_namespace as esquema on esquema.oid = tabela.relnamespace
        where esquema.nspname = 'public' and tabela.relkind in ('r', 'p')
    ) as apenas_duas_tabelas_publicas,
    (select count(*) from public.perfis_clientes) as quantidade_perfis;
