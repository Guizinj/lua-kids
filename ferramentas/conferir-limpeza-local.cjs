/** Situação sem tokens, caminhos de arquivos, cabeçalhos HTTP ou dados de clientes. */
const { executarSqlLocal } = require('./apoio/supabase-local.cjs');
try {
  const consulta = `select
    (select active and schedule='*/15 * * * *' from cron.job where jobname='lua-kids-limpar-comprovantes') agendamento_ativo,
    (select ativa from privado.configuracao_coleta_comprovantes where unica) configuracao_ativa,
    (select disparado_em from privado.configuracao_coleta_comprovantes where unica) ultimo_disparo,
    (select jsonb_build_object('estado',e.estado,'iniciada_em',e.iniciado_em,'finalizada_em',e.finalizado_em,
      'selecionados',e.selecionados,'confirmados',e.confirmados,'removidos',e.removidos,'falha',e.falha,
      'prazo_vencido',e.estado='em_andamento' and e.expira_em<=clock_timestamp())
      from privado.execucoes_coleta_comprovantes e order by iniciado_em desc limit 1) ultima_execucao,
    (select jsonb_build_object('status_http',r.status_code,'timeout',r.timed_out,'houve_erro',r.error_msg is not null)
      from net._http_response r join privado.configuracao_coleta_comprovantes c on c.requisicao_id=r.id) ultima_chamada,
    (select count(*) from privado.operacoes_comprovantes o where o.tipo='anexar'
      and (o.estado<>'pendente' or o.expira_em<=clock_timestamp())
      and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id)
      and (o.limpo_em is null or exists(select 1 from storage.objects s where s.bucket_id='comprovantes-despacho'
        and s.name=o.pedido_id::text||'/'||o.id::text||'.jpg'))) operacoes_aguardando_limpeza,
    (select count(*) from storage.objects s where s.bucket_id='comprovantes-despacho'
      and not exists(select 1 from public.comprovantes_pedidos c where c.caminho=s.name)
      and not exists(select 1 from privado.operacoes_comprovantes o where s.name=o.pedido_id::text||'/'||o.id::text||'.jpg')) arquivos_sem_trilha_para_revisao`;
  console.log(JSON.stringify(JSON.parse(executarSqlLocal(consulta, { somenteLeitura: true })).rows[0], null, 2));
} catch { console.error('Não foi possível conferir a limpeza do Docker. Inicie o banco e confira a migração; detalhes sensíveis não são exibidos.'); process.exitCode = 1; }
