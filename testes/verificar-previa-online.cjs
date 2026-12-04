/** Prévia sem Docker: consulta pública real, navegação, isolamento e pacote para o Mac. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { spawn, execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const raiz = path.resolve(__dirname, '..');
const endereco = 'http://127.0.0.1:5198';
const relatorio = 'supabase/evidencias/20261204_previa_online.json';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const publico = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(publico.URL, 'https://emzmtlpibcripzhzgrgx.supabase.co');
assert.ok(publico.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));
const evidencia = { data: new Date().toISOString(), ambiente: 'Supabase online de desenvolvimento; Chromium isolado no Windows',
  resultado: 'em conferência', cenarios: [], chamadasDiretas: [], limites: [
    'Sem autenticação online, SMS, CAPTCHA, administrador real, pedidos ou uploads oficiais.',
    'Falha de rede, vazio, preço, HTML e caminho inválido são simulados somente na interface.',
    'Prévia por arquivo e por HTTP conferida no Chromium Windows, não no Safari/macOS físico.',
    'Catálogo e fotos públicos; a cópia para o Mac não leva sacolas/pedidos de outro navegador.',
  ] };
if (fs.existsSync(path.join(raiz, relatorio))) {
  const anterior = JSON.parse(fs.readFileSync(path.join(raiz, relatorio), 'utf8'));
  evidencia.rodadasAnteriores = [...(anterior.rodadasAnteriores || []), {
    data: anterior.data, resultado: anterior.resultado, falha: anterior.falha,
    cenariosConcluidos: anterior.cenarios.length,
  }];
}
let servidor, servidorDemo, navegador;
const salvar = () => fs.writeFileSync(path.join(raiz, relatorio), JSON.stringify(evidencia, null, 2) + '\n');
async function consultar(caminho) {
  const r = await fetch(publico.URL + caminho, { headers: { apikey: publico.CHAVE_PUBLICAVEL },
    redirect: 'error', signal: AbortSignal.timeout(15000) });
  evidencia.chamadasDiretas.push({ metodo: 'GET', caminho, status: r.status, credencial: 'chave publicável, sem sessão' });
  return r;
}
const catalogo = async () => {
  const r = await consultar('/rest/v1/produtos?select=*,fotos_produtos(*)&order=id.asc');
  assert.equal(r.status, 200); return r.json();
};
async function aguardarServidor(origem) {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(origem)).status === 200) return; } catch { /* Inicialização. */ }
    await pausa(100);
  }
  throw new Error('Servidor da prévia não iniciou.');
}
async function conferir(p, expressao, descricao) {
  assert.ok(await p.avaliar(expressao), descricao);
  evidencia.cenarios.push(descricao); console.log('OK: ' + descricao);
}
const instrumentacao = `(() => {
  const original = window.fetch.bind(window);
  window.requisicoesDaPrevia = [];
  window.fetch = async (url, opcoes = {}) => {
    const caminho = String(url?.url || url), metodo = opcoes.method || 'GET';
    window.requisicoesDaPrevia.push({ caminho, metodo });
    if (caminho.includes('/rest/v1/produtos?')) {
      const modo = sessionStorage.getItem('teste:previa');
      if (modo === 'falha') return new Response('{}', { status: 503 });
      const r = await original(url, opcoes);
      if (!r.ok || !modo) return r;
      let linhas = await r.json();
      if (modo === 'vazio') linhas = [];
      if (modo === 'preco') linhas = linhas.map(p => ({ ...p, preco_grade_centavos: p.preco_grade_centavos + 500 }));
      if (modo === 'html') linhas = linhas.map(p => ({ ...p, nome: '<img src=x onerror="window.codigoIndevido=1">' }));
      if (modo === 'url') linhas = linhas.map(p => ({ ...p, fotos_produtos: [{ ordem: 0, caminho: 'https://exemplo.invalid/foto.jpg' }] }));
      return new Response(JSON.stringify(linhas), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return original(url, opcoes);
  };
})();`;

(async () => {
  const antes = await catalogo();
  assert.deepEqual(antes.map(p => p.id), ['conjunto-basico', 'conjunto-cereja', 'vestido-3-babados-laco']);
  evidencia.catalogoAntes = { sha256: hash(JSON.stringify(antes)), produtos: antes.length,
    fotos: antes.reduce((n, p) => n + p.fotos_produtos.length, 0) };
  for (const tabela of ['perfis_clientes', 'enderecos_clientes', 'pedidos_clientes', 'comprovantes_pedidos']) {
    const r = await consultar('/rest/v1/' + tabela + '?select=*&limit=1');
    assert.ok([401, 403].includes(r.status)); assert.equal((await r.json()).code, '42501');
  }
  const auth = await consultar('/auth/v1/settings'); assert.equal(auth.status, 200);
  const provedores = await auth.json();
  assert.equal(provedores.external.phone, true); assert.equal(provedores.external.email, false);
  assert.equal(provedores.phone_autoconfirm, false);
  evidencia.cenarios.push('API pública lê catálogo; dados privados recusados ao visitante; telefone habilitado com confirmação e sem email, mas Auth da prévia comum permanece desativado');

  // Verifica a seleção de fonte sem iniciar, parar ou consultar qualquer container.
  for (const [acesso, esperado] of [[{ habilitada: true, catalogoLocal: true, ambiente: 'local', url: 'http://127.0.0.1:54321' }, 'local'],
    [{ habilitada: true, catalogoLocal: false, ambiente: 'local', url: 'http://127.0.0.1:54321' }, 'demonstracao']]) {
    const c = { window: { LuaKids: { configuracao: contexto.window.LuaKids.configuracao, configuracaoAutenticacao: acesso } },
      location: { protocol: 'http:', hostname: '127.0.0.1' } };
    vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/servicos/catalogo-dados.js'), 'utf8'), c);
    assert.equal(c.window.LuaKids.catalogoDados.ambiente, esperado);
  }
  evidencia.cenarios.push('Modos Docker e regressão demonstrativa conservam sua seleção explícita de fonte');

  servidor = spawn(process.execPath, ['servidor.mjs'], { cwd: raiz, env: { ...process.env, PORT: '5198' }, windowsHide: true, stdio: 'ignore' });
  await aguardarServidor(endereco);
  navegador = await abrirNavegador(9262);
  const p = navegador.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: instrumentacao });
  await p.enviar('Page.navigate', { url: endereco });
  const pronta = () => p.esperar('window.LuaKids?.catalogoDados?.obterSituacao().pronto && !!LuaKids.armazenamento.obterEstado()', 'catálogo online e sacola prontos', 25000);
  await pronta();
  await conferir(p, `LuaKids.catalogoDados.ambiente==='online' && !LuaKids.autenticacao.ativa &&
    !LuaKids.pedidosConta.ativo && !LuaKids.administracao.ativo && LuaKids.catalogoDados.listar().length===3 &&
    document.querySelector('.demo-bar').textContent.includes('Pedidos e painel são demonstrações')`, 'Catálogo real online com login e operações oficiais desativados');
  const guardado = JSON.stringify({ cart: { 'vestido-flor-de-lua': 2 }, marcador: 'Demonstração anterior' });
  const docker = JSON.stringify({ cart: { 'vestido-3-babados-laco': 3 }, marcador: 'Docker anterior' });
  await p.avaliar(`localStorage.setItem('lua-kids:prototype:v1',${JSON.stringify(guardado)});localStorage.setItem('lua-kids:prototype:v1:catalogo-local',${JSON.stringify(docker)})`);
  await p.recarregar(); await pronta();
  await conferir(p, `LuaKids.armazenamento.chaveArmazenamento==='lua-kids:prototype:v1:catalogo-online' &&
    localStorage.getItem('lua-kids:prototype:v1')===${JSON.stringify(guardado)} &&
    localStorage.getItem('lua-kids:prototype:v1:catalogo-local')===${JSON.stringify(docker)} &&
    !LuaKids.armazenamento.obterEstado().orders.length`, 'Sacola online separada sem sobrescrever demonstração antiga ou Docker');
  await p.navegar('catalogo');
  await conferir(p, `document.querySelectorAll('#catalog-grid .product-card').length===3 && !document.body.textContent.includes('Vestido Flor de Lua')`, 'Três modelos reais na vitrine, sem produtos de exemplo');
  const fotos = [];
  for (const produto of antes) {
    await p.navegar('produto/' + produto.id);
    for (let i = 0; i < produto.fotos_produtos.length; i++) {
      if (produto.fotos_produtos.length > 1) await p.clicar('[data-action=produto-foto][data-indice="' + i + '"]');
      await p.esperar('document.querySelector("#foto-principal-produto")?.naturalWidth>0', 'foto pública online carregar', 25000);
      const url = await p.avaliar('document.querySelector("#foto-principal-produto").src');
      assert.ok(url.startsWith(publico.URL + '/storage/v1/object/public/fotos-produtos/')); fotos.push(url);
    }
  }
  assert.equal(new Set(fotos).size, 6); evidencia.fotosCarregadas = 6;
  evidencia.cenarios.push('Seis fotos online carregadas nas galerias, capa off preservada');
  await p.navegar('catalogo?q=natal&pecas=5&preco=ate150');
  await conferir(p, 'document.querySelectorAll("#catalog-grid .product-card").length===1', 'Busca e filtros encontram o vestido por tema/grade/preço');
  await p.navegar('catalogo');
  const card = '.product-card:has([data-action=card-foto][data-id="vestido-3-babados-laco"])';
  await p.clicar(card + ' [data-action=card-foto][data-step="1"]');
  await conferir(p, `document.querySelector(${JSON.stringify(card)}).textContent.includes('2 / 3')`, 'Setas discretas trocam fotos no próprio card');
  await p.navegar('produto/vestido-3-babados-laco');
  await p.clicar('.product-detail [data-action=favorite]'); await p.navegar('favoritos');
  await conferir(p, 'document.querySelectorAll(".product-card").length===1', 'Favorito real salvo somente no navegador da apresentação');
  await p.navegar('produto/vestido-3-babados-laco'); await p.clicar('[data-action=add-detail]');
  await p.clicar('[data-action=cart-open]');
  await conferir(p, 'document.querySelector("[data-action=checkout]").disabled', 'Sacola informa o mínimo antes do fechamento');
  await p.clicar('[data-action=cart-close]'); await p.navegar('finalizar');
  await conferir(p, '!document.querySelector("#checkout-form")', 'Uma grade de cinco vestidos não libera pedido abaixo do mínimo');
  await p.avaliar('LuaKids.sacola.adicionarGrade("vestido-3-babados-laco");LuaKids.estrutura.renderizarCabecalho()');
  const sacola = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)');
  await p.recarregar(); await pronta();
  assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)'), sacola);
  const modo = valor => p.avaliar(`sessionStorage.setItem('teste:previa',${JSON.stringify(valor)})`);
  await modo('falha'); await p.recarregar();
  await p.esperar('!!document.querySelector("[data-action=catalogo-recarregar]")', 'aviso de conexão');
  await conferir(p, `!document.querySelector('.product-card') && !document.body.textContent.includes('Vestido Flor de Lua') &&
    JSON.stringify(LuaKids.armazenamento.obterEstado().cart)===${JSON.stringify(sacola)}`, 'Falha de conexão preserva sacola e não usa produtos fictícios');
  await modo(''); await p.clicar('[data-action=catalogo-recarregar]'); await pronta();
  const atualizar = async () => { await p.avaliar('LuaKids.catalogoDados.carregar()'); await p.avaliar('LuaKids.armazenamento.atualizarCatalogo();LuaKids.navegacao.renderizarPagina(false)'); };
  await modo('vazio'); await atualizar(); await p.clicar('[data-action=cart-open]');
  await conferir(p, 'document.querySelector("[data-action=checkout]").disabled && document.querySelector("#cart-dialog").textContent.includes("Modelo indisponível")', 'Produto indisponível permanece na sacola e bloqueia fechamento');
  await p.clicar('[data-action=cart-close]'); await modo(''); await atualizar();
  await p.navegar('finalizar');
  await p.avaliar(`(() => {const f=document.querySelector('#checkout-form');for(const [k,v]of Object.entries({name:'Cliente de apresentação',phone:'81999990000',cep:'55000000',city:'Caruaru',uf:'PE',street:'Rua de teste',number:'10',neighborhood:'Centro'}))f.elements[k].value=v;})()`);
  await modo('preco'); await p.enviarFormulario('checkout-form');
  await conferir(p, `!LuaKids.armazenamento.obterEstado().orders.length && document.querySelector('#toast').textContent.includes('catálogo mudou') &&
    JSON.stringify(LuaKids.armazenamento.obterEstado().cart)===${JSON.stringify(sacola)}`, 'Mudança de preço exige revisão e mantém a sacola');
  await modo(''); await atualizar(); await p.enviarFormulario('checkout-form');
  await p.esperar('location.hash.startsWith("#/pedido/") && LuaKids.armazenamento.obterEstado().orders.length===1', 'pedido demonstrativo criado');
  await conferir(p, `LuaKids.armazenamento.obterEstado().orders[0].total===25000 && LuaKids.armazenamento.obterEstado().orders[0].pieces===10 &&
    !LuaKids.armazenamento.obterEstado().orders[0].real && document.body.textContent.includes('Pedido de demonstração criado')`, 'Fechamento cria apenas demonstração local de 10 vestidos/R$250');
  const codigo = await p.avaliar('LuaKids.armazenamento.obterEstado().orders[0].id');
  await p.navegar('painel/pedido/' + codigo);
  await p.clicar('[data-action=status][data-status=confirmado]');
  await conferir(p, `LuaKids.armazenamento.obterEstado().orders[0].status==='confirmado' && LuaKids.armazenamento.obterEstado().stock['vestido-3-babados-laco']===8`, 'Painel confirma e reserva somente estoque demonstrativo');
  await p.avaliar(`(async()=>{const c=document.createElement('canvas');c.width=2;c.height=2;c.getContext('2d').fillRect(0,0,2,2);const b=await new Promise(r=>c.toBlob(r,'image/png'));await LuaKids.anexos.anexarComprovante(${JSON.stringify(codigo)},new File([b],'apenas-teste.png',{type:'image/png'}));})()`);
  await conferir(p, 'LuaKids.armazenamento.obterEstado().orders[0].attachment.data.startsWith("data:image/png")', 'Anexo demonstrativo fica no navegador, sem envio ao Storage');
  await p.recarregar(); await pronta();
  await conferir(p, 'LuaKids.armazenamento.obterEstado().orders[0].attachment && LuaKids.armazenamento.obterEstado().orders[0].status==="confirmado"', 'Pedido, reserva simulada e anexo persistem após recarga');
  await p.navegar('entrar'); await conferir(p, 'document.body.textContent.includes("Login por celular em preparação") && !document.querySelector("#formulario-codigo")', 'Acesso informa preparação sem solicitar SMS');
  await p.navegar('catalogo'); await modo('html'); await atualizar();
  await conferir(p, '!window.codigoIndevido && !document.querySelector(".product-title img") && document.querySelector(".product-title").textContent.startsWith("<img")', 'Texto do banco é escapado, sem executar HTML');
  await modo('url'); await atualizar();
  await conferir(p, '!LuaKids.catalogoDados.obterSituacao().pronto && !document.querySelector(".product-card")', 'Foto de origem arbitrária é recusada');
  await modo(''); await atualizar();
  fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
  for (const largura of [390, 1440]) {
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 1000, deviceScaleFactor: 1, mobile: largura < 500 });
    for (const rota of ['catalogo', 'produto/vestido-3-babados-laco']) {
      await p.navegar(rota); await pausa(150);
      await conferir(p, 'document.documentElement.scrollWidth<=innerWidth', rota + ' sem transbordamento em ' + largura + 'px');
      const captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
      fs.writeFileSync(path.join(raiz, '.cache/previa-online-' + rota.split('/')[0] + '-' + largura + '.png'), Buffer.from(captura.data, 'base64'));
    }
  }
  const chamadas = await p.avaliar('window.requisicoesDaPrevia');
  assert.ok(chamadas.filter(c => c.caminho.includes('.supabase.co')).every(c => c.metodo === 'GET' && c.caminho.includes('/rest/v1/produtos?')));
  assert.ok(!navegador.respostas.some(r => r.url.startsWith('http://127.0.0.1:54321')));
  evidencia.semChamadasDocker = true;

  // Extrai o ZIP realmente entregue, em pasta nova; não apaga pastas existentes.
  const extraida = path.join(raiz, '.cache/previa-extraida-' + randomUUID());
  execFileSync('powershell.exe', ['-NoProfile', '-Command',
    'Expand-Archive -LiteralPath $env:LUA_KIDS_PREVIA_ZIP -DestinationPath $env:LUA_KIDS_PREVIA_DESTINO -ErrorAction Stop'], {
    windowsHide: true, stdio: 'pipe', timeout: 60000, env: { ...process.env,
      LUA_KIDS_PREVIA_ZIP: path.join(raiz, 'previa/Lua-Kids-previa.zip'), LUA_KIDS_PREVIA_DESTINO: extraida },
  });
  const site = path.join(extraida, 'Lua-Kids'), manifesto = JSON.parse(fs.readFileSync(path.join(site, 'manifesto.json'), 'utf8'));
  for (const a of manifesto.arquivos) {
    assert.ok(/^(index\.html|servidor\.mjs|js\/|estilos\/|recursos\/)/.test(a.arquivo));
    assert.equal(hash(fs.readFileSync(path.join(site, a.arquivo))), a.sha256);
    assert.equal(hash(fs.readFileSync(path.join(raiz, a.arquivo))), a.sha256);
    if (/\.(js|mjs|html|css|txt)$/.test(a.arquivo))
      assert.ok(!/sb_secret_[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{30,}\.[A-Za-z0-9_-]{30,}/.test(fs.readFileSync(path.join(site, a.arquivo), 'utf8')));
  }
  for (const proibido of ['.git', '.env', '.cache', 'node_modules', 'supabase', 'catalogo', 'testes', 'ferramentas']) assert.ok(!fs.existsSync(path.join(site, proibido)));
  await p.enviar('Page.navigate', { url: pathToFileURL(path.join(site, 'index.html')).href }); await pronta();
  await conferir(p, 'location.protocol==="file:" && LuaKids.catalogoDados.listar().length===3 && !LuaKids.autenticacao.ativa', 'ZIP extraído abre index.html diretamente com catálogo online, sem servidor ou Docker');
  await p.navegar('produto/vestido-3-babados-laco');
  await p.esperar('document.querySelector("#foto-principal-produto")?.naturalWidth>0', 'foto no pacote extraído', 25000);
  await p.avaliar('LuaKids.sacola.adicionarGrade("vestido-3-babados-laco",2)'); await p.recarregar(); await pronta();
  await conferir(p, 'LuaKids.sacola.calcularTotaisSacola().pieces===10 && !LuaKids.armazenamento.obterEstado().orders.length', 'Pacote mantém sua sacola ao recarregar sem copiar pedidos do teste HTTP');
  evidencia.pacote = { arquivo: 'previa/Lua-Kids-previa.zip', sha256: hash(fs.readFileSync(path.join(raiz, 'previa/Lua-Kids-previa.zip'))), arquivos: manifesto.arquivos.length,
    extraidoEConferido: true, semSegredosOuDadosDeNavegador: true };
  servidorDemo = spawn(process.execPath, ['servidor.mjs', '--catalogo-demo'], { cwd: raiz,
    env: { ...process.env, PORT: '5199' }, windowsHide: true, stdio: 'ignore' });
  await aguardarServidor('http://127.0.0.1:5199');
  await p.enviar('Page.navigate', { url: 'http://127.0.0.1:5199' });
  await p.esperar('!!window.LuaKids?.armazenamento?.obterEstado()', 'modo demonstrativo');
  await conferir(p, '!LuaKids.catalogoDados.ativo && !LuaKids.autenticacao.ativa && LuaKids.utilitarios.listarProdutos().some(p=>p.id==="vestido-flor-de-lua")', 'Servidor --catalogo-demo conserva a demonstração antiga sem Docker');
  const depois = await catalogo(); assert.deepEqual(depois, antes);
  evidencia.catalogoDepois = { sha256: hash(JSON.stringify(depois)), igualAoInicial: true };
  const online = navegador.requisicoes.filter(r => r.url.startsWith(publico.URL + '/'));
  assert.ok(online.length > 0 && online.every(r => ['GET', 'OPTIONS'].includes(r.metodo) &&
    (/^\/rest\/v1\/produtos\?/.test(new URL(r.url).pathname + new URL(r.url).search) ||
      new URL(r.url).pathname.startsWith('/storage/v1/object/public/fotos-produtos/'))));
  assert.ok(!navegador.requisicoes.some(r => r.url.startsWith('http://127.0.0.1:54321')));
  assert.ok(!navegador.requisicoes.some(r => r.url.includes('challenges.cloudflare.com')));
  evidencia.requisicoesOnlineDoNavegador = { total: online.length, metodos: [...new Set(online.map(r => r.metodo))],
    destinos: ['catálogo público', 'fotos públicas'], semEscritasOuAuth: true };
  assert.equal(navegador.erros.length, 0); evidencia.excecoesJavascript = 0;
  assert.ok(!navegador.respostas.some(r => /\.(js|css|woff2|png|jpg)(\?|$)/.test(r.url) && r.status >= 400));
  evidencia.fontes = ['js/configuracao.js', 'js/configuracao-autenticacao.js', 'js/servicos/catalogo-dados.js',
    'js/servicos/armazenamento.js', 'js/aplicacao.js', 'js/paginas/acesso.js', 'servidor.mjs', 'index.html',
    'ferramentas/preparar-previa.cjs', 'testes/verificar-previa-online.cjs', 'testes/apoio/navegador.cjs'].map(arquivo => ({ arquivo, sha256: hash(fs.readFileSync(path.join(raiz, arquivo))) }));
  evidencia.resultado = 'aprovado no Chromium Windows; conferência no Mac pendente'; evidencia.codigoSaida = 0; salvar();
  console.log('Prévia online e ZIP aprovados; catálogo online preservado, nenhuma sessão/SMS ou escrita online.');
})().catch(erro => {
  evidencia.resultado = 'interrompido, não aprovado'; evidencia.falha = erro.message; salvar();
  console.error('Falha na prévia online:', erro.message); process.exitCode = 1;
}).finally(async () => { if (navegador) await navegador.fechar(); servidor?.kill(); servidorDemo?.kill(); });
