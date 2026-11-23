-- Somente metadados e contagem, antes da migração de endereço no desenvolvimento.
-- Não consulta dados pessoais nem modifica tabelas, registros ou permissões.
select
    to_regclass('public.perfis_clientes') is not null as ficha_existe,
    to_regclass('public.enderecos_clientes') is not null as endereco_ja_existe,
    array(select version from supabase_migrations.schema_migrations order by version) as versoes_aplicadas,
    (select count(*) from public.perfis_clientes) as quantidade_perfis;
