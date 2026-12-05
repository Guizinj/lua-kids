/** Percurso real do fechamento local; intercepta window.open, nunca envia WhatsApp/SMS. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { randomUUID } = require('node:crypto'), { spawn } = require('node:child_process');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const conferirConteudo = require('./apoio/conteudo-cliente.cjs');
const marcador = 'Teste contato ' + randomUUID(), modelo = 'teste-contato-' + randomUUID();
const origem = 'http://127.0.0.1:5206', sessoes = [], cenarios = [];
const tabelas = ['public.produtos', 'public.fotos_produtos', 'public.pedidos_clientes', 'public.itens_pedidos_clientes',
  'public.perfis_clientes', 'public.enderecos_clientes', 'public.favoritos_clientes', 'privado.administradores',
  'privado.reservas_pedidos', 'privado.cancelamentos_pedidos', 'privado.andamentos_pedidos',
  'privado.alteracoes_pagamentos_pedidos', 'public.entregas_pedidos', 'public.comprovantes_pedidos'];
const consulta = q => JSON.parse(executarSqlLocal(q, { somenteLeitura: true })).rows;
const alterar = q => executarSqlLocal('do $teste$ begin ' + q + ' end $teste$;');
const capturar = () => consulta('select jsonb_build_object(' + tabelas.map(t => sql(t) +
  `,(select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) from ${t} r)`).join(',') + ') dados')[0].dados;
const ok = texto => { cenarios.push(texto); console.log('OK: ' + texto); };
let ambiente, antes, sequencia, servidor, navegador, preservados = false, sequenciaPreservada = false;
async function pedir(rota, sessao, corpo) {
  const r = await fetch(ambiente.url + rota, { method: corpo === undefined ? 'GET' : 'POST',
    headers: { apikey: ambiente.chave, 'Content-Type': 'application/json', ...(sessao ? { Authorization: 'Bearer ' + sessao.access_token } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo), signal: AbortSignal.timeout(20000) });
  assert.ok(r.ok, 'API local: ' + r.status); return r.status === 204 ? null : r.json();
}
(async () => {
  ambiente = obterAmbienteLocal(); antes = capturar();
  sequencia = consulta('select last_value::text valor,is_called usada from public.pedidos_clientes_numero_seq')[0];
  for (const [i, phone] of ['+12025550101', '+12025550102', '+12025550103'].entries()) sessoes.push(
    await pedir('/auth/v1/verify', null, { phone, token: ['246810', '135790', '112233'][i], type: 'sms' }));
  alterar(`insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
    values(${sql(modelo)},'Modelo <b>contato</b>','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,100,true);`);
  servidor = spawn(process.execPath, ['servidor.mjs', '--login-local'], { cwd: raiz, env: { ...process.env, PORT: '5206' }, windowsHide: true, stdio: 'ignore' });
  let iniciado = false;
  for (let i = 0; i < 120; i++) { try { iniciado = (await fetch(origem)).ok; } catch {} if (iniciado) break; await pausa(100); }
  assert.ok(iniciado);
  navegador = await abrirNavegador(9293);
  const p = navegador.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: 'window.aberturasContato=[];window.open=(...args)=>{window.aberturasContato.push(args);return null;};' });
  await p.enviar('Page.navigate', { url: origem });
  await p.esperar('window.LuaKids?.autenticacao && !LuaKids.autenticacao.obterConta().carregando', 'aplicação pronta');
  for (const rota of ['', 'entrar', 'como-comprar', 'catalogo']) {
    await p.navegar(rota); await conferirConteudo(p);
  }
  await p.navegar('entrar');
  for (const modo of ['cadastro', 'recuperacao', 'entrar']) {
    await p.avaliar(`LuaKids.acesso.mudarModo(${JSON.stringify(modo)})`); await conferirConteudo(p);
  }
  const entrar = async sessao => {
    await p.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
    await p.esperar('LuaKids.pedidosConta.obterSituacao().pronto && LuaKids.catalogoDados.obterSituacao().pronto', 'conta e catálogo prontos');
  };
  await entrar(sessoes[0]);
  for (const rota of ['', 'conta', 'endereco', 'pedidos', 'favoritos', 'produto/conjunto-cereja', 'como-comprar']) {
    await p.navegar(rota); await conferirConteudo(p);
  }
  assert.ok(await p.avaliar('!document.querySelector("#footer a[href=\\"#/painel\\"]")'), 'Cliente não recebe atalho administrativo.');
  await p.avaliar('LuaKids.telaSacola.renderizarSacola();document.querySelector("#cart-dialog").showModal()');
  await conferirConteudo(p); await p.clicar('[data-action=cart-close]');
  ok('Telas de visitante, login/cadastro/recuperação, conta, endereço, catálogo/produto, pedidos, favoritos e sacola sem conteúdo de apresentação; cliente sem atalho administrativo.');
  const criar = async cidade => {
    await p.avaliar(`LuaKids.sacola.adicionarGrade(${JSON.stringify(modelo)},2)`);
    await p.navegar('finalizar');
    await p.esperar('!!document.querySelector("#checkout-form")', 'fechamento');
    await conferirConteudo(p);
    await p.avaliar(`(() => {const f=document.querySelector('#checkout-form');
      const dados=${JSON.stringify({ cep: '55000001', city: cidade, uf: 'PE', neighborhood: 'Teste', street: 'Rua privada do teste', number: '123', complement: 'Complemento privado', notes: marcador })};
      for(const [k,v] of Object.entries(dados)) f.elements[k].value=v;
      f.elements.saveAddress.checked=false;
      f.querySelectorAll('details').forEach(d=>d.open=true);
      LuaKids.fechamento.atualizarAvisoEntrega();f.requestSubmit();})()`);
    try { await p.esperar('document.querySelector("#contato-pedido-dialog").open', 'diálogo após registro real', 30000); }
    catch (erro) {
      console.log(await p.avaliar('JSON.stringify({rota:location.hash,aviso:document.querySelector("#toast")?.textContent,invalidos:[...document.querySelectorAll("#checkout-form :invalid")].map(c=>c.name),habilitado:LuaKids.contatoPedido.habilitado(),preenchido:!!document.querySelector("#contato-pedido-dialog").innerHTML,situacao:LuaKids.pedidosConta.obterSituacao(),dialogos:[...document.querySelectorAll("dialog[open]")].map(d=>d.id)})'));
      throw erro;
    }
    return p.avaliar('LuaKids.navegacao.lerRota().parts[1]');
  };
  const id = await criar('Caruaru');
  await conferirConteudo(p);
  assert.equal(await p.avaliar('aberturasContato.length'), 0);
  assert.ok(await p.avaliar('document.querySelector("#contato-pedido-dialog").textContent.includes("250,00") && document.querySelector("#contato-pedido-dialog").textContent.includes("gratuita")'));
  assert.ok(await p.avaliar('!document.querySelector("#contato-pedido-dialog pre b") && document.querySelector("#contato-pedido-dialog pre").textContent.includes("<b>contato</b>")'));
  for (const largura of [390, 1440]) {
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 900, deviceScaleFactor: 1, mobile: largura < 500 });
    await p.avaliar('document.fonts.ready.then(()=>true)');
    assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#contato-pedido-dialog").scrollWidth<=document.querySelector("#contato-pedido-dialog").clientWidth'));
    const captura = await p.enviar('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
    fs.writeFileSync(path.join(raiz, `.cache/contato-pedido-${largura}.png`), Buffer.from(captura.data, 'base64'));
  }
  await p.clicar('[data-action=contato-pedido-fechar]');
  await p.avaliar('LuaKids.navegacao.renderizarPagina(false)');
  assert.equal(await p.avaliar('document.querySelector("#contato-pedido-dialog").open'), false);
  await p.navegar('pedidos'); await p.navegar('pedido/' + id); await p.recarregar();
  await p.esperar('!!document.querySelector(".contato-pedido-lembrete")', 'lembrete na recarga');
  assert.equal(await p.avaliar('document.querySelector("#contato-pedido-dialog").open'), false);
  const antesClique = capturar();
  await p.clicar('.contato-pedido-lembrete [data-action=contato-pedido-abrir]');
  const [url, alvo, opcoes] = await p.avaliar('aberturasContato.at(-1)');
  assert.equal(alvo, '_blank'); assert.equal(opcoes, 'noopener,noreferrer');
  const link = new URL(url), texto = link.searchParams.get('text');
  assert.equal(link.origin, 'https://wa.me'); assert.equal(link.pathname, '/5581981164812');
  for (const trecho of [id, '2 grade(s)', '125,00', '250,00', '10 peças', 'Caruaru/PE', 'gratuita', 'ainda aguarda confirmação']) assert.ok(texto.includes(trecho), trecho);
  for (const trecho of ['Rua privada', 'Complemento privado', '1202555', '55000001', 'http://', 'TESTE LOCAL', 'auth-', marcador]) assert.ok(!texto.includes(trecho), 'Ausente: ' + trecho);
  assert.deepEqual(capturar(), antesClique);
  ok('Fechamento real abre diálogo uma vez, sem redirecionamento; mensagem histórica completa/escapada, destinatário fixo e nenhum dado privado. Continuar, navegação e recarga mantêm lembrete sem reabrir; clique não grava no banco. Telas 390/1440 sem transbordamento.');
  const externo = await criar('Recife');
  await p.clicar('#contato-pedido-dialog [data-action=contato-pedido-abrir]');
  assert.ok(await p.avaliar('new URL(aberturasContato.at(-1)[0]).searchParams.get("text").includes("Transporte fora de Caruaru cobrado à parte")'));
  await p.avaliar('LuaKids.contatoPedido.aposRegistro(' + JSON.stringify(externo) + ');LuaKids.navegacao.renderizarPagina()');
  await p.enviar('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await p.enviar('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await p.esperar('!document.querySelector("#contato-pedido-dialog").open', 'Escape fecha');
  const [pedido] = await pedir('/rest/v1/pedidos_clientes?select=id,codigo&id=eq.' + (await p.avaliar('LuaKids.pedidosConta.obterPedido(' + JSON.stringify(externo) + ').bancoId')), sessoes[0]);
  const rpc = (nome, extras = {}) => pedir('/rest/v1/rpc/' + nome, sessoes[2], { p_administrador_id: sessoes[2].user.id, p_pedido_id: pedido.id, ...extras });
  await rpc('confirmar_pedido');
  await p.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(externo)}).status==='confirmado'`, 'confirmação por realtime');
  await p.clicar('.contato-pedido-lembrete [data-action=contato-pedido-abrir]');
  assert.ok(await p.avaliar('new URL(aberturasContato.at(-1)[0]).searchParams.get("text").includes("já foi confirmado")'));
  const [confirmado] = await pedir('/rest/v1/pedidos_clientes?select=pagamento_versao&id=eq.' + pedido.id, sessoes[0]);
  await rpc('registrar_pagamento_pedido', { p_operacao_id: randomUUID(), p_versao_base: confirmado.pagamento_versao, p_acao: 'receber' });
  await p.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(externo)}).payment.status==='pago' && !document.querySelector('.contato-pedido-lembrete')`, 'pagamento remove convite');
  await conferirConteudo(p);
  await p.clicar('aside [data-action=contato-pedido-abrir]');
  assert.ok(await p.avaliar('!new URL(aberturasContato.at(-1)[0]).searchParams.get("text").includes("combinar o pagamento")'));
  await rpc('cancelar_pedido', { p_motivo: 'Cancelamento de fixture' });
  await p.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(externo)}).status==='cancelado'`, 'cancelamento por realtime');
  await conferirConteudo(p);
  await p.clicar('aside [data-action=contato-pedido-abrir]');
  assert.ok(await p.avaliar('!new URL(aberturasContato.at(-1)[0]).searchParams.get("text").includes("combinar o pagamento")'));
  ok('Caruaru/Recife, Escape, confirmado aguardando pagamento e atualizações realtime: pago/cancelado removem o lembrete e usam contato genérico.');
  await p.navegar('pedido/' + id);
  await p.avaliar('LuaKids.contatoPedido.aposRegistro(' + JSON.stringify(id) + ');LuaKids.navegacao.renderizarPagina()');
  await entrar(sessoes[1]);
  assert.equal(await p.avaliar('document.querySelector("#contato-pedido-dialog").open'), false);
  const aberturas = await p.avaliar('aberturasContato.length');
  assert.equal(await p.avaliar(`(() => {try {LuaKids.contatoPedido.abrirWhatsApp(${JSON.stringify(id)});return false;}catch{return true;}})()`), true);
  assert.equal(await p.avaliar('aberturasContato.length'), aberturas);
  await p.esperar('!document.querySelector(".contato-pedido-lembrete")', 'outra conta não tem contato do pedido');
  assert.equal((await pedir('/rest/v1/pedidos_clientes?select=codigo&codigo=eq.' + id, sessoes[1])).length, 0);
  assert.equal(navegador.erros.length, 0);
  assert.ok(!navegador.requisicoes.some(r => r.url.startsWith('https://wa.me/')));
  ok('Troca de conta fecha o diálogo e recusa ação antiga; RLS isola o pedido e nenhum WhatsApp é aberto pelo teste.');
})().catch(e => { console.error('Falha no contato local:', e.message); process.exitCode = 1; }).finally(async () => {
  await navegador?.fechar().catch(() => {}); servidor?.kill();
  try {
    if (antes) {
      const criados = consulta(`select codigo from public.pedidos_clientes where observacoes=${sql(marcador)}`);
      alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};delete from public.produtos where id=${sql(modelo)};`);
      assert.deepEqual(capturar(), antes); preservados = true;
      const maior = Math.max(...criados.map(p => Number(p.codigo.slice(3))));
      if (criados.length && Number(consulta('select last_value::text valor from public.pedidos_clientes_numero_seq')[0].valor) === maior) {
        alterar(`lock table public.pedidos_clientes in access exclusive mode;
          if (select last_value from public.pedidos_clientes_numero_seq)=${maior} then
            perform setval('public.pedidos_clientes_numero_seq',${sql(sequencia.valor)}::bigint,${sequencia.usada});
          else raise exception 'A numeração mudou; preserve o contador atual.'; end if;`);
        sequenciaPreservada = true;
      }
      ok('Fixtures removidas; pedidos, estoques, cadastros e permissões anteriores preservados.');
    }
  } catch(e) { console.error('Falha na limpeza local:', e.message); process.exitCode = 1; }
  for (const s of sessoes) try { await pedir('/auth/v1/logout?scope=local', s, {}); } catch {}
  if (!process.exitCode) fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261205_contato_pedido_local.json'), JSON.stringify({
    data: new Date().toISOString(), ambiente: 'Docker local', resultado: 'aprovado', cenarios,
    dadosAnterioresPreservados: preservados, sequenciaPreservada,
    limites: ['Sem SMS real ou envio de WhatsApp.', 'Sem migração, alteração online ou pacote de publicação.'],
  }, null, 2) + '\n');
});
