-- Conferência de leitura antes da primeira migração no desenvolvimento online.
-- Executar no SQL Editor do projeto emzmtlpibcripzhzgrgx.
-- Consulta apenas metadados: não cria tabelas, lê clientes ou altera permissões.
-- O resultado não comprova isolamento por RLS nem registra uma migração.

select
    to_regclass('auth.users') is not null as auth_disponivel,
    to_regclass('public.perfis_clientes') is not null as ficha_ja_existe,
    to_regclass('supabase_migrations.schema_migrations') is not null as historico_existe,
    (
        select coalesce(string_agg(tabela.relname, ', ' order by tabela.relname), '(nenhuma)')
        from pg_class as tabela
        join pg_namespace as esquema on esquema.oid = tabela.relnamespace
        where esquema.nspname = 'public' and tabela.relkind in ('r', 'p')
    ) as tabelas_publicas;
