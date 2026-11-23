-- Metadados complementam testes autenticados REST/WebSocket; não substituem esses testes.
select
  (select count(*)=1 from supabase_migrations.schema_migrations where version='20261121000200') migracao_unica,
  (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.atualizacoes_contas'::regclass) rls_forcado,
  (select count(*)=3 from information_schema.columns where table_schema='public' and table_name='atualizacoes_contas') somente_tres_campos,
  has_table_privilege('authenticated','public.atualizacoes_contas','SELECT') leitura_autenticada,
  not has_table_privilege('anon','public.atualizacoes_contas','SELECT') visitante_sem_leitura,
  not has_table_privilege('authenticated','public.atualizacoes_contas','INSERT,UPDATE,DELETE,TRUNCATE') cliente_sem_escrita,
  not has_table_privilege('service_role','public.atualizacoes_contas','INSERT,UPDATE,DELETE,TRUNCATE') operador_api_sem_escrita,
  (select count(*)=1 and bool_and(qual like '%auth.uid()%' and qual like '%consultar_sessao_comprovante()%')
    from pg_policies where schemaname='public' and tablename='atualizacoes_contas') dono_e_sessao_na_politica,
  (select count(*)=1 and bool_and(schemaname='public' and tablename='atualizacoes_contas')
    from pg_publication_tables where pubname='supabase_realtime') somente_avisos_publicados,
  (select pubinsert and pubupdate and not pubdelete and not pubtruncate and not puballtables
    from pg_publication where pubname='supabase_realtime') publicacao_sem_delete,
  (select count(*)=4 and bool_and(p.prosecdef and p.proconfig=array['search_path=""']::text[]
      and not has_function_privilege('authenticated',p.oid,'EXECUTE')
      and not has_function_privilege('anon',p.oid,'EXECUTE')
      and not has_function_privilege('service_role',p.oid,'EXECUTE'))
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='privado'
      and p.proname in ('sinalizar_contas_pedido','avisar_mudanca_pedido','avisar_mudanca_comprovante','avisar_mudanca_administrador')) funcoes_restritas,
  (select count(*)=3 from pg_trigger where not tgisinternal
    and tgname in ('pedido_avisa_contas','comprovante_avisa_contas','administrador_avisa_contas')) tres_gatilhos;
