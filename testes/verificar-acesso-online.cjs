/** Ambiente, sessão e mensagens online com SDK simulado; não prova RLS/SMS hospedados. */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const carregar = (c, nome) => vm.runInContext(fs.readFileSync(path.join(raiz, 'js/' + nome + '.js'), 'utf8'), c);
function criar(endereco, configuracaoLocal = null) {
  const url = new URL(endereco), gravacoes = new Map(), consultas = [], chamadas = [];
  let sessao = null, evento, senhaAtual = 'SenhaSimulada123', identificador = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const usuario = () => ({ id: identificador, phone: '5581999999999', phone_confirmed_at: '2026-12-04T00:00:00Z' });
  const abrirSessao = () => { sessao = { access_token: 'token-simulado', user: usuario() }; return { data: { session: sessao, user: sessao.user } }; };
  const armazenamento = { getItem: k => { consultas.push(k); return gravacoes.get(k) || null; },
    setItem: (k, v) => gravacoes.set(k, v), removeItem: k => gravacoes.delete(k) };
  const c = vm.createContext({ window: {}, location: url, URL, URLSearchParams, TextEncoder, AbortSignal,
    setTimeout, clearTimeout, localStorage: armazenamento, sessionStorage: armazenamento,
    document: { querySelector: () => null },
    fetch: async (url, opcoes) => { chamadas.push({ tipo: 'senha', url, autorizacao: opcoes.headers.Authorization });
      senhaAtual = JSON.parse(opcoes.body).password; return { ok: true }; },
  });
  carregar(c, 'configuracao'); carregar(c, 'configuracao-autenticacao');
  if (configuracaoLocal) c.window.LuaKids.configuracaoAutenticacao = configuracaoLocal;
  carregar(c, 'servicos/catalogo-dados');
  carregar(c, 'utilitarios'); carregar(c, 'dados/demonstracao'); carregar(c, 'servicos/armazenamento');
  const L = c.window.LuaKids; L.armazenamento.carregarEstado(); carregar(c, 'servicos/contas');
  L.enderecos = { consultar: async () => null };
  const sdk = {
    auth: {
      onAuthStateChange: f => { evento = f; }, getSession: async () => ({ data: { session: sessao } }),
      getUser: async () => ({ data: { user: sessao?.user } }),
      signInWithOtp: async dados => { chamadas.push({ tipo: 'otp', ...dados }); return {}; },
      verifyOtp: async dados => dados.token === '123456' ? abrirSessao() : { error: { code: 'otp_expired' } },
      signInWithPassword: async dados => { chamadas.push({ tipo: 'login', ...dados }); return dados.password === senhaAtual ? abrirSessao() : { error: { code: 'invalid_credentials' } }; },
      signOut: async () => { sessao = null; evento('SIGNED_OUT'); return {}; },
    },
    from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { id: identificador, nome: 'Cliente simulado' } }) }; return q; },
  };
  L.opcoesSdk = null;
  c.window.supabase = { createClient: (url, chave, opcoes) => { L.opcoesSdk = { url, chave, opcoes }; return sdk; } };
  carregar(c, 'servicos/autenticacao');
  return { c, L, chamadas, gravacoes, consultas };
}
(async () => {
  for (const [url, esperado] of [
    ['https://guizinj.github.io/lua-kids/?acesso=online', true],
    ['https://guizinj.github.io/lua-kids/index.html?acesso=online', true],
    ['https://guizinj.github.io/lua-kids/', true],
    ['https://guizinj.github.io/lua-kids/index.html', true],
    ['https://guizinj.github.io/lua-kids/?origem=compartilhamento', true],
    ['https://outro.example/lua-kids/?acesso=online', false],
    ['http://guizinj.github.io/lua-kids/?acesso=online', false],
    ['https://guizinj.github.io/outro/?acesso=online', false],
    ['http://127.0.0.1:5173/?acesso=online', false],
    ['file:///C:/previa/index.html?acesso=online', false],
  ]) { const { L } = criar(url); assert.equal(L.autenticacao.ativa, esperado, url); assert.equal(L.catalogoDados.ambiente, 'online'); }
  console.log('OK: endereço normal habilita acesso online; origem, pasta e HTTPS exigidos; arquivo/localhost conservados.');
  const { L, c, chamadas, gravacoes, consultas } = criar('https://guizinj.github.io/lua-kids/');
  assert.ok(consultas.includes('lua-kids:prototype:v1:conta-online'));
  assert.ok(!consultas.includes('lua-kids:prototype:v1:catalogo-online'));
  L.armazenamento.alterarEstado(e => { e.cart = { 'vestido-3-babados-laco': 2 }; });
  await L.autenticacao.inicializar();
  assert.equal(L.opcoesSdk.opcoes.auth.storageKey, 'lua-kids:auth:online:emzmtlpibcripzhzgrgx:v1');
  assert.equal(L.opcoesSdk.url, 'https://emzmtlpibcripzhzgrgx.supabase.co');
  assert.equal(L.autenticacao.chavePerfil('id'), 'auth-online:id');
  await assert.rejects(() => L.autenticacao.solicitarCodigo('+12025550101'), /celular brasileiro/);
  await L.autenticacao.solicitarCodigo('(81) 99999-9999', { captchaToken: 'captcha-simulado', finalidade: 'recuperacao' });
  const otp = chamadas.find(x => x.tipo === 'otp');
  assert.equal(otp.phone, '+5581999999999'); assert.equal(otp.options.shouldCreateUser, false);
  assert.equal(otp.options.captchaToken, 'captcha-simulado');
  await assert.rejects(() => L.autenticacao.confirmarCodigo('000000', { definirSenha: true }), /inválido/);
  await L.autenticacao.confirmarCodigo('123456', { definirSenha: true });
  assert.equal(L.autenticacao.obterSenhaPendente().finalidade, 'recuperacao');
  assert.match(L.armazenamento.obterEstado().profile.id, /^auth-online:/);
  await L.autenticacao.definirSenha('NovaSenhaSimulada123', 'NovaSenhaSimulada123');
  assert.equal(chamadas.find(x => x.tipo === 'senha').autorizacao, 'Bearer token-simulado');
  assert.equal(L.autenticacao.obterSenhaPendente(), null);
  await L.autenticacao.sair();
  await assert.rejects(() => L.autenticacao.entrarComSenha('+5581999999999', 'Errada123', 'captcha-simulado'), /incorretos/);
  await L.autenticacao.entrarComSenha('+5581999999999', 'NovaSenhaSimulada123', 'captcha-simulado');
  assert.equal(chamadas.filter(x => x.tipo === 'otp').length, 1);
  assert.equal(L.armazenamento.obterEstado().cart['vestido-3-babados-laco'], 2);
  assert.ok(![...gravacoes.values()].some(x => /NovaSenhaSimulada|Errada123/.test(x)));
  console.log('OK: sessão/rascunhos próprios, normalização BR, CAPTCHA transmitido, recuperação sem criar conta e login sem OTP. SDK simulado.');
  L.componentes = { montarCampo: (nome, titulo, opcoes) => `<input name="${nome}" placeholder="${opcoes?.placeholder || ''}">`, montarCaminho: () => '', montarEstadoVazio: () => '' };
  L.navegacao = { lerRota: () => ({ params: new URLSearchParams() }) };
  c.setInterval = () => {};
  L.captcha = { montar: () => '<div id="captcha"></div>' };
  carregar(c, 'paginas/acesso');
  await L.autenticacao.sair();
  const html = L.acesso.montarAcesso(); assert.ok(!/12025550|246810|Teste local/.test(html));
  assert.match(html, /99999-9999/); assert.match(html, /código recebido por SMS/);
  assert.equal(L.configuracaoAutenticacao.realtimeHabilitado, false);
  assert.equal(L.configuracaoAutenticacao.comprovantesHabilitados, false);
  assert.equal(L.catalogoDados.urlFoto('vestido/foto.jpg'), 'https://emzmtlpibcripzhzgrgx.supabase.co/storage/v1/object/public/fotos-produtos/vestido/foto.jpg');
  assert.equal(L.catalogoDados.urlFoto('../foto.jpg'), '');
  carregar(c, 'servicos/pedidos-dados');
  const item = { produto_id: 'vestido', nome: 'Vestido', tecido: 'Tecido', cores: [], tamanhos: ['2'],
    tipo_unidade: 'peca', pecas_por_unidade: 1, premium: false, cor_unica: false,
    foto_caminho: 'vestido/foto.jpg', preco_grade_centavos: 100, quantidade_grades: 1 };
  const linha = { id: 'pedido', codigo: 'LK-123', cliente_id: 'cliente', subtotal_centavos: 100,
    unidades_total: 1, itens_pedidos_clientes: [item], entrega_tipo: 'local', criado_em: '2026-12-04T00:00:00Z' };
  const q = { select: () => q, eq: () => q, order: () => q, range: () => q,
    abortSignal: async () => ({ data: [linha] }) };
  const historico = await L.pedidosDados.consultar({ from: () => q }, 'cliente');
  assert.equal(historico[0].items[0].image, L.catalogoDados.urlFoto('vestido/foto.jpg'));
  assert.equal(historico[0].customer.id, 'auth-online:cliente');
  item.foto_caminho = '../foto.jpg';
  await assert.rejects(() => L.pedidosDados.consultar({ from: () => q }, 'cliente'), /Foto histórica inválida/);
  console.log('OK: texto sem números/códigos fictícios, fotos online e recursos ainda não liberados protegidos.');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
