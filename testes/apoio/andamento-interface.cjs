/** Interface de andamento com sessões reais e navegadores isolados, sem SMS. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { spawn } = require('node:child_process');
const { abrirNavegador, pausa } = require('./navegador.cjs');
const raiz = path.resolve(__dirname, '../..'), origem = 'http://127.0.0.1:5201';
module.exports = async ({ sessoes, pedidos, modelo, avancar, ler, aprovado }) => {
  let servidor, navegador, cliente; const verificacoes = [], capturas = [];
  const registrar = texto => { verificacoes.push(texto); aprovado('Interface: ' + texto); };
  try {
    servidor = spawn(process.execPath, ['servidor.mjs', '--login-local'], { cwd: raiz,
      env: { ...process.env, PORT: '5201' }, windowsHide: true, stdio: 'ignore' });
    let iniciado = false;
    for (let vez = 0; vez < 120; vez++) { try { iniciado = (await fetch(origem)).ok; } catch {} if (iniciado) break; await pausa(100); }
    assert.ok(iniciado); navegador = await abrirNavegador(9270); cliente = await abrirNavegador(9271);
    const p = navegador.pagina, q = cliente.pagina;
    await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      const original=window.fetch.bind(window);
      window.fetch=async(url,opcoes)=>{
        const caminho=String(url?.url||url),avanco=caminho.includes('/rest/v1/rpc/avancar_pedido');
        if(avanco&&window.modoAvanco==='antes')return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
        if(caminho.includes('/rest/v1/pedidos_clientes?')&&window.falharHistoricoAvanco)return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
        const consulta=caminho.includes('/rest/v1/pedidos_clientes?');
        const atrasarConsulta=consulta&&window.atrasarHistoricoAvanco;if(atrasarConsulta)window.atrasarHistoricoAvanco=false;
        const atrasar=avanco&&window.modoAvanco==='atrasar';if(atrasar)window.modoAvanco='';
        const resposta=await original(url,opcoes);
        if(atrasarConsulta){window.historicoAvancoPendente=true;await new Promise(resolve=>window.liberarHistoricoAvanco=()=>{window.historicoAvancoPendente=false;resolve();});}
        if(avanco&&window.modoAvanco==='depois'){window.modoAvanco='';return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});}
        if(atrasar){window.avancoPendente=true;await new Promise(resolve=>window.liberarAvanco=()=>{window.avancoPendente=false;resolve();});}
        return resposta;
      };
    })()` });
    const iniciar = async pagina => {
      await pagina.enviar('Page.navigate', { url: origem + '/#/painel' });
      await pagina.esperar('window.LuaKids?.administracao && !LuaKids.autenticacao.obterConta().carregando', 'loja iniciar');
    };
    await iniciar(p); await iniciar(q);
    assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-avancar]")'));
    const entrar = async (pagina, sessao) => {
      await pagina.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
      await pagina.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando', 'sessão conferida');
    };
    for (const sessao of sessoes.slice(0, 2)) {
      await entrar(p, sessao); await p.navegar('painel/pedido/' + pedidos[0].codigo);
      assert.ok(await p.avaliar('document.body.textContent.includes("Acesso exclusivo") && !document.querySelector("[data-action=administracao-avancar]")'));
    }
    registrar('Visitante e clientes A/B não recebem controles administrativos de andamento.');
    await entrar(p, sessoes[2]); await entrar(q, sessoes[0]);
    const abrir = async indice => {
      await p.navegar('painel/pedido/' + pedidos[indice].codigo);
      await p.esperar('!!document.querySelector("[data-action=administracao-avancar]")', 'próxima etapa disponível');
    };
    const acionar = async () => { await p.clicar('[data-action=administracao-avancar]'); await p.clicar('[data-action=dialogo-confirmar]'); };
    const esperar = async (indice, status) => p.esperar(`!LuaKids.administracao.obterSituacao().ocupado && LuaKids.administracao.obterPedido(${JSON.stringify(pedidos[indice].codigo)})?.status===${JSON.stringify(status)}`, 'andamento ' + status);
    const estoqueTela = () => p.avaliar(`LuaKids.catalogoDados.listar().find(produto=>produto.id===${JSON.stringify(modelo)}).stock`);
    await abrir(0); const quantidade = await estoqueTela();
    await p.clicar('[data-action=administracao-avancar]'); await p.clicar('[data-action=dialogo-voltar]');
    assert.equal((await ler(sessoes[0], pedidos[0]))[0].status, 'confirmado');
    await acionar(); await esperar(0, 'preparando');
    assert.ok(await p.avaliar('document.querySelectorAll(".timeline li").length===4 && document.querySelector("[data-action=administracao-avancar]").dataset.status==="enviado" && !!document.querySelector("[data-action=administracao-cancelar]")'));
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: 390, height: 1000, deviceScaleFactor: 1, mobile: true });
    await p.avaliar('document.fonts.ready.then(()=>true)');
    assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'));
    const preparado = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(raiz, '.cache/preparando-administrador-390.png'), Buffer.from(preparado.data, 'base64'));
    capturas.push('.cache/preparando-administrador-390.png');
    await p.clicar('[data-action=administracao-avancar]');
    assert.ok(await p.avaliar('document.querySelector("#dialogo-aviso").textContent.includes("cancelamento pelo painel fica bloqueado")'));
    const dialogo = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(raiz, '.cache/enviar-dialogo-390.png'), Buffer.from(dialogo.data, 'base64'));
    capturas.push('.cache/enviar-dialogo-390.png');
    await p.clicar('[data-action=dialogo-confirmar]'); await esperar(0, 'enviado');
    assert.ok(await p.avaliar('document.querySelectorAll(".timeline li").length===5 && !document.querySelector("[data-action=administracao-cancelar]") && document.querySelector("[data-action=administracao-avancar]").dataset.status==="entregue"'));
    await acionar(); await esperar(0, 'entregue'); assert.equal(await estoqueTela(), quantidade);
    assert.ok(await p.avaliar('document.querySelectorAll(".timeline li").length===6 && !document.querySelector("[data-action=administracao-avancar]") && !document.querySelector("[data-action=administracao-cancelar]")'));
    await p.recarregar(); await p.esperar('LuaKids.administracao.obterSituacao().pronto && !!document.querySelector(".order-heading")', 'entregue após recarga');
    assert.ok(await p.avaliar('document.querySelector(".order-heading").textContent.includes("Entregue") && document.querySelectorAll(".timeline li").length===6'));
    await q.navegar('pedido/' + pedidos[0].codigo); await q.avaliar('window.dispatchEvent(new Event("focus"));true');
    await q.esperar('LuaKids.pedidosConta.obterPedido(' + JSON.stringify(pedidos[0].codigo) + ')?.status==="entregue"', 'cliente retomar e ler entregue');
    await q.esperar('!!document.querySelector(".order-heading")', 'detalhe cliente atualizado');
    assert.ok(await q.avaliar('document.querySelector(".order-heading").textContent.includes("Entregue") && document.querySelectorAll(".timeline li").length===6 && !document.querySelector("[data-action=administracao-avancar]")'));
    await q.clicar('[data-action=message][data-kind=order]');
    assert.ok(await q.avaliar('document.querySelector("#message-text").value.includes("Status: Entregue")')); await q.clicar('[data-action=message-close]');
    registrar('Voltar não avança; sequência completa troca botões, preserva estoque, bloqueia cancelamento após envio e sobrevive à recarga. Cliente vê seis eventos, incluindo o pagamento e status na mensagem manual.');
    await abrir(1); await p.avaliar('window.modoAvanco="antes"'); await acionar();
    await p.esperar('!LuaKids.administracao.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("resultado")', 'falha antes de gravar');
    assert.equal((await ler(sessoes[1], pedidos[1]))[0].status, 'confirmado');
    await p.avaliar('window.modoAvanco=""'); await acionar(); await esperar(1, 'preparando');
    await acionar(); await esperar(1, 'enviado'); await p.avaliar('window.modoAvanco="depois"'); await acionar();
    await p.esperar('!LuaKids.administracao.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("resultado")', 'resposta perdida após gravar');
    assert.equal((await ler(sessoes[1], pedidos[1]))[0].status, 'entregue');
    assert.equal((await avancar(sessoes[2], pedidos[1], 'entregue')).status, 200);
    assert.ok(await p.avaliar('LuaKids.administracao.obterPedido(' + JSON.stringify(pedidos[1].codigo) + ').timeline.length===5 && !document.querySelector("[data-action=administracao-avancar]")'));
    registrar('Falha antes da API preserva etapa; resposta perdida após gravar é recuperada sem evento ou movimento duplicado.');
    await abrir(2); await p.avaliar('window.modoAvanco="atrasar"'); await acionar();
    await p.esperar('window.avancoPendente', 'resposta de avanço atrasada');
    assert.ok(await p.avaliar('document.querySelector("[data-action=administracao-avancar]").disabled && document.querySelector("[data-action=administracao-cancelar]").disabled'));
    await entrar(p, sessoes[0]); await p.avaliar('window.liberarAvanco();true'); await pausa(180);
    assert.ok(await p.avaliar('LuaKids.administracao.obterLista().length===0 && !document.querySelector(".order-heading") && !document.querySelector("[data-action=administracao-avancar]")'));
    assert.equal((await ler(sessoes[0], pedidos[2]))[0].status, 'preparando');
    // Outro navegador recupera o banco ao retomar foco; sem afirmar Realtime.
    await q.navegar('pedido/' + pedidos[2].codigo); await q.avaliar('window.dispatchEvent(new Event("focus"));true');
    await q.esperar('LuaKids.pedidosConta.obterPedido(' + JSON.stringify(pedidos[2].codigo) + ')?.status==="preparando"', 'outro navegador retomar histórico');
    registrar('Botões ocupados impedem novo clique; troca C→A descarta resposta administrativa. Outro navegador recupera o andamento ao retomar foco.');
    await entrar(p, sessoes[2]); await abrir(3);
    await p.avaliar('window.falharHistoricoAvanco=true;LuaKids.administracao.carregar();true');
    await p.esperar('!!LuaKids.administracao.obterSituacao().erro', 'falha no histórico');
    assert.ok(await p.avaliar('!document.querySelector(".order-heading") && !!document.querySelector("[data-action=administracao-recarregar]")'));
    await p.avaliar('window.falharHistoricoAvanco=false'); await p.clicar('[data-action=administracao-recarregar]');
    await p.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando', 'histórico recuperado');
    await p.avaliar('window.atrasarHistoricoAvanco=true;LuaKids.administracao.carregar();true');
    await p.esperar('window.historicoAvancoPendente', 'consulta anterior atrasada');
    await p.avaliar('window.modoAvanco="depois"'); await acionar();
    await p.esperar('!LuaKids.administracao.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("resultado")', 'releitura independente da consulta antiga');
    assert.equal((await ler(sessoes[0], pedidos[3]))[0].status, 'preparando');
    await p.avaliar('window.liberarHistoricoAvanco();true'); await pausa(200);
    assert.ok(await p.avaliar('LuaKids.administracao.obterPedido(' + JSON.stringify(pedidos[3].codigo) + ').status==="preparando"'));
    registrar('Resposta perdida força consulta nova; uma leitura anterior atrasada não regride o andamento confirmado pelo banco.');
    await p.navegar('painel'); await p.avaliar('document.querySelector("#admin-status").value="entregue";LuaKids.painel.atualizarTabelaPedidos()');
    assert.ok(await p.avaliar('document.querySelectorAll("#admin-table tbody tr").length>=2 && [...document.querySelectorAll("#admin-table tbody tr")].every(linha=>linha.textContent.includes("Entregue"))'));
    // Regressão das operações compartilhadas: confirmar e cancelar continuam pela interface.
    await p.navegar('painel/pedido/' + pedidos[4].codigo);
    await p.esperar('!!document.querySelector("[data-action=administracao-confirmar]")', 'pedido aguardando para confirmar');
    const antesConfirmar = await estoqueTela();
    await p.clicar('[data-action=administracao-confirmar]'); await p.clicar('[data-action=dialogo-confirmar]');
    await esperar(4, 'confirmado'); await require('./pagamento-local.cjs')(sessoes[2], pedidos[4].pedido_id); await p.avaliar('LuaKids.administracao.recarregar()'); assert.equal(await estoqueTela(), antesConfirmar - 2);
    // Uma segunda aba da mesma sessão administrativa recebe aviso, sem recarga manual.
    const aba = await navegador.novaPagina(origem + '/#/painel/pedido/' + pedidos[4].codigo);
    await aba.esperar('window.LuaKids?.administracao?.obterSituacao().pronto && !!document.querySelector(".order-heading")', 'outra aba administrativa');
    await abrir(4); await acionar(); await esperar(4, 'preparando');
    await aba.esperar('LuaKids.administracao.obterPedido(' + JSON.stringify(pedidos[4].codigo) + ')?.status==="preparando"', 'aviso entre abas');
    await p.clicar('[data-action=administracao-cancelar]'); await p.preencher('#dialogo-motivo', 'Cancelamento de teste local'); await p.clicar('[data-action=dialogo-confirmar]');
    await esperar(4, 'cancelado'); assert.equal(await estoqueTela(), antesConfirmar);
    assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-confirmar]") && !document.querySelector("[data-action=administracao-avancar]") && !document.querySelector("[data-action=administracao-cancelar]")'));
    registrar('Regressão: confirmar reserva duas grades; cancelar em preparação devolve essas grades e remove os controles, sem desconto adicional no avanço.');
    registrar('Falha de histórico não usa exemplos; filtros refletem Entregue e outra aba da mesma origem recebe o andamento.');
    for (const [pagina, tipo, codigo] of [[p, 'administrador', pedidos[0].codigo], [q, 'cliente', pedidos[0].codigo]]) {
      await pagina.navegar((tipo === 'administrador' ? 'painel/pedido/' : 'pedido/') + codigo);
      await pagina.esperar('!!document.querySelector(".order-heading")', 'detalhe para captura'); await pagina.enviar('Page.bringToFront');
      for (const largura of [390, 1440]) {
        await pagina.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 1000, deviceScaleFactor: 1, mobile: largura < 500 });
        await pagina.avaliar('document.querySelector("#toast").classList.remove("visible");Promise.race([Promise.all([...document.images].map(imagem=>{imagem.loading="eager";return imagem.decode()})).then(()=>document.fonts.ready).then(()=>true),new Promise((_,rejeitar)=>setTimeout(()=>rejeitar(new Error("Fotos não carregaram")),12000))])');
        assert.ok(await pagina.avaliar('document.documentElement.scrollWidth<=innerWidth'));
        const captura = await pagina.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
        const arquivo = '.cache/entregue-' + tipo + '-' + largura + '.png';
        fs.writeFileSync(path.join(raiz, arquivo), Buffer.from(captura.data, 'base64')); capturas.push(arquivo);
      }
    }
    await p.avaliar('LuaKids.autenticacao.sair()'); await p.navegar('painel');
    assert.ok(await p.avaliar('!document.querySelector("#admin-table") && LuaKids.administracao.obterLista().length===0'));
    for (const instancia of [navegador, cliente]) {
      assert.deepEqual(instancia.erros, []); assert.ok(!instancia.respostas.some(r => r.url.includes('.supabase.co')));
      assert.ok(!instancia.respostas.some(r => /\.(js|css|png|jpg|woff2)(\?|$)/.test(r.url) && r.status >= 400));
    }
    registrar('Detalhes administrador/cliente em 390/1440px sem transbordamento; saída limpa o painel, sem exceções JS, recursos ausentes ou chamadas online.');
    return { resultado: 'aprovado', verificacoes, capturas, excecoesJavascript: 0, chamadasOnline: 0,
      limite: 'Falhas/atrasos simulados exercitam a interface; segurança, sequência e movimentos conferidos diretamente na API.' };
  } finally { if (navegador) await navegador.fechar(); if (cliente) await cliente.fechar(); servidor?.kill(); }
};
