/** Pagamento manual real no Docker, com fixtures próprias e navegadores isolados. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { randomUUID, createHash } = require('node:crypto'), { spawn } = require('node:child_process');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const conferirConteudo = require('./apoio/conteudo-cliente.cjs');
const marcador = 'Teste pagamento ' + randomUUID(), modelo = 'teste-pagamento-' + randomUUID();
const cenarios = [], sessoes = [], pedidos = [], navegadores = [], origem = 'http://127.0.0.1:5205';
const tabelas = ['public.produtos', 'public.fotos_produtos', 'public.pedidos_clientes', 'public.itens_pedidos_clientes',
  'public.perfis_clientes', 'public.enderecos_clientes', 'public.favoritos_clientes', 'privado.administradores',
  'privado.reservas_pedidos', 'privado.cancelamentos_pedidos', 'privado.andamentos_pedidos',
  'privado.alteracoes_pagamentos_pedidos', 'public.entregas_pedidos', 'public.comprovantes_pedidos'];
const consulta = q => JSON.parse(executarSqlLocal(q, { somenteLeitura: true })).rows;
const alterar = q => executarSqlLocal('do $teste$ begin ' + q + ' end $teste$;');
const capturar = () => consulta('select jsonb_build_object(' + tabelas.map(t => sql(t) +
  `,(select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) from ${t} r)`).join(',') + ') dados')[0].dados;
let ambiente, antes, sequencia, servidor, auditoria, administradorOriginal, preservados = false, sequenciaPreservada = false;
const ok = texto => { cenarios.push(texto); console.log('OK: ' + texto); };
async function pedir(rota, sessao, corpo, method = corpo === undefined ? 'GET' : 'POST') {
  const r = await fetch(ambiente.url + rota, { method, headers: { apikey: ambiente.chave, 'Content-Type': 'application/json',
    ...(sessao ? { Authorization: 'Bearer ' + sessao.access_token } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: AbortSignal.timeout(20000) });
  const texto = await r.text(); let dados; try { dados = texto ? JSON.parse(texto) : null; } catch { throw Error('Resposta inesperada; conteúdo omitido.'); }
  return { status: r.status, dados };
}
const rpc = (nome, pedido, extras = {}, sessao = sessoes[2]) => pedir('/rest/v1/rpc/' + nome, sessao,
  { p_administrador_id: sessao?.user.id || randomUUID(), p_pedido_id: pedido.pedido_id, ...extras });
const ler = async (pedido, sessao = sessoes[2]) => {
  const r = await pedir('/rest/v1/pedidos_clientes?select=*&id=eq.' + pedido.pedido_id, sessao);
  assert.equal(r.status, 200); return r.dados;
};
const trilha = pedido => consulta(`select count(*)::int total from privado.alteracoes_pagamentos_pedidos where pedido_id=${sql(pedido.pedido_id)}::uuid`)[0].total;
const estoque = () => consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0].estoque_grades;
const parametros = (versao, acao = 'receber', motivo = '') => ({ p_operacao_id: randomUUID(), p_versao_base: versao, p_acao: acao, p_motivo: motivo });
const receber = async pedido => {
  const [p] = await ler(pedido); const r = await rpc('registrar_pagamento_pedido', pedido, parametros(p.pagamento_versao));
  assert.equal(r.status, 200, JSON.stringify(r.dados)); return r.dados[0];
};
async function registrar(sessao = sessoes[0], cidade = 'Caruaru') {
  const r = await pedir('/rest/v1/rpc/registrar_pedido', sessao, { p_cliente_id: sessao.user.id, p_solicitacao_id: randomUUID(),
    p_itens: [{ produto_id: modelo, quantidade_grades: 2, preco_grade_centavos: 12500, tamanhos: ['2', '4', '6', '8', '10'], tipo_unidade: 'peca', pecas_por_unidade: 1 }],
    p_entrega: { cep: '55000001', cidade, uf: 'PE', bairro: 'Teste', logradouro: 'Rua fictícia', numero: 'S/N', observacoes: marcador } });
  assert.equal(r.status, 200, JSON.stringify(r.dados)); pedidos.push(r.dados[0]); return r.dados[0];
}
async function interfacePagamento(pedido, outro, externo) {
  servidor = spawn(process.execPath, ['servidor.mjs', '--login-local'], { cwd: raiz, env: { ...process.env, PORT: '5205' }, windowsHide: true, stdio: 'ignore' });
  let iniciado = false;
  for (let i = 0; i < 120; i++) { try { iniciado = (await fetch(origem)).ok; } catch {} if (iniciado) break; await pausa(100); }
  assert.ok(iniciado);
  const admin = await abrirNavegador(9291), cliente = await abrirNavegador(9292); navegadores.push(admin, cliente);
  const p = admin.pagina, q = cliente.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const original=window.fetch.bind(window);window.fetch=async(...args)=>{
      const pagamento=String(args[0]?.url||args[0]).includes('/rpc/registrar_pagamento_pedido');
      const modo=pagamento?window.falhaPagamento:'';if(pagamento)window.falhaPagamento='';
      if(modo==='antes')return new Response('{}',{status:503});
      const r=await original(...args);if(modo==='depois')return new Response('{}',{status:503});return r;
    };
  })()` });
  const entrar = async (pagina, sessao, rota) => {
    await pagina.enviar('Page.navigate', { url: origem + '/#/' + rota });
    await pagina.esperar('window.LuaKids?.administracao && !LuaKids.autenticacao.obterConta().carregando', 'loja iniciada');
    await pagina.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
    await pagina.esperar('LuaKids.pedidosConta.obterSituacao().pronto && !LuaKids.pedidosConta.obterSituacao().carregando', 'pedidos carregados');
    if (sessao === sessoes[2]) await pagina.esperar('LuaKids.administracao.obterSituacao().pronto && LuaKids.administracao.obterSituacao().acesso && !LuaKids.administracao.obterSituacao().carregando', 'painel administrativo carregado');
  };
  await entrar(p, sessoes[2], 'painel/pedido/' + pedido.codigo); await entrar(q, sessoes[0], 'pedido/' + pedido.codigo);
  await p.esperar('!!document.querySelector("[data-action=administracao-pagamento]")', 'controle de pagamento');
  await q.esperar('LuaKids.atualizacoesConta.obterSituacao().conectado', 'realtime da cliente');
  await conferirConteudo(p); await conferirConteudo(q);
  assert.ok(await p.avaliar('!!document.querySelector("#footer a[href=\\"#/painel\\"]")'), 'Atalho administrativo disponível só após autorização.');
  assert.ok(await p.avaliar('document.querySelector("[data-action=administracao-avancar]").disabled && document.body.textContent.includes("Aguardando pagamento")'));
  assert.ok(await q.avaliar('!document.querySelector("[data-action=administracao-pagamento]") && document.body.textContent.includes("Aguardando pagamento")'));
  assert.ok(await q.avaliar('document.querySelector(".timeline").textContent.includes("Confirmado · Aguardando pagamento") && !document.body.textContent.includes("Combine o valor final")'));
  assert.ok(await p.avaliar('!!document.querySelector(".order-heading [data-reserva]") && !document.querySelector(".admin-actions").textContent.includes("Estoque reservado")'));
  await p.clicar('[data-action=message]');
  await conferirConteudo(p);
  assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("250,00") && document.querySelector("#message-text").value.includes("entrega em Caruaru é gratuita") && !document.querySelector("#message-text").value.includes("cobrado à parte")'));
  await p.clicar('[data-action=message-close]');
  await p.navegar('painel/pedido/' + externo.codigo);
  await p.esperar('!!document.querySelector("[data-action=message]")', 'pedido fora de Caruaru');
  await p.clicar('[data-action=message]');
  assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("250,00") && document.querySelector("#message-text").value.includes("transporte é cobrado à parte") && !document.querySelector("#message-text").value.includes("entrega em Caruaru é gratuita")'));
  await p.clicar('[data-action=message-close]'); await p.navegar('painel/pedido/' + pedido.codigo);
  ok('Interface: reserva discreta fora dos botões, acompanhamento mostra confirmação pendente e WhatsApp inclui subtotal histórico com transporte correto para Caruaru/Recife.');
  const aba = await admin.novaPagina('about:blank');
  await aba.enviar('Page.addScriptToEvaluateOnNewDocument', { source:
    'window.violacoesCsp=[];document.addEventListener("securitypolicyviolation",e=>window.violacoesCsp.push({diretiva:e.effectiveDirective,destino:e.blockedURI}));' });
  await aba.enviar('Page.navigate', { url: origem + '/#/painel/pedido/' + pedido.codigo });
  try {
    await aba.esperar('window.LuaKids?.administracao?.obterSituacao().pronto && !!document.querySelector("[data-action=administracao-pagamento]")', 'segunda aba', 30000);
  } catch (erro) {
    const diagnostico = await aba.avaliar(`({
      catalogoPronto:!!window.LuaKids?.catalogoDados.obterSituacao().pronto,
      contaConectada:!!window.LuaKids?.autenticacao.obterConta().id,
      contaCarregando:!!window.LuaKids?.autenticacao.obterConta().carregando,
      painelPronto:!!window.LuaKids?.administracao.obterSituacao().pronto,
      acesso:!!window.LuaKids?.administracao.obterSituacao().acesso,
      violacoes:window.violacoesCsp||[]})`);
    fs.writeFileSync(path.join(raiz,'.cache/diagnostico-pagamento-csp.json'),JSON.stringify(diagnostico,null,2));
    throw erro;
  }
  assert.deepEqual(await aba.avaliar('window.violacoesCsp'), []);
  const aguardar = (pagina, status) => pagina.esperar(`LuaKids.${pagina === q ? 'pedidosConta' : 'administracao'}.obterPedido(${JSON.stringify(pedido.codigo)})?.payment?.status===${JSON.stringify(status)} && !LuaKids.administracao.obterSituacao().ocupado`, 'pagamento ' + status);
  const abrir = async () => {
    await p.esperar('!!document.querySelector("[data-action=administracao-pagamento]:not([disabled])")', 'controle de pagamento disponível');
    await p.clicar('[data-action=administracao-pagamento]');
    await p.esperar('document.querySelector("#dialogo-aviso").open', 'diálogo aberto');
  };
  await abrir(); await p.clicar('[data-action=dialogo-voltar]'); assert.equal((await ler(pedido))[0].pagamento_status, 'pendente');
  await p.avaliar('window.falhaPagamento="antes"'); await abrir(); await p.clicar('[data-action=dialogo-confirmar]');
  await p.esperar('!LuaKids.administracao.obterSituacao().ocupado', 'falha anterior à gravação'); assert.equal((await ler(pedido))[0].pagamento_status, 'pendente');
  await p.avaliar('window.falhaPagamento="depois"'); await abrir();
  await p.avaliar('document.querySelector("[data-action=dialogo-confirmar]").click();document.querySelector("[data-action=dialogo-confirmar]").click();true');
  await aguardar(p, 'pago'); await aguardar(q, 'pago'); await aguardar(aba, 'pago'); assert.equal(trilha(pedido), 1);
  assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-avancar]").disabled'));
  ok('Interface: Voltar/falha anterior não gravam; resposta perdida é relida, clique duplo não duplica e cliente/outra aba atualizam sem F5.');
  await p.clicar('[data-action=message]');
  assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("recebimento do pagamento")'));
  await p.preencher('#message-text', 'Texto editado para teste');
  assert.ok(await p.avaliar('decodeURIComponent(document.querySelector("#message-whatsapp").href).includes("Texto editado para teste")'));
  await p.clicar('[data-action=message-restore]');
  assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("recebimento do pagamento")'));
  await p.clicar('[data-action=message-close]');
  await abrir(); await p.clicar('[data-action=dialogo-confirmar]');
  assert.ok(await p.avaliar('document.querySelector("#dialogo-aviso").open && !document.querySelector("#dialogo-motivo").validity.valid'));
  await p.preencher('#dialogo-motivo', '   '); await p.clicar('[data-action=dialogo-confirmar]');
  assert.equal(trilha(pedido), 1);
  assert.ok(await p.avaliar('document.querySelector("#dialogo-aviso").textContent.includes("será mostrado à cliente")'));
  const motivoCorrecao = 'Registro conferido por engano <b>texto da loja</b>';
  await p.preencher('#dialogo-motivo', motivoCorrecao); await p.clicar('[data-action=dialogo-confirmar]');
  await aguardar(p, 'pendente'); await aguardar(q, 'pendente');
  assert.ok(await p.avaliar('document.querySelector("[data-action=administracao-avancar]").disabled'));
  await q.esperar('document.querySelector("[data-motivo-cliente]")?.textContent.includes("<b>texto da loja</b>")', 'motivo público por realtime');
  assert.ok(await q.avaliar('!document.querySelector("[data-motivo-cliente] b")'));
  await q.enviar('Page.bringToFront');
  await q.enviar('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await q.enviar('Emulation.setDeviceMetricsOverride', { width: 390, height: 1000, deviceScaleFactor: 1, mobile: true });
  assert.ok(await q.avaliar('document.documentElement.scrollWidth<=innerWidth'));
  const motivoImagem = await q.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  fs.writeFileSync(path.join(raiz, '.cache/motivo-cliente-local-390.png'), Buffer.from(motivoImagem.data, 'base64'));
  await q.recarregar(); await q.esperar('!!document.querySelector("[data-motivo-cliente]")', 'motivo persiste após recarga');
  await p.clicar('[data-action=message]'); assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("valor dos produtos") && !document.querySelector("#message-text").value.includes("recebimento do pagamento")'));
  await p.clicar('[data-action=message-close]'); await p.recarregar();
  await p.esperar('!!document.querySelector("[data-action=administracao-pagamento]")', 'pendência após recarga');
  await abrir(); await p.navegar('painel/pedido/' + outro.codigo);
  assert.ok(await p.avaliar('!document.querySelector("#dialogo-aviso").open'));
  await p.avaliar('LuaKids.dialogos.confirmar()'); assert.equal(trilha(pedido), 2); assert.equal(trilha(outro), 0);
  await p.navegar('painel/pedido/' + pedido.codigo); await abrir();
  await p.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessoes[1]))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
  await p.esperar('!document.querySelector("#dialogo-aviso").open', 'troca de conta fecha diálogo');
  await p.avaliar('LuaKids.dialogos.confirmar()'); assert.equal(trilha(pedido), 2);
  ok('Interface: correção exige motivo e informa visibilidade; cliente recebe texto escapado por realtime/recarga. Troca de pedido/conta descarta confirmação. WhatsApp editável/restaurável.');
  await entrar(p, sessoes[2], 'painel/pedido/' + pedido.codigo); await abrir(); await p.clicar('[data-action=dialogo-confirmar]');
  await aguardar(p, 'pago'); await aguardar(q, 'pago');
  await q.esperar('!document.querySelector("[data-motivo-cliente]")', 'motivo sai da área da cliente após receber');
  assert.equal((await ler(pedido, sessoes[0]))[0].pagamento_correcao_motivo, null);
  assert.equal(consulta(`select count(*)::int total from privado.alteracoes_pagamentos_pedidos where pedido_id=${sql(pedido.pedido_id)}::uuid and motivo=${sql(motivoCorrecao)}`)[0].total, 1);
  await p.clicar('[data-action=administracao-avancar]'); await p.clicar('[data-action=dialogo-confirmar]');
  await p.esperar(`LuaKids.administracao.obterPedido(${JSON.stringify(pedido.codigo)})?.status==='preparando' && !LuaKids.administracao.obterSituacao().ocupado`, 'preparação após pagamento');
  assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-pagamento]")'));
  for (const largura of [390, 1440]) {
    // Capturar a aba em primeiro plano, sem animação, evita depender de pintura em segundo plano.
    await p.enviar('Page.bringToFront');
    await p.enviar('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 1000, deviceScaleFactor: 1, mobile: largura < 500 });
    await p.avaliar('document.fonts.ready.then(()=>true)');
    assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'), 'Sem rolagem horizontal');
    const captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
    fs.writeFileSync(path.join(raiz, `.cache/pagamento-local-${largura}.png`), Buffer.from(captura.data, 'base64'));
  }
  await p.clicar('[data-action=administracao-cancelar]');
  assert.ok(await p.avaliar('document.querySelector("#dialogo-aviso").textContent.includes("não devolve dinheiro automaticamente")'));
  await p.clicar('[data-action=dialogo-confirmar]');
  assert.ok(await p.avaliar('document.querySelector("#dialogo-aviso").open && !document.querySelector("#dialogo-motivo").validity.valid'));
  await p.preencher('#dialogo-motivo', 'Cancelado a pedido da cliente — teste local');
  await p.clicar('[data-action=dialogo-confirmar]');
  await p.esperar(`LuaKids.administracao.obterPedido(${JSON.stringify(pedido.codigo)})?.status==='cancelado'`, 'cancelamento pago');
  await q.esperar('!!document.querySelector(".order-heading [data-pagamento=pago]")', 'pagamento preservado no cabeçalho');
  await q.esperar('document.querySelector(".timeline").textContent.includes("Cancelado a pedido da cliente — teste local")', 'motivo de cancelamento visível');
  await p.clicar('[data-action=message]');
  assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("Cancelado a pedido da cliente — teste local")'));
  await p.clicar('[data-action=message-close]');
  assert.equal((await ler(pedido))[0].pagamento_status, 'pago');
  assert.ok(navegadores.every(n => n.erros.length === 0));
  ok('Interface: preparação liberada após pagamento, correção removida depois de preparar, celular/desktop sem transbordamento e cancelamento pago mantém registro e aviso de devolução no diálogo.');
}
(async () => {
  ambiente = obterAmbienteLocal(); antes = capturar();
  fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
  sequencia = consulta('select last_value::text valor,is_called usada from public.pedidos_clientes_numero_seq')[0];
  for (const [i, phone] of ['+12025550101', '+12025550102', '+12025550103'].entries()) {
    const r = await pedir('/auth/v1/verify', null, { phone, token: ['246810', '135790', '112233'][i], type: 'sms' });
    assert.equal(r.status, 200, 'OTP fictício exclusivamente local'); sessoes.push(r.dados);
  }
  administradorOriginal = consulta(`select ativo from privado.administradores where usuario_id=${sql(sessoes[2].user.id)}::uuid`)[0];
  assert.equal(administradorOriginal?.ativo, true, 'Conta administrativa local previamente preparada.');
  alterar(`insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
    values(${sql(modelo)},'Modelo de teste de pagamento','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,100,true);`);
  const [a, b, c] = sessoes, pedido = await registrar(), ui = await registrar(), outro = await registrar(b), semPagar = await registrar(), externo = await registrar(a, 'Recife');
  const [inicial] = await ler(pedido); assert.equal(inicial.pagamento_status, 'pendente'); assert.equal(inicial.pagamento_recebido_em, null);
  assert.equal((await ler(pedido, a)).length, 1); assert.equal((await ler(pedido, b)).length, 0);
  const args = parametros(inicial.pagamento_versao);
  assert.ok([401, 403].includes((await rpc('registrar_pagamento_pedido', pedido, args, null)).status));
  for (const s of [a, b]) {
    assert.equal((await rpc('registrar_pagamento_pedido', pedido, args, s)).status, 403);
    assert.equal((await rpc('registrar_pagamento_pedido', pedido, { ...args, p_administrador_id: c.user.id }, s)).status, 403);
  }
  for (const s of sessoes) assert.equal((await pedir('/rest/v1/pedidos_clientes?id=eq.' + pedido.pedido_id, s,
    { pagamento_status: 'pago', pagamento_recebido_em: new Date().toISOString(), pagamento_correcao_motivo: 'Forjado', cancelamento_motivo: 'Forjado' }, 'PATCH')).status, 403);
  assert.equal((await rpc('registrar_pagamento_pedido', pedido, args)).status, 400);
  assert.equal((await pedir('/rest/v1/alteracoes_pagamentos_pedidos', c)).status, 404);
  ok('Pedido nasce pendente; A/B isolados; visitante, cliente, identidade forjada e escrita direta negados; trilha privada não é exposta.');
  for (const p of [pedido, ui, outro, semPagar, externo]) assert.equal((await rpc('confirmar_pedido', p)).status, 200);
  const reservado = estoque();
  assert.equal((await rpc('avancar_pedido', pedido, { p_status: 'preparando' })).status, 400);
  const repetidas = await Promise.all(Array.from({ length: 6 }, () => rpc('registrar_pagamento_pedido', pedido, args)));
  assert.ok(repetidas.every(r => r.status === 200), JSON.stringify(repetidas));
  assert.ok(repetidas.every(r => r.dados[0].pagamento_versao === repetidas[0].dados[0].pagamento_versao));
  assert.equal(trilha(pedido), 1); assert.equal(estoque(), reservado);
  assert.equal((await rpc('registrar_pagamento_pedido', pedido, { ...args, p_acao: 'desfazer', p_motivo: 'Outro conteúdo' })).status, 400);
  assert.equal((await rpc('registrar_pagamento_pedido', pedido, parametros(inicial.pagamento_versao, 'desfazer', 'Tela antiga'))).status, 409);
  let [pago] = await ler(pedido);
  for (const motivo of ['', '   ', '\n', '\t', ' \r\n ', 'x'.repeat(501)]) assert.equal((await rpc('registrar_pagamento_pedido', pedido,
    parametros(pago.pagamento_versao, 'desfazer', motivo))).status, 400);
  const disputa = await Promise.all(['Correção A', 'Correção B'].map(motivo => rpc('registrar_pagamento_pedido', pedido,
    parametros(pago.pagamento_versao, 'desfazer', motivo))));
  assert.deepEqual(disputa.map(r => r.status).sort(), [200, 409]); assert.equal(trilha(pedido), 2);
  const corrigido = (await ler(pedido, a))[0];
  assert.ok(['Correção A', 'Correção B'].includes(corrigido.pagamento_correcao_motivo));
  assert.ok(corrigido.pagamento_corrigido_em);
  assert.equal((await ler(pedido, b)).length, 0);
  assert.equal((await rpc('avancar_pedido', pedido, { p_status: 'preparando' })).status, 400);
  await rpc('registrar_pagamento_pedido', pedido, args); assert.equal((await ler(pedido))[0].pagamento_status, 'pendente');
  ok('Banco bloqueia preparação pendente; seis repetições geram um registro; versão antiga e conteúdo divergente recusados; correção concorrente gera sucesso/conflito sem mexer no estoque.');
  await receber(pedido);
  assert.equal((await ler(pedido, a))[0].pagamento_correcao_motivo, null);
  assert.equal((await ler(pedido, a))[0].pagamento_corrigido_em, null);
  for (const etapa of ['preparando', 'enviado', 'entregue']) {
    assert.equal((await rpc('avancar_pedido', pedido, { p_status: etapa })).status, 200);
    [pago] = await ler(pedido);
    assert.equal((await rpc('registrar_pagamento_pedido', pedido, parametros(pago.pagamento_versao, 'desfazer', 'Correção tardia'))).status, 400);
    // Simula registro legado sem inferir pagamento a partir de andamento já existente.
    alterar(`update public.pedidos_clientes set pagamento_status='pendente',pagamento_recebido_em=null,pagamento_versao=gen_random_uuid() where id=${sql(pedido.pedido_id)}::uuid;`);
    const seguinte = { preparando: 'enviado', enviado: 'entregue' }[etapa];
    if (seguinte) assert.equal((await rpc('avancar_pedido', pedido, { p_status: seguinte })).status, 400);
    await receber(pedido);
  }
  assert.equal(estoque(), reservado);
  await receber(semPagar);
  assert.equal((await rpc('registrar_pagamento_pedido', semPagar,
    parametros((await ler(semPagar))[0].pagamento_versao, 'desfazer', 'Correção antes do cancelamento'))).status, 200);
  assert.equal((await rpc('cancelar_pedido', semPagar)).status, 404, 'Assinatura sem motivo removida.');
  for (const motivo of ['', ' ', '\n', '\t', 'x'.repeat(501), null])
    assert.equal((await rpc('cancelar_pedido', semPagar, { p_motivo: motivo })).status, 400);
  for (const s of [a, b]) assert.equal((await rpc('cancelar_pedido', semPagar, { p_motivo: 'Forjado', p_administrador_id: c.user.id }, s)).status, 403);
  assert.ok([401, 403].includes((await rpc('cancelar_pedido', semPagar, { p_motivo: 'Visitante' }, null)).status));
  const cancelamentos = await Promise.all(['Motivo A', 'Motivo B'].map(motivo => rpc('cancelar_pedido', semPagar, { p_motivo: motivo })));
  assert.deepEqual(cancelamentos.map(r => r.status).sort(), [200, 409]);
  const cancelado = (await ler(semPagar, a))[0];
  assert.equal(cancelado.pagamento_status, 'pendente');
  assert.equal(cancelado.pagamento_correcao_motivo, null);
  assert.equal(cancelado.pagamento_corrigido_em, null);
  const repetidos = await Promise.all(Array.from({ length: 6 }, () => rpc('cancelar_pedido', semPagar, { p_motivo: cancelado.cancelamento_motivo })));
  assert.ok(repetidos.every(r => r.status === 200));
  assert.equal(estoque(), reservado + 2);
  assert.equal(consulta(`select count(*)::int total from privado.cancelamentos_pedidos where pedido_id=${sql(semPagar.pedido_id)}::uuid`)[0].total, 1);
  assert.equal((await ler(semPagar, b)).length, 0);
  assert.equal((await rpc('registrar_pagamento_pedido', semPagar, parametros((await ler(semPagar))[0].pagamento_versao))).status, 400);
  ok('Andamento exige pagamento, não permite desfazer após preparar; legados podem ser regularizados sem inferência. Cancelamento sem pagamento preserva pendência e devolve só a reserva.');
  ok('Cancelamento exige motivo no banco e não tem rota antiga de desvio; duas abas preservam um motivo, seis repetições devolvem estoque uma vez; cliente B não lê o motivo de A.');
  await interfacePagamento(ui, outro, externo);
  alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
  assert.equal((await rpc('registrar_pagamento_pedido', outro, parametros((await ler(outro, b))[0].pagamento_versao))).status, 403);
  alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
  const logout = await pedir('/auth/v1/logout?scope=local', c, {}); assert.ok([200, 204].includes(logout.status));
  assert.equal((await rpc('registrar_pagamento_pedido', outro, parametros((await ler(outro, b))[0].pagamento_versao))).status, 403);
  ok('Revogação do administrador e sessão encerrada recusam pagamento com o mesmo JWT.');
})().catch(e => { console.error('Falha no pagamento local:', e.message); process.exitCode = 1; }).finally(async () => {
  for (const n of navegadores) await n.fechar().catch(() => {}); servidor?.kill();
  try {
    if (antes) {
      alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};
        delete from public.produtos where id=${sql(modelo)};
        ${administradorOriginal ? `update privado.administradores set ativo=${administradorOriginal.ativo} where usuario_id=${sql(sessoes[2].user.id)}::uuid;` : ''}`);
      assert.deepEqual(capturar(), antes); preservados = true;
      if (pedidos.length) {
        const maior = Math.max(...pedidos.map(p => Number(p.codigo.slice(3))));
        const r = consulta('select last_value::text valor from public.pedidos_clientes_numero_seq')[0];
        if (Number(r.valor) === maior) {
          alterar(`lock table public.pedidos_clientes in access exclusive mode;
            if (select last_value from public.pedidos_clientes_numero_seq)=${maior} then
              perform setval('public.pedidos_clientes_numero_seq',${sql(sequencia.valor)}::bigint,${sequencia.usada});
            else raise exception 'A numeração mudou. Preserve o contador atual.'; end if;`);
          sequenciaPreservada = true;
        }
      }
      ok('Somente fixtures desta rodada removidas; produtos, estoque, pedidos e cadastros anteriores preservados.');
    }
  } catch (e) { console.error('Falha na limpeza local:', e.message); process.exitCode = 1; }
  for (const s of sessoes) try { await pedir('/auth/v1/logout?scope=local', s, {}); } catch {}
  if (!process.exitCode) {
    auditoria = consulta(fs.readFileSync(path.join(raiz, 'supabase/verificacoes/pagamentos_pedidos.sql'), 'utf8'))[0];
    assert.ok(Object.values(auditoria).every(v => v === true), 'Auditoria de permissões do pagamento');
    const auditoriaMotivos = consulta(fs.readFileSync(path.join(raiz, 'supabase/verificacoes/motivos_pedidos.sql'), 'utf8'))[0];
    assert.ok(Object.values(auditoriaMotivos).every(v => v === true), 'Auditoria de permissões dos motivos');
    const arquivos = ['supabase/migrations/20261205000000_registrar_pagamento_pedidos.sql', 'supabase/migrations/20261205000100_motivos_visiveis_pedidos.sql', 'testes/verificar-pagamento-local.cjs',
      'js/servicos/autenticacao.js', 'js/servicos/pedidos-dados.js', 'js/servicos/administracao.js', 'js/paginas/pedidos.js', 'js/eventos.js'];
    fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261205_motivos_local.json'), JSON.stringify({ data: new Date().toISOString(),
      ambiente: 'Docker local', resultado: 'aprovado', cenarios, auditoria, auditoriaMotivos, dadosAnterioresPreservados: preservados, sequenciaPreservada,
      sha256: Object.fromEntries(arquivos.map(f => [f, createHash('sha256').update(fs.readFileSync(path.join(raiz, f))).digest('hex')])),
      limites: ['Sem alteração no Supabase online, GitHub Pages ou pacotes de publicação.', 'Pagamento manual simulado; nenhum banco financeiro, SMS real ou envio de WhatsApp.'] }, null, 2) + '\n');
  }
});
