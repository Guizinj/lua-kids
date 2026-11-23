-- Somente leitura: metadados/permissões, sem dados de clientes ou credenciais.
select
    (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.produtos'::regclass) as produtos_rls_forcado,
    (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.fotos_produtos'::regclass) as fotos_rls_forcado,
    has_table_privilege('anon','public.produtos','SELECT') and has_table_privilege('authenticated','public.produtos','SELECT') as leitura_catalogo_concedida,
    has_table_privilege('anon','public.fotos_produtos','SELECT') and has_table_privilege('authenticated','public.fotos_produtos','SELECT') as leitura_fotos_concedida,
    not has_table_privilege('anon','public.produtos','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
        and not has_table_privilege('authenticated','public.produtos','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
        and not has_any_column_privilege('anon','public.produtos','INSERT,UPDATE')
        and not has_any_column_privilege('authenticated','public.produtos','INSERT,UPDATE') as clientes_sem_escrita_produtos,
    not has_table_privilege('anon','public.fotos_produtos','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
        and not has_table_privilege('authenticated','public.fotos_produtos','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
        and not has_any_column_privilege('anon','public.fotos_produtos','INSERT,UPDATE')
        and not has_any_column_privilege('authenticated','public.fotos_produtos','INSERT,UPDATE') as clientes_sem_escrita_fotos,
    (select count(*)=1 and bool_and(polcmd='r') from pg_policy where polrelid='public.produtos'::regclass) as somente_politica_leitura_produtos,
    (select count(*)=1 and bool_and(polcmd='r') from pg_policy where polrelid='public.fotos_produtos'::regclass) as somente_politica_leitura_fotos,
    not has_schema_privilege('anon','privado','USAGE') and not has_schema_privilege('authenticated','privado','USAGE')
        and not has_function_privilege('anon','privado.lista_catalogo_valida(text[],integer,integer)','EXECUTE')
        and not has_function_privilege('authenticated','privado.lista_catalogo_valida(text[],integer,integer)','EXECUTE') as validacao_interna_sem_acesso_cliente,
    (select count(*)=2 and bool_and(attgenerated='s') from pg_attribute where attrelid='public.produtos'::regclass
        and attname in ('pecas_por_grade','preco_grade_centavos')) as preco_e_pecas_gerados,
    exists(select 1 from storage.buckets where id='fotos-produtos' and public and file_size_limit=5242880
        and allowed_mime_types=array['image/jpeg','image/png','image/webp']) as bucket_fotos_publico_com_limites,
    (select relrowsecurity from pg_class where oid='storage.objects'::regclass)
        and not exists(select 1 from pg_policy where polrelid='storage.objects'::regclass
            and polroles && array[0::oid,'anon'::regrole::oid,'authenticated'::regrole::oid]) as storage_sem_politicas_para_clientes,
    (select count(*)=1 from supabase_migrations.schema_migrations where version='20261119000200') as migracao_catalogo_unica,
    not exists(select 1 from public.produtos where id in ('vestido-flor-de-lua','conjunto-brisa','macacao-aconchego',
        'vestido-jardim','conjunto-essencia','macacao-primeiros-passos') or id like 'teste-catalogo-%') as sem_produtos_demonstrativos;
