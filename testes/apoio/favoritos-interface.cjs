/** Percursos de favoritos com sessões reais de teste fornecidas só em memória. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { abrirNavegador, pausa } = require('./navegador.cjs');
const raiz = path.resolve(__dirname, '../..');
const origem = 'http://127.0.0.1:5195';
const chaveAuth = 'lua-kids:auth:local:v1';
const vestido = 'vestido-3-babados-laco', conjunto = 'conjunto-basico', cereja = 'conjunto-cereja';
const botao = id => '[data-action="favorite"][data-id="' + id + '"]';

module.exports = async ({ sessoes, ler, requisitar, aprovado }) => {
  let servidor, navegador, limpo;
  const capturas = [], verificacoes = [];
  const registrar = descricao => { verificacoes.push(descricao); aprovado('Interface: ' + descricao); };
  try {
    servidor = spawn(process.execPath, ['servidor.mjs', '--login-local'], {
      cwd: raiz, env: { ...process.env, PORT: '5195' }, windowsHide: true, stdio: 'ignore',
    });
    let pronto = false;
    for (let tentativa = 0; tentativa < 100; tentativa++) {
      try { pronto = (await fetch(origem + '/js/configuracao-autenticacao.js')).ok; } catch { /* Inicialização. */ }
      if (pronto) break;
      await pausa(100);
    }
    assert.ok(pronto);
    navegador = await abrirNavegador(9263);
    const p = navegador.pagina;
    // Falhas/atrasos simulam conexão/concorrência na interface. RLS é conferida separadamente na API.
    await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      const original = window.fetch.bind(window);
      window.fetch = async (url, opcoes) => {
        const favorito = String(url?.url || url).includes('/rest/v1/favoritos_clientes');
        const metodo = opcoes?.method || url?.method || 'GET';
        if (favorito && ((window.favoritosFalharLeitura && metodo === 'GET') ||
          (window.favoritosFalharEscrita && ['POST','DELETE'].includes(metodo))))
          return new Response(JSON.stringify({code:'42501',message:'Falha simulada'}), {status:403,headers:{'Content-Type':'application/json'}});
        const atrasar = favorito && window.favoritosAtrasar === metodo;
        if (atrasar) window.favoritosAtrasar = '';
        const resposta = await original(url, opcoes);
        if (atrasar) {
          window.favoritosRespostaPendente = true;
          await new Promise(resolve => { window.favoritosLiberar = resolve; });
          window.favoritosRespostaPendente = false;
        }
        return resposta;
      };
    })()` });
    const iniciar = async pagina => {
      await pagina.enviar('Page.navigate', { url: origem + '/#/catalogo' });
      await pagina.esperar('window.LuaKids?.catalogoDados?.obterSituacao().pronto && !LuaKids.autenticacao.obterConta().carregando', 'loja local iniciar');
    };
    const entrar = async (pagina, sessao) => {
      // Sessão obtida por OTP real da API local. Nenhuma credencial é escrita em arquivo/log.
      await pagina.avaliar(`localStorage.setItem(${JSON.stringify(chaveAuth)},${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
      await pagina.esperar(`LuaKids.autenticacao.obterConta().id===${JSON.stringify(sessao.user.id)} && LuaKids.favoritos.obterSituacao().pronto`, 'favoritos da sessão carregar');
    };
    const esperarIds = (pagina, ids) => pagina.esperar(`JSON.stringify(LuaKids.favoritos.obterIds().slice().sort())===${JSON.stringify(JSON.stringify(ids.slice().sort()))} && !LuaKids.favoritos.obterSituacao().ocupado`, 'lista de favoritos confirmada');
    const clicar = async (pagina, id) => {
      await pagina.esperar(`!!document.querySelector(${JSON.stringify(botao(id))}) && !document.querySelector(${JSON.stringify(botao(id))}).disabled`, 'coração disponível');
      await pagina.clicar(botao(id));
    };
    await iniciar(p);
    await clicar(p, conjunto); await esperarIds(p, [conjunto]);
    assert.equal((await ler(sessoes[0])).length, 0);
    await p.avaliar(`LuaKids.armazenamento.alterarEstado(e=>{e.favoritesByCustomer[${JSON.stringify('auth-local:' + sessoes[0].user.id)}]=[${JSON.stringify(cereja)}]});LuaKids.sacola.adicionarGrade('${vestido}',2);LuaKids.estrutura.renderizarCabecalho()`);
    const sacola = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)');
    await entrar(p, sessoes[0]); await esperarIds(p, []);
    registrar('favoritos do visitante e lista antiga de teste não são importados para a conta.');
    await clicar(p, vestido); await esperarIds(p, [vestido]);
    assert.deepEqual((await ler(sessoes[0])).map(f => f.produto_id), [vestido]);
    assert.deepEqual(await p.avaliar(`LuaKids.armazenamento.obterEstado().favoritesByCustomer[${JSON.stringify('auth-local:' + sessoes[0].user.id)}]`), [cereja]);
    await p.recarregar(); await p.esperar('LuaKids.favoritos.obterSituacao().pronto', 'favoritos recuperar após recarga');
    await esperarIds(p, [vestido]);
    assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)'), sacola);
    registrar('guardar grava na API; recarregar recupera do banco e preserva a sacola.');

    const aba = await navegador.novaPagina(origem + '/#/favoritos');
    await aba.esperar('window.LuaKids?.favoritos?.obterSituacao().pronto', 'segunda aba recuperar a conta');
    await clicar(p, vestido); await esperarIds(p, []); await esperarIds(aba, []);
    await clicar(p, vestido); await esperarIds(p, [vestido]); await esperarIds(aba, [vestido]);
    const { targetInfo } = await aba.enviar('Target.getTargetInfo');
    await p.enviar('Target.closeTarget', { targetId: targetInfo.targetId });
    await p.enviar('Page.bringToFront');
    registrar('outra aba da mesma origem atualiza os favoritos após guardar/remover.');

    limpo = await abrirNavegador(9264); const p2 = limpo.pagina;
    await iniciar(p2); await entrar(p2, sessoes[0]); await esperarIds(p2, [vestido]);
    await clicar(p2, vestido); await esperarIds(p2, []);
    await p.avaliar("window.dispatchEvent(new Event('focus'))"); await esperarIds(p, []);
    registrar('outro navegador sem dados da loja recupera a lista; remoção chega ao primeiro ao retomar foco.');

    await p.avaliar('window.favoritosFalharEscrita=true'); await clicar(p, vestido);
    await p.esperar('!LuaKids.favoritos.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("Não foi possível")', 'erro ao guardar');
    await esperarIds(p, []); assert.equal((await ler(sessoes[0])).length, 0);
    await p.avaliar('window.favoritosFalharEscrita=false'); await clicar(p, vestido); await esperarIds(p, [vestido]);
    await p.avaliar('window.favoritosFalharEscrita=true'); await clicar(p, vestido);
    await p.esperar('!LuaKids.favoritos.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("remover")', 'erro ao remover');
    await esperarIds(p, [vestido]); assert.equal((await ler(sessoes[0])).length, 1);
    await p.avaliar('window.favoritosFalharEscrita=false');
    registrar('falhas ao guardar/remover não anunciam sucesso nem alteram a seleção confirmada.');

    await p.navegar('favoritos');
    await p.avaliar('window.favoritosFalharLeitura=true;LuaKids.favoritos.carregar();true');
    await p.esperar('!!LuaKids.favoritos.obterSituacao().erro', 'erro de leitura');
    assert.ok(await p.avaliar('!!document.querySelector("[data-action=favoritos-recarregar]") && LuaKids.favoritos.obterIds().includes("' + vestido + '")'));
    await p.avaliar('window.favoritosFalharLeitura=false'); await p.clicar('[data-action=favoritos-recarregar]');
    await p.esperar('LuaKids.favoritos.obterSituacao().pronto && !LuaKids.favoritos.obterSituacao().carregando', 'leitura recuperar');
    // Em nova carga, falhar a primeira leitura não pode completar a conta com a lista local.
    await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: 'window.favoritosFalharLeitura=sessionStorage.getItem("teste-falha-favoritos")==="sim";' });
    await p.avaliar('sessionStorage.setItem("teste-falha-favoritos","sim")'); await p.recarregar();
    await p.esperar('!!LuaKids.favoritos.obterSituacao().erro', 'recarga com erro de leitura');
    assert.deepEqual(await p.avaliar('LuaKids.favoritos.obterIds()'), []);
    await p.avaliar('sessionStorage.removeItem("teste-falha-favoritos");window.favoritosFalharLeitura=false');
    await p.clicar('[data-action=favoritos-recarregar]'); await esperarIds(p, [vestido]);
    registrar('falha de leitura oferece nova tentativa e não usa a lista antiga; recuperação mantém os dados do banco.');

    await p.avaliar('window.favoritosAtrasar="GET";LuaKids.favoritos.carregar();true');
    await p.esperar('window.favoritosRespostaPendente', 'consulta de A atrasada');
    await entrar(p, sessoes[1]); await esperarIds(p, []);
    await p.avaliar('window.favoritosLiberar();true'); await pausa(200); await esperarIds(p, []);
    assert.ok(!await p.avaliar('document.body.textContent.includes("Vestido 3 babados + laço")'));
    await p.navegar('catalogo'); await clicar(p, conjunto); await esperarIds(p, [conjunto]);
    assert.deepEqual((await ler(sessoes[1])).map(f => f.produto_id), [conjunto]);
    registrar('troca A/B durante leitura descarta a resposta antiga e mantém listas separadas.');

    await entrar(p, sessoes[0]); await esperarIds(p, [vestido]);
    await clicar(p, vestido); await esperarIds(p, []);
    await p.avaliar('window.favoritosAtrasar="POST"'); await clicar(p, vestido);
    await p.esperar('window.favoritosRespostaPendente', 'gravação de A atrasada');
    assert.ok(await p.avaliar('LuaKids.favoritos.obterSituacao().ocupado && document.querySelector(' + JSON.stringify(botao(vestido)) + ').disabled'));
    await entrar(p, sessoes[1]); await esperarIds(p, [conjunto]);
    await p.avaliar('window.favoritosLiberar();true'); await pausa(200); await esperarIds(p, [conjunto]);
    assert.deepEqual((await ler(sessoes[1])).map(f => f.produto_id), [conjunto]);
    assert.deepEqual((await ler(sessoes[0])).map(f => f.produto_id), [vestido]);
    registrar('gravação pendente bloqueia novo clique; troca de conta não aplica a resposta à conta seguinte.');

    // A confirmação de duplicata de outra aba usa INSERT + SELECT, sem privilégios de UPDATE.
    await entrar(p, sessoes[0]); await esperarIds(p, [vestido]);
    const salvoOutraAba = await requisitar('/rest/v1/favoritos_clientes', { metodo: 'POST', sessao: sessoes[0], corpo: { produto_id: conjunto } });
    assert.equal(salvoOutraAba.status, 201); await clicar(p, conjunto); await esperarIds(p, [vestido, conjunto]);
    assert.equal((await ler(sessoes[0])).length, 2);
    registrar('favorito já criado em outra aba é confirmado sem duplicar ou conceder UPDATE.');
    await p.navegar('favoritos');
    for (const largura of [390, 1440]) {
      console.log('Conferindo layout de favoritos em ' + largura + 'px.');
      await p.enviar('Page.bringToFront');
      await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 1000, deviceScaleFactor: 1, mobile: largura < 500 });
      await p.avaliar('Promise.race([Promise.all([...document.images].map(async i=>{i.loading="eager";await i.decode();})).then(()=>document.fonts.ready).then(()=>true),new Promise((_,rejeitar)=>setTimeout(()=>rejeitar(new Error("Fotos/fontes não concluíram o carregamento para a captura")),12000))])');
      assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'));
      const captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
      const nome = '.cache/favoritos-conta-' + largura + '.png';
      fs.writeFileSync(path.join(raiz, nome), Buffer.from(captura.data, 'base64')); capturas.push(nome);
    }
    assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)'), sacola);
    await p.avaliar('LuaKids.armazenamento.reiniciarDemonstracao();LuaKids.autenticacao.restaurarProjecao();LuaKids.navegacao.renderizarPagina(false)');
    await esperarIds(p, [vestido, conjunto]);
    registrar('390/1440px sem transbordamento; sacola preservada nos percursos e reinício demo preserva favoritos da conta.');
    await p.avaliar('LuaKids.autenticacao.sair()');
    await p.esperar('!LuaKids.autenticacao.obterConta().id', 'sair da conta');
    assert.deepEqual(await p.avaliar('LuaKids.favoritos.obterIds()'), []);
    assert.equal((await ler(sessoes[0])).length, 2);
    registrar('saída esconde favoritos da conta e mantém os registros no banco.');
    for (const n of [navegador, limpo]) {
      assert.deepEqual(n.erros, []);
      assert.ok(!n.respostas.some(r => r.url.includes('.supabase.co')));
      assert.ok(!n.respostas.some(r => /\/auth\/v1\/otp/.test(r.url)));
      assert.ok(!n.respostas.some(r => /\.(js|css|jpg|png|woff2)(\?|$)/.test(r.url) && r.status >= 400));
    }
    return { resultado: 'aprovado', verificacoes, capturas, excecoesJavascript: 0, chamadasOnline: 0,
      autenticacao: 'Sessões obtidas por OTP na API local e reutilizadas só em memória nos navegadores isolados.' };
  } finally {
    if (navegador) await navegador.fechar();
    if (limpo) await limpo.fechar();
    servidor?.kill();
  }
};
