/** Ambiente, sessão e mensagens online com SDK simulado; não prova RLS/SMS hospedados. */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const carregar = (c, nome) => vm.runInContext(fs.readFileSync(path.join(raiz, 'js/' + nome + '.js'), 'utf8'), c);
function criar(endereco, configuracaoLocal = null, contratoBanco = 'novo') {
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
  if (configuracaoLocal) c.window.LuaKids.configuracaoAutenticacao = { ...c.window.LuaKids.configuracaoAutenticacao, ...configuracaoLocal };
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
    from: tabela => { const q = { select: () => q, eq: () => q, limit: () => q,
      abortSignal: async () => {
        assert.equal(tabela, 'pedidos_clientes');
        chamadas.push({ tipo: 'contrato', modo: contratoBanco });
        return contratoBanco === 'novo' ? { data: [] } : { error: { code: contratoBanco === 'antigo' ? '42703' : contratoBanco } };
      }, maybeSingle: async () => ({ data: { id: identificador, nome: 'Cliente simulado' } }) }; return q; },
    rpc: (nome, parametros) => { chamadas.push({ tipo: 'rpc', nome, parametros }); const q = {
      abortSignal: () => q, single: async () => ({ data: nome === 'registrar_pagamento_pedido' ? {
        pedido_id: parametros.p_pedido_id, pagamento_status: parametros.p_acao === 'receber' ? 'pago' : 'pendente',
        pagamento_versao: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        pagamento_recebido_em: parametros.p_acao === 'receber' ? '2026-12-05T00:00:00Z' : null,
      } : { pedido_id: parametros.p_pedido_id, status: 'cancelado', devolveu_estoque: false } }),
    }; return q; },
  };
  L.opcoesSdk = null;
  c.window.supabase = { createClient: (url, chave, opcoes) => { L.opcoesSdk = { url, chave, opcoes }; return sdk; } };
  carregar(c, 'servicos/autenticacao');
  return { c, L, chamadas, gravacoes, consultas, alterarContrato: modo => { contratoBanco = modo; } };
}
(async () => {
  for (const [url, esperado] of [
    ['https://guizinj.github.io/lua-kids/?acesso=online', true],
    ['https://guizinj.github.io/lua-kids/index.html?acesso=online', true],
    ['https://guizinj.github.io/lua-kids/', true],
    ['https://guizinj.github.io/lua-kids/index.html', true],
    ['https://guizinj.github.io/lua-kids/?origem=compartilhamento', true],
    ['https://lua-kids.vercel.app/', true],
    ['https://lua-kids.vercel.app/index.html', true],
    ['https://lua-kids.vercel.app/?origem=compartilhamento#/acesso', true],
    ['http://lua-kids.vercel.app/', false],
    ['https://lua-kids.vercel.app:444/', false],
    ['https://lua-kids.vercel.app/outro/', false],
    ['https://lua-kids.vercel.app/lua-kids/', false],
    ['https://lua-kids.vercel.app/site/index.html', false],
    ['https://lua-kids.vercel.app.evil.example/', false],
    ['https://lua-kids-previa.vercel.app/', false],
    ['https://outro.vercel.app/', false],
    ['https://outro.example/lua-kids/?acesso=online', false],
    ['http://guizinj.github.io/lua-kids/?acesso=online', false],
    ['https://guizinj.github.io/outro/?acesso=online', false],
    ['http://127.0.0.1:5173/?acesso=online', false],
    ['file:///C:/previa/index.html?acesso=online', false],
  ]) {
    const { L } = criar(url, { pagamentosHabilitados: true });
    assert.equal(L.configuracaoAutenticacao.habilitada, esperado, 'Primeira guarda: ' + url);
    assert.equal(L.autenticacao.ativa, esperado, url);
    assert.equal(L.autenticacao.pagamentosHabilitados, false, 'Online só habilita após confirmar o contrato autenticado: ' + url);
    assert.equal(L.catalogoDados.ambiente, 'online');
    if (!esperado) {
      const forcado = criar(url, { habilitada: true });
      assert.equal(forcado.L.autenticacao.ativa, false, 'Segunda guarda independente: ' + url);
    }
  }
  for (const url of ['https://guizinj.github.io/lua-kids/', 'https://lua-kids.vercel.app/']) {
    for (const alteracao of [{ url: 'https://outro.supabase.co' }, { captchaSitekey: '1x00000000000000000000AA' },
      { chavePublicavel: 'chave-de-outro-projeto' }, { ambiente: 'local' }, { habilitada: false }]) {
      const { L } = criar(url, { pagamentosHabilitados: true, ...alteracao });
      assert.equal(L.autenticacao.ativa, false); assert.equal(L.autenticacao.pagamentosHabilitados, false);
    }
    const { L, chamadas } = criar(url);
    await L.autenticacao.inicializar();
    await L.autenticacao.entrarComSenha('+5581999999999', 'SenhaSimulada123', 'captcha-simulado');
    assert.equal(L.autenticacao.ambiente, 'online');
    assert.equal(L.autenticacao.obterConta().id, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    assert.equal(chamadas.find(x => x.tipo === 'login').options.captchaToken, 'captcha-simulado');
    assert.equal(L.opcoesSdk.url, 'https://emzmtlpibcripzhzgrgx.supabase.co');
    await L.autenticacao.sair();
    assert.equal(L.autenticacao.obterConta().id, '');
  }
  const desligado = criar('https://guizinj.github.io/lua-kids/', { pagamentosHabilitados: false });
  assert.equal(desligado.L.autenticacao.pagamentosHabilitados, false);
  // Publicar esta interface antes das migrações conserva o contrato antigo sem ler campos ausentes.
  const legado = criar('https://guizinj.github.io/lua-kids/', null, 'antigo');
  await legado.L.autenticacao.inicializar();
  await legado.L.autenticacao.entrarComSenha('+5581999999999', 'SenhaSimulada123', 'captcha-simulado');
  assert.equal(legado.L.autenticacao.pagamentosHabilitados, false);
  await legado.L.autenticacao.cancelarPedidoAdministrativo('pedido-simulado', legado.L.autenticacao.obterConta().id);
  assert.deepEqual(Object.keys(legado.chamadas.find(x => x.nome === 'cancelar_pedido').parametros).sort(), ['p_administrador_id','p_pedido_id']);
  legado.alterarContrato('novo');
  const chamadasAntes = legado.chamadas.filter(x => x.tipo === 'rpc').length;
  await assert.rejects(() => legado.L.autenticacao.cancelarPedidoAdministrativo('pedido-simulado', legado.L.autenticacao.obterConta().id), /pedidos foram atualizados/);
  assert.equal(legado.chamadas.filter(x => x.tipo === 'rpc').length, chamadasAntes, 'Transição descarta confirmação antiga antes de enviar RPC.');
  assert.equal(legado.L.autenticacao.pagamentosHabilitados, true);
  await legado.L.autenticacao.cancelarPedidoAdministrativo('pedido-simulado', legado.L.autenticacao.obterConta().id, 'Motivo após atualização');
  assert.equal(legado.chamadas.filter(x => x.nome === 'cancelar_pedido').at(-1).parametros.p_motivo, 'Motivo após atualização');
  for (const erro of ['503', '42501', 'PGRST301']) {
    const falha = criar('https://guizinj.github.io/lua-kids/', null, erro);
    await falha.L.autenticacao.inicializar();
    await assert.rejects(() => falha.L.autenticacao.entrarComSenha('+5581999999999', 'SenhaSimulada123', 'captcha-simulado'), /recuperar sua conta/);
    assert.equal(falha.L.autenticacao.pagamentosHabilitados, false);
    assert.ok(!falha.chamadas.some(x => x.tipo === 'rpc'));
  }
  console.log('OK: banco antigo compatível; migração ativa novo contrato; confirmação anterior descartada; rede/permissão não causam fallback.');
  console.log('OK: GitHub Pages e Vercel exatos habilitados; HTTP, porta, pasta, domínio falso e prévias recusados nas duas guardas.');
  const { L, c, chamadas, gravacoes, consultas } = criar('https://guizinj.github.io/lua-kids/', { pagamentosHabilitados: true });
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
  await L.autenticacao.cancelarPedidoAdministrativo('pedido-simulado', L.autenticacao.obterConta().id, 'Motivo exclusivo do teste');
  const cancelamento = chamadas.find(x => x.tipo === 'rpc');
  assert.equal(cancelamento.nome, 'cancelar_pedido');
  assert.deepEqual(Object.keys(cancelamento.parametros).sort(), ['p_administrador_id', 'p_motivo', 'p_pedido_id']);
  assert.equal(cancelamento.parametros.p_motivo, 'Motivo exclusivo do teste');
  await assert.rejects(() => L.autenticacao.registrarPagamentoAdministrativo('pedido-simulado', 'outra-conta', 'receber'), /acesso administrativo/);
  await L.autenticacao.registrarPagamentoAdministrativo('pedido-simulado', L.autenticacao.obterConta().id, 'receber', 'versao-base', 'operacao-unica');
  const pagamento = chamadas.find(x => x.nome === 'registrar_pagamento_pedido');
  assert.equal(pagamento.parametros.p_versao_base, 'versao-base'); assert.equal(pagamento.parametros.p_operacao_id, 'operacao-unica');
  assert.equal(pagamento.parametros.p_acao, 'receber');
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
  assert.match(html, /99999-9999/);
  assert.ok(!/código recebido por SMS/.test(html), 'Login com senha não mostra instruções de cadastro.');
  assert.equal(L.configuracaoAutenticacao.realtimeHabilitado, true);
  assert.equal(L.configuracaoAutenticacao.comprovantesHabilitados, true);
  assert.equal(L.autenticacao.pagamentosHabilitados, true);
  carregar(c, 'componentes/icones');
  L.pedidosConta = { ativo: true };
  carregar(c, 'componentes/contato-pedido');
  assert.equal(L.contatoPedido.habilitado(), true);
  assert.equal(L.contatoPedido.montarLembrete({ id: 'LK-1' }), '');
  assert.equal(L.catalogoDados.urlFoto('vestido/foto.jpg'), 'https://emzmtlpibcripzhzgrgx.supabase.co/storage/v1/object/public/fotos-produtos/vestido/foto.jpg');
  assert.equal(L.catalogoDados.urlFoto('../foto.jpg'), '');
  carregar(c, 'servicos/pedidos-dados');
  const item = { produto_id: 'vestido', nome: 'Vestido', tecido: 'Tecido', cores: [], tamanhos: ['2'],
    tipo_unidade: 'peca', pecas_por_unidade: 1, premium: false, cor_unica: false,
    foto_caminho: 'vestido/foto.jpg', preco_grade_centavos: 100, quantidade_grades: 1 };
  const linha = { id: 'pedido', codigo: 'LK-123', cliente_id: 'cliente', subtotal_centavos: 100,
    unidades_total: 1, itens_pedidos_clientes: [item], entrega_tipo: 'local', criado_em: '2026-12-04T00:00:00Z',
    pagamento_status: 'pendente', pagamento_recebido_em: null, pagamento_versao: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    pagamento_correcao_motivo: null, pagamento_corrigido_em: null, cancelamento_motivo: null };
  const q = { select: colunas => { assert.ok(colunas.includes('pagamento_versao') && colunas.includes('cancelamento_motivo'), 'Online lê contrato migrado.'); return q; }, eq: () => q, order: () => q, range: () => q,
    abortSignal: async () => ({ data: [linha] }) };
  const historico = await L.pedidosDados.consultar({ from: () => q }, 'cliente');
  assert.equal(historico[0].items[0].image, L.catalogoDados.urlFoto('vestido/foto.jpg'));
  assert.equal(historico[0].customer.id, 'auth-online:cliente');
  assert.equal(historico[0].payment.status, 'pendente');
  assert.equal(historico[0].cancellation.reason, '');
  item.foto_caminho = '../foto.jpg';
  await assert.rejects(() => L.pedidosDados.consultar({ from: () => q }, 'cliente'), /Foto histórica inválida/);
  console.log('OK: contrato online de pagamento/cancelamento, convite WhatsApp, origem/projeto/CAPTCHA e separação local protegidos.');
  const arquivos = ['js/configuracao-autenticacao.js','js/servicos/autenticacao.js','js/servicos/pedidos-dados.js',
    'js/componentes/contato-pedido.js','testes/verificar-acesso-online.cjs'];
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261209_enderecos_acesso_online.json'), JSON.stringify({
    data: new Date().toISOString(), resultado: 'aprovado', ambiente: 'SDK simulado, sem chamadas ao banco hospedado',
    contratoAntigo: true, contratoNovo: true, confirmacaoAntigaDescartada: true, falhasSemFallback: true,
    origemProjetoCaptchaExatos: true, smsEnviados: 0,
    origensAutorizadas: ['https://guizinj.github.io/lua-kids/', 'https://lua-kids.vercel.app/'],
    duasGuardasIndependentes: true, loginSaidaSimuladosNasDuasOrigens: true,
    dominiosSemelhantesPreviasPortasCaminhosEHttpRecusados: true,
    sha256: Object.fromEntries(arquivos.map(f=>[f,require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(raiz,f))).digest('hex')])),
  },null,2)+'\n');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
