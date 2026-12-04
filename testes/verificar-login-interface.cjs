/** Login real somente local, com navegador isolado e dois números fictícios. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const raiz = path.resolve(__dirname, '..');
const origem = 'http://127.0.0.1:5191';
const chave = 'lua-kids:prototype:v1';
let servidor, navegador;

(async () => {
  servidor = spawn(process.execPath, ['servidor.mjs', '--login-local', '--catalogo-demo'], {
    cwd: raiz, env: { ...process.env, PORT: '5191' }, windowsHide: true, stdio: 'ignore',
  });
  let configuracao;
  for (let tentativa = 0; tentativa < 150; tentativa++) {
    try {
      const resposta = await fetch(origem + '/js/configuracao-autenticacao.js');
      configuracao = await resposta.text();
      if (configuracao.includes('"habilitada":true')) break;
    } catch { /* Servidor inicializando. */ }
    await pausa(100);
  }
  assert.ok(configuracao?.includes('http://127.0.0.1:54321'), 'Configuração deve ser exclusivamente local.');
  assert.ok(!/sb_secret_|eyJhbGci/.test(configuracao), 'Configuração pública não pode conter segredo/JWT.');
  // Prepara apenas fichas fictícias locais para exercitar o caso de nome faltante.
  execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
    'db', 'query', "update public.perfis_clientes set nome = null where id in (select id from auth.users where phone in ('12025550101','12025550102'))"], {
    cwd: raiz, env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
    windowsHide: true, timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'],
  });
  navegador = await abrirNavegador();
  const p = navegador.pagina;
  const estado = () => p.avaliar(`JSON.parse(localStorage.getItem('${chave}'))`);
  const verificar = async (expressao, descricao) => {
    assert.ok(await p.avaliar(expressao), descricao); console.log('OK: ' + descricao);
  };
  await p.enviar('Page.navigate', { url: origem });
  await p.esperar('window.LuaKids?.autenticacao && !LuaKids.autenticacao.obterConta().carregando', 'inicializar login');
  await p.navegar('catalogo');
  for (let i = 0; i < 3; i++) await p.clicar('[data-action="add"][data-id="vestido-flor-de-lua"]');
  const sacola = (await estado()).cart;
  await p.navegar('finalizar');
  await verificar('!document.querySelector("#checkout-form") && !!document.querySelector("a[href*=entrar]")', 'visitante precisa entrar, mantendo sacola');
  await p.clicar('a[href="#/entrar?voltar=finalizar"]');
  await p.clicar('[data-modo="cadastro"]');
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação antes de conferir número');
  await p.preencher('[name=celular]', '+5581999999999');
  await p.enviarFormulario('formulario-celular');
  await p.esperar('document.querySelector("#acesso-mensagem").textContent.includes("somente")', 'recusar número real no modo local');
  await p.preencher('[name=celular]', '+12025550101');
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação de teste');
  const pedidoCodigoEm = Date.now();
  await p.enviarFormulario('formulario-celular');
  await p.esperar('!!document.querySelector("#formulario-codigo")', 'solicitar OTP de A');
  await verificar('document.querySelector("[data-action=acesso-reenviar]").disabled', 'contador impede reenvio imediato');
  await p.preencher('[name=codigo]', '000000');
  await p.enviarFormulario('formulario-codigo');
  await p.esperar('document.querySelector("#acesso-mensagem").textContent.includes("inválido")', 'recusar código incorreto');
  assert.deepEqual((await estado()).cart, sacola);
  await p.recarregar();
  await p.esperar('!!document.querySelector("#formulario-codigo")', 'recuperar desafio após recarregar');
  await verificar('document.querySelector("[data-action=acesso-reenviar]").disabled', 'recarregar mantém o contador');
  while (Date.now() - pedidoCodigoEm < 61000) {
    console.log('Aguardando intervalo real de reenvio (sem SMS).');
    await pausa(Math.min(10000, 61000 - (Date.now() - pedidoCodigoEm)));
  }
  await p.esperar('!document.querySelector("[data-action=acesso-reenviar]").disabled', 'liberar reenvio no prazo');
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação para reenvio');
  await p.clicar('[data-action=acesso-reenviar]');
  await p.esperar('LuaKids.autenticacao.obterDesafio().reenviarEm > 50', 'reenviar OTP pela API');
  // Regressão de sessão/sacola/perfil: não sobrescrever senhas de A/B.
  // O percurso completo confirmar → criar senha é testado pela fixture D em testar:senha-local.
  await p.avaliar('LuaKids.autenticacao.confirmarCodigo("246810")');
  await p.navegar('finalizar');
  await p.esperar('!!document.querySelector("#checkout-form")', 'entrar e voltar ao fechamento');
  await verificar('LuaKids.autenticacao.obterConta().telefone === "+12025550101" && document.querySelector("[name=phone]").type === "hidden"', 'celular confirmado vem da conta');
  await verificar('document.querySelector("[name=name]").type !== "hidden"', 'pede nome somente quando falta');
  assert.deepEqual((await estado()).cart, sacola);
  await p.preencher('[name=street]', 'Rua exclusiva de A');
  await p.preencher('[name=notes]', 'Rascunho exclusivo de A');
  await p.clicar('a[href="#/conta?voltar=finalizar"]');
  await p.preencher('[name=nome]', 'Cliente da interface A');
  await p.enviarFormulario('formulario-perfil');
  await p.esperar('LuaKids.autenticacao.obterConta().nome === "Cliente da interface A"', 'salvar nome no banco');
  await p.clicar('.painel-acesso a[href="#/finalizar"]');
  await verificar('document.querySelector("[name=name]").type === "hidden" && document.querySelector("[name=name]").value === "Cliente da interface A"', 'nome existente é recuperado sem pedir preenchimento');
  await p.recarregar();
  await p.esperar('!!document.querySelector("#checkout-form")', 'restaurar sessão pelo Auth');
  await verificar('document.querySelector("[name=street]").value === "Rua exclusiva de A"', 'rascunho da conta preservado ao recarregar');

  // Força apenas a data local de expiração; o refresh acontece de verdade no Auth.
  await p.avaliar(`(() => { const chave='lua-kids:auth:local:v1'; const sessao=JSON.parse(localStorage.getItem(chave)); sessao.expires_at=1; localStorage.setItem(chave,JSON.stringify(sessao)); })()`);
  const renovacoesAntes = navegador.respostas.filter(item => item.url.includes('grant_type=refresh_token')).length;
  await p.recarregar();
  await p.esperar('!!document.querySelector("#checkout-form")', 'restaurar sessão renovada');
  assert.ok(navegador.respostas.filter(item => item.url.includes('grant_type=refresh_token') && item.status === 200).length > renovacoesAntes);
  console.log('OK: sessão renova no Auth e volta com a mesma conta.');
  const segunda = await navegador.novaPagina(origem + '/#/pedidos');
  await segunda.esperar('window.LuaKids?.autenticacao?.obterConta().id', 'segunda aba recuperar sessão');
  await p.avaliar('window.tokenRenovacaoDeTeste=JSON.parse(localStorage.getItem("lua-kids:auth:local:v1")).refresh_token');
  await p.clicar('#conta-cabecalho summary');
  await p.clicar('[data-action=conta-sair]');
  await p.esperar('!LuaKids.autenticacao.obterConta().id && location.hash === "#/"', 'sair da conta');
  await segunda.esperar('!LuaKids.autenticacao.obterConta().id', 'saída sincronizar na segunda aba');
  await verificar(`(async () => {const c=LuaKids.configuracaoAutenticacao;const resposta=await fetch(c.url+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:c.chavePublicavel,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:window.tokenRenovacaoDeTeste})});delete window.tokenRenovacaoDeTeste;return [400,401,403].includes(resposta.status)})()`, 'renovação da sessão encerrada é recusada pela API');
  assert.deepEqual((await estado()).cart, sacola);
  await p.recarregar();
  await p.esperar('window.LuaKids?.autenticacao && !LuaKids.autenticacao.obterConta().carregando', 'reabrir após sair');
  await verificar('!LuaKids.autenticacao.obterConta().id', 'recarregar após saída continua como visitante');

  await p.navegar('entrar?voltar=finalizar');
  if (await p.avaliar('!!document.querySelector("[data-action=acesso-trocar]")')) await p.clicar('[data-action=acesso-trocar]');
  await p.clicar('[data-modo="cadastro"]');
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação para B');
  await p.preencher('[name=celular]', '+12025550102');
  await p.enviarFormulario('formulario-celular');
  await p.esperar('!!document.querySelector("#formulario-codigo")', 'solicitar OTP de B');
  await p.avaliar('LuaKids.autenticacao.confirmarCodigo("135790")');
  await p.navegar('finalizar');
  await p.esperar('!!document.querySelector("#checkout-form")', 'entrar como B');
  await verificar('document.querySelector("[name=street]").value === (LuaKids.autenticacao.obterConta().endereco?.street || "") && document.querySelector("[name=street]").value !== "Rua exclusiva de A" && document.querySelector("[name=notes]").value.trim() === "" && document.querySelector("[name=name]").value === ""', 'troca para B recupera somente seu endereço e não herda nome/rascunho de A');
  await p.preencher('[name=name]', 'Cliente da interface B');
  for (const [campo, valor] of Object.entries({ cep: '55000000', city: 'Caruaru', uf: 'PE',
    neighborhood: 'Centro', street: 'Rua de teste B', number: '10' })) {
    await p.preencher('[name=' + campo + ']', valor);
  }
  await p.preencher('[name=phone]', '+5581000000000');
  await p.enviarFormulario('checkout-form');
  await p.esperar('location.hash.startsWith("#/pedido/")', 'fechar pedido apenas demonstrativo');
  assert.deepEqual(await p.avaliar('(() => {const c=LuaKids.armazenamento.obterEstado().orders[0].customer;return {nome:c.name,telefone:c.phone}})()'),
    { nome: 'Cliente da interface B', telefone: '+12025550102' }, 'Dados do pedido demonstrativo de B');
  await verificar('LuaKids.armazenamento.obterEstado().orders[0].customer.phone === "+12025550102" && LuaKids.armazenamento.obterEstado().orders[0].customer.name === "Cliente da interface B"', 'fechamento usa dados da conta e ignora celular adulterado no formulário');
  await p.navegar('pedidos');
  await verificar('!document.querySelector("#demo-profile") && document.querySelectorAll(".order-card").length === 1', 'sessão não permite selecionar perfis demonstrativos');

  await p.navegar('conta');
  const nomeComHtml = '<img src=x onerror="window.codigoIndevido=1">';
  await p.preencher('[name=nome]', nomeComHtml);
  await p.enviarFormulario('formulario-perfil');
  await p.esperar('LuaKids.autenticacao.obterConta().nome.startsWith("<img")', 'salvar nome como texto');
  await verificar('!window.codigoIndevido && !document.querySelector(".identificacao-conta img")', 'nome com HTML não executa código no cabeçalho');
  await p.preencher('[name=nome]', 'Cliente da interface B');
  await p.enviarFormulario('formulario-perfil');
  await p.esperar('LuaKids.autenticacao.obterConta().nome === "Cliente da interface B"', 'restaurar nome de teste');
  fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
  for (const largura of [390, 1440]) {
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 900, deviceScaleFactor: 1, mobile: largura < 500 });
    await pausa(150);
    await verificar('document.documentElement.scrollWidth <= innerWidth', `conta sem transbordamento em ${largura}px`);
    const captura = await p.enviar('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(raiz, `.cache/conta-${largura}.png`), Buffer.from(captura.data, 'base64'));
  }
  await p.clicar('#conta-cabecalho summary');
  await p.clicar('[data-action=conta-sair]');
  await p.esperar('!LuaKids.autenticacao.obterConta().id', 'encerrar sessão de B');
  assert.equal(navegador.erros.length, 0, 'Sem exceções JavaScript.');
  assert.ok(!navegador.respostas.some(item => /\.supabase\.co/.test(item.url)), 'Não acessar projeto hospedado.');
  assert.ok(!navegador.respostas.some(item => /\.(js|css|png|jpg|woff2)(\?|$)/.test(item.url) && item.status >= 400), 'Sem recursos ausentes.');
  console.log('OK: sem acesso à nuvem, exceções JavaScript ou recursos ausentes. Capturas em .cache/conta-*.png.');
})().catch(erro => { console.error('Falha no teste de login:', erro.message); process.exitCode = 1; })
  .finally(async () => {
    if (navegador) {
      try { await navegador.pagina.avaliar('LuaKids.autenticacao.obterConta().id ? LuaKids.autenticacao.sair() : undefined'); } catch { /* Navegador pode já ter fechado. */ }
      await navegador.fechar();
    }
    servidor?.kill();
  });
