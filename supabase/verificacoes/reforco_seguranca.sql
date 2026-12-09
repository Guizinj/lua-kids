-- Metadados somente leitura. Complementa a prova de JWT real após saída e concorrência.
select
 (select prosecdef and proconfig @> array['search_path=""'] from pg_proc
   where oid='public.consultar_sessao_ativa()'::regprocedure) as sessao_com_caminho_fixo,
 has_function_privilege('authenticated','public.consultar_sessao_ativa()','EXECUTE')
   and not has_function_privilege('anon','public.consultar_sessao_ativa()','EXECUTE') as sessao_apenas_autenticada,
 not exists(select 1 from pg_proc p,aclexplode(p.proacl) a
   where p.oid='public.consultar_sessao_ativa()'::regprocedure and a.grantee=0) as sessao_sem_execute_publico,
 (select prosrc like '%auth.sessions%' and prosrc like '%s.not_after%' and prosrc like '%u.deleted_at%'
   and prosrc like '%u.banned_until%' from pg_proc where oid='public.consultar_sessao_ativa()'::regprocedure) as sessao_confere_validade_e_conta,
 (select prosrc like '%consultar_sessao_ativa%' from pg_proc
   where oid='public.consultar_sessao_comprovante()'::regprocedure) as comprovantes_usam_sessao_comum,
 (select prosrc like '%consultar_sessao_ativa%' from pg_proc
   where oid='public.consultar_acesso_administrativo()'::regprocedure) as administrador_exige_sessao,
 (select count(*)=3 and bool_and(prosrc like '%consultar_sessao_ativa%') from pg_proc
   where oid in('public.registrar_pedido(uuid,uuid,jsonb,jsonb)'::regprocedure,
     'public.confirmar_pedido(uuid,uuid)'::regprocedure,'public.avancar_pedido(uuid,uuid,text)'::regprocedure)) as operacoes_antigas_exigem_sessao,
 (select count(*)=14 and bool_and(coalesce(qual,'')||coalesce(with_check,'') ~ 'consultar_sessao_(ativa|comprovante)')
   from pg_policies where schemaname='public' and tablename in
   ('perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','itens_pedidos_clientes',
    'comprovantes_pedidos','entregas_pedidos','atualizacoes_contas')) as todas_politicas_privadas_exigem_sessao,
 (select prosrc like '%pedidos-limite:%' and prosrc like '%PT429%' and prosrc like '%10 minutes%'
   and prosrc like '%24 hours%' from pg_proc where oid='public.registrar_pedido(uuid,uuid,jsonb,jsonb)'::regprocedure) as quota_e_trava_por_conta,
 to_regclass('public.pedidos_clientes_pendentes_idx') is not null as indice_da_quota_pendente,
 (select count(*)=1 from supabase_migrations.schema_migrations where version='20261209000000') as migracao_registrada_uma_vez;
