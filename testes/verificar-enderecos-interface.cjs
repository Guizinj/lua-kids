/** Endereços pela tela e pela API local; só usa as duas contas fictícias do Docker. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { spawn, execFileSync } = require('node:child_process');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const raiz = path.resolve(__dirname, '..');
const origem = 'http://127.0.0.1:5193';
let servidor, navegador, navegadorLimpo;
const cenarios = [];

(async () => {
  servidor = spawn(process.execPath, ['servidor.mjs', '--login-local', '--catalogo-demo'], {
    cwd: raiz, env: { ...process.env, PORT: '5193' }, windowsHide: true, stdio: 'ignore',
  });
  let configuracao;
  for (let tentativa = 0; tentativa < 150; tentativa++) {
    try { configuracao = await (await fetch(origem + '/js/configuracao-autenticacao.js')).text();
      if (configuracao.includes('"habilitada":true')) break;
    } catch { /* Inicialização do servidor local. */ }
    await pausa(100);
  }
  assert.ok(configuracao?.includes('http://127.0.0.1:54321'), 'Somente configuração local.');
  // Prepara apenas os dois registros fictícios conhecidos. Nunca executa em --remote.
  // As operações da loja abaixo usam sessão individual, sem credencial administrativa.
  execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
    'db', 'query', "delete from public.enderecos_clientes where cliente_id in (select id from auth.users where phone in ('12025550101','12025550102'))"], {
    cwd: raiz, env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
    windowsHide: true, timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'],
  });
  navegador = await abrirNavegador(9253);
  const p = navegador.pagina;
  // Falhas e atrasos controlados para verificar a interface; não representam testes de RLS.
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (url, opcoes) => {
      const endereco = String(url?.url || url).includes('/rest/v1/enderecos_clientes');
      const metodo = opcoes?.method || url?.method || 'GET';
      if (endereco && ((window.falharEscritaEndereco && ['PATCH','POST'].includes(metodo)) ||
          (window.falharLeituraEndereco && metodo === 'GET')))
        return new Response(JSON.stringify({code:'42501',message:'Falha simulada de teste'}),
          {status:403,headers:{'Content-Type':'application/json'}});
      const resposta = await original(url, opcoes);
      if (endereco && window.atrasarMetodoEndereco === metodo) {
        window.atrasarMetodoEndereco = '';
        window.respostaEnderecoPendente = true;
        await new Promise(resolve => { window.liberarEndereco = resolve; });
        window.respostaEnderecoPendente = false;
      }
      return resposta;
    };
  })()` });
  const verificar = async (expressao, descricao) => {
    assert.ok(await p.avaliar(expressao), descricao);
    cenarios.push(descricao); console.log('OK: ' + descricao);
  };
  const lerEndereco = () => p.avaliar(`(async () => {
    const c=LuaKids.configuracaoAutenticacao;
    const s=JSON.parse(localStorage.getItem('lua-kids:auth:local:v1'));
    const r=await fetch(c.url+'/rest/v1/enderecos_clientes?select=*',
      {headers:{apikey:c.chavePublicavel,Authorization:'Bearer '+s.access_token}});
    if(r.status!==200) throw new Error('Consulta local falhou'); return r.json();
  })()`);
  const preencher = async (valores, formulario = 'formulario-endereco') => {
    for (const [campo, valor] of Object.entries(valores))
      await p.preencher('#' + formulario + ' [name=' + campo + ']', valor);
  };
  const entrar = async (telefone, codigo) => {
    await p.navegar('entrar?voltar=endereco');
    if (await p.avaliar('!!document.querySelector("[data-action=acesso-trocar]")'))
      await p.clicar('[data-action=acesso-trocar]');
    await p.preencher('[name=celular]', telefone);
    await p.enviarFormulario('formulario-celular');
    await p.esperar('!!document.querySelector("#formulario-codigo")', 'código de teste local');
    await p.preencher('[name=codigo]', codigo);
    await p.enviarFormulario('formulario-codigo');
    await p.esperar('!!document.querySelector("#formulario-endereco")', 'endereço da conta');
  };
  const encherSacola = async () => p.avaliar(`(() => {
    LuaKids.sacola.adicionarGrade('vestido-flor-de-lua',3);
    LuaKids.estrutura.renderizarCabecalho();
  })()`);
  const fecharPedido = async (rua, salvar) => {
    await p.navegar('finalizar');
    await p.avaliar('LuaKids.dialogos.fecharTodos()');
    await preencher({ street: rua }, 'checkout-form');
    if (await p.avaliar('!LuaKids.autenticacao.obterConta().nome'))
      await preencher({ name: 'Cliente endereço A' }, 'checkout-form');
    await p.avaliar(`document.querySelector('[name=saveAddress]').checked=${salvar}`);
    await p.enviarFormulario('checkout-form');
    await p.esperar('location.hash.startsWith("#/pedido/")', 'pedido demonstrativo');
  };
  await p.enviar('Page.navigate', { url: origem });
  await p.esperar('window.LuaKids?.autenticacao && !LuaKids.autenticacao.obterConta().carregando', 'inicializar');
  await encherSacola();
  const sacolaInicial = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)');
  await entrar('+12025550101', '246810');
  await verificar('!LuaKids.autenticacao.obterConta().endereco && document.querySelector("[name=street]").value === ""',
    'primeiro acesso não cria endereço incompleto');
  assert.equal((await lerEndereco()).length, 0);
  await p.avaliar(`LuaKids.armazenamento.alterarEstado(e=>{
    e.addressesByCustomer['auth-local:'+LuaKids.autenticacao.obterConta().id]={street:'Rua antiga do navegador'};
  })`);
  await p.recarregar();
  await verificar('document.querySelector("[name=street]").value === ""', 'endereço demonstrativo não é importado nem usado como endereço real');
  assert.equal((await lerEndereco()).length, 0);
  const endereco = { cep: '55000-001', city: 'Caruaru', uf: 'PE', neighborhood: 'Centro fictício',
    street: 'Rua fictícia da interface A', number: '12A', complement: '' };
  await preencher(endereco);
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('LuaKids.autenticacao.obterConta().endereco?.street === "Rua fictícia da interface A" && !document.querySelector("#formulario-endereco").inert', 'inserir primeiro endereço');
  let linhas = await lerEndereco();
  assert.equal(linhas.length, 1); assert.equal(linhas[0].cep, '55000001'); assert.equal(linhas[0].complemento, null);
  assert.equal(linhas[0].numero, '12A');
  await verificar(`JSON.stringify(LuaKids.armazenamento.obterEstado().cart) === ${JSON.stringify(sacolaInicial)}`,
    'salvar endereço preserva sacola e normaliza CEP/complemento no banco');
  await p.recarregar();
  await verificar('document.querySelector("[name=street]").value === "Rua fictícia da interface A"', 'recarregar recupera endereço do Supabase local');

  // Um segundo perfil de navegador recebe só a sessão de teste em memória, sem cache da loja.
  navegadorLimpo = await abrirNavegador(9254);
  const limpa = navegadorLimpo.pagina;
  const sessao = await p.avaliar('localStorage.getItem("lua-kids:auth:local:v1")');
  await limpa.enviar('Page.addScriptToEvaluateOnNewDocument', { source:
    `localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(sessao)})` });
  await limpa.enviar('Page.navigate', { url: origem + '/#/endereco' });
  await limpa.esperar('document.querySelector("[name=street]")?.value === "Rua fictícia da interface A"', 'outro navegador ler banco');
  assert.ok(await limpa.avaliar('!LuaKids.armazenamento.obterEstado().addressesByCustomer["auth-local:"+LuaKids.autenticacao.obterConta().id]'));
  cenarios.push('outro navegador sem cache da loja recupera endereço no banco');
  console.log('OK: outro navegador sem cache da loja recupera endereço no banco.');
  await navegadorLimpo.fechar(); navegadorLimpo = null;

  await preencher({ street: 'Rua não salva por falha' });
  await p.avaliar('window.falharEscritaEndereco=true');
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('!document.querySelector("#formulario-endereco").inert', 'restaurar formulário após falha');
  await verificar('document.querySelector("[name=street]").value === "Rua não salva por falha" && document.querySelector("#toast").textContent.includes("Não foi possível")',
    'falha de gravação conserva formulário e informa erro');
  assert.equal((await lerEndereco())[0].logradouro, 'Rua fictícia da interface A');
  await p.avaliar('window.falharEscritaEndereco=false');
  await preencher({ street: 'Rua fictícia da interface A' });
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('!document.querySelector("#formulario-endereco").inert && document.querySelector("#formulario-endereco").dataset.sujo === "false"', 'repetir salvamento');

  // Uma leitura iniciada antes da gravação não pode sobrescrever o resultado mais novo.
  await p.avaliar('window.atrasarMetodoEndereco="GET"; window.leituraAntigaConcluida=false; void LuaKids.autenticacao.atualizarSessao().then(()=>window.leituraAntigaConcluida=true)');
  await p.esperar('window.respostaEnderecoPendente', 'segurar resposta antiga');
  await preencher({ street: 'Rua atualizada da interface A', number: 'S/N' });
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('LuaKids.autenticacao.obterConta().endereco?.street === "Rua atualizada da interface A"', 'atualizar endereço');
  await p.avaliar('window.liberarEndereco()');
  await p.esperar('window.leituraAntigaConcluida', 'liberar leitura antiga');
  await verificar('LuaKids.autenticacao.obterConta().endereco.street === "Rua atualizada da interface A"', 'resposta antiga não desfaz endereço recém-salvo');

  await p.navegar('finalizar');
  await p.avaliar('LuaKids.dialogos.fecharTodos()');
  await verificar('document.querySelector("[name=street]").value === "Rua atualizada da interface A" && document.querySelector("[name=phone]").value === "+12025550101"',
    'fechamento recupera endereço e contato da conta');
  await preencher({ street: 'Destino alternativo com falha' }, 'checkout-form');
  if (await p.avaliar('!LuaKids.autenticacao.obterConta().nome')) await preencher({ name: 'Cliente endereço A' }, 'checkout-form');
  const pedidosAntes = await p.avaliar('LuaKids.armazenamento.obterEstado().orders.length');
  await p.avaliar('window.falharEscritaEndereco=true; document.querySelector("[name=saveAddress]").checked=true');
  await p.enviarFormulario('checkout-form');
  await p.esperar('!document.querySelector("#checkout-form")?.inert && document.querySelector("#toast").textContent.includes("Não foi possível")', 'falha ao salvar no fechamento');
  await verificar(`LuaKids.armazenamento.obterEstado().orders.length === ${pedidosAntes} &&
    JSON.stringify(LuaKids.armazenamento.obterEstado().cart) === ${JSON.stringify(sacolaInicial)} &&
    document.querySelector('[name=street]').value === 'Destino alternativo com falha'`,
    'falha ao salvar no fechamento preserva sacola/campos e não cria pedido');
  await p.avaliar('window.falharEscritaEndereco=false');
  await fecharPedido('Destino alternativo sem salvar', false);
  assert.equal((await lerEndereco())[0].logradouro, 'Rua atualizada da interface A');
  const idHistorico = await p.avaliar('LuaKids.armazenamento.obterEstado().orders[0].id');
  await verificar('LuaKids.armazenamento.obterEstado().orders[0].customer.street === "Destino alternativo sem salvar"',
    'endereço alternativo sem marcar salvar altera somente pedido demonstrativo');
  await encherSacola();
  await fecharPedido('Novo endereço salvo no fechamento', true);
  assert.equal((await lerEndereco())[0].logradouro, 'Novo endereço salvo no fechamento');
  await verificar(`LuaKids.armazenamento.obterEstado().orders.find(p=>p.id===${JSON.stringify(idHistorico)}).customer.street === 'Destino alternativo sem salvar'`,
    'opção salvar atualiza a conta sem modificar endereço histórico do pedido');

  await p.navegar('endereco');
  const textoHtml = '<img src=x onerror="window.codigoIndevidoEndereco=1">';
  await preencher({ street: textoHtml, complement: 'Referência fictícia '.repeat(7).trim() });
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('LuaKids.autenticacao.obterConta().endereco?.street.startsWith("<img") && !document.querySelector("#formulario-endereco").inert', 'salvar endereço como texto');
  await p.recarregar();
  await verificar('!window.codigoIndevidoEndereco && !document.querySelector("#formulario-endereco img") && document.querySelector("[name=street]").value.startsWith("<img")',
    'HTML no endereço é exibido como texto e não executa código');
  await preencher({ street: 'Novo endereço salvo no fechamento' });
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('LuaKids.autenticacao.obterConta().endereco?.street === "Novo endereço salvo no fechamento" && !document.querySelector("#formulario-endereco").inert', 'restaurar endereço fictício');
  await encherSacola();
  fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
  for (const rota of ['endereco', 'finalizar']) {
    await p.navegar(rota);
    await p.avaliar('LuaKids.dialogos.fecharTodos()');
    for (const largura of [390, 1440]) {
      await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 900, deviceScaleFactor: 1, mobile: largura < 500 });
      await pausa(120);
      await verificar('document.documentElement.scrollWidth <= innerWidth', `${rota} sem transbordamento em ${largura}px`);
      const captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
      fs.writeFileSync(path.join(raiz, `.cache/endereco-${rota}-${largura}.png`), Buffer.from(captura.data, 'base64'));
    }
  }
  await p.navegar('endereco');
  // A gravação em A pode terminar no servidor antes da saída; sua resposta não pode
  // contaminar B, nem o pedido/rascunho da nova conta.
  await preencher({ street: 'Última gravação exclusiva de A' });
  await p.avaliar('window.atrasarMetodoEndereco="PATCH"');
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('window.respostaEnderecoPendente', 'reter resposta de A');
  await p.avaliar('LuaKids.autenticacao.sair()');
  await entrar('+12025550102', '135790');
  await p.avaliar('window.liberarEndereco()');
  await pausa(250);
  await verificar('LuaKids.autenticacao.obterConta().telefone === "+12025550102" && !LuaKids.autenticacao.obterConta().endereco && document.querySelector("[name=street]").value === "" && !document.querySelector("#formulario-endereco").inert',
    'troca para B ignora resposta atrasada de A e não herda seu endereço');
  assert.equal((await lerEndereco()).length, 0);
  await preencher({ ...endereco, street: 'Rua exclusiva da interface B', number: 'S/N' });
  await p.enviarFormulario('formulario-endereco');
  await p.esperar('LuaKids.autenticacao.obterConta().endereco?.street === "Rua exclusiva da interface B" && !document.querySelector("#formulario-endereco").inert', 'criar endereço de B');
  const idA = linhas[0].cliente_id;
  await verificar(`(async () => {
    const c=LuaKids.configuracaoAutenticacao,s=JSON.parse(localStorage.getItem('lua-kids:auth:local:v1'));
    const r=await fetch(c.url+'/rest/v1/enderecos_clientes?select=*&cliente_id=eq.'+${JSON.stringify(idA)},
      {headers:{apikey:c.chavePublicavel,Authorization:'Bearer '+s.access_token}});
    return r.status===200 && (await r.json()).length===0;
  })()`, 'API com sessão de B não retorna endereço de A');
  await p.avaliar('window.falharLeituraEndereco=true');
  await p.avaliar('LuaKids.autenticacao.atualizarSessao()');
  await verificar('!!LuaKids.autenticacao.obterConta().id && !!LuaKids.autenticacao.obterConta().erroEndereco && !!document.querySelector("[data-action=acesso-recuperar]")',
    'falha de leitura mantém sessão e oferece tentar novamente');
  await p.avaliar('window.falharLeituraEndereco=false');
  await p.clicar('[data-action=acesso-recuperar]');
  await p.esperar('!LuaKids.autenticacao.obterConta().erroEndereco && document.querySelector("[name=street]").value === "Rua exclusiva da interface B"', 'recuperar endereço após falha');
  await p.avaliar('LuaKids.autenticacao.sair()');
  await verificar('!LuaKids.autenticacao.obterConta().endereco && !document.querySelector("#formulario-endereco") && LuaKids.sacola.calcularTotaisSacola().pieces >= 10',
    'saída oculta endereço e preserva sacola');
  assert.equal(navegador.erros.length, 0, 'Sem exceções JavaScript.');
  assert.ok(!navegador.respostas.some(r => /\.supabase\.co/.test(r.url)), 'Nenhum acesso online.');
  assert.ok(!navegador.respostas.some(r => /\.(js|css|png|jpg|woff2)(\?|$)/.test(r.url) && r.status >= 400), 'Sem recursos ausentes.');
  const evidencia = { data: new Date().toISOString(), ambiente: 'Supabase local / Docker',
    resultado: 'aprovado', cenarios, excecoesJavascript: 0, acessosSupabaseOnline: 0,
    preparacao: 'Removidos somente os endereços locais das duas contas fictícias para testar a primeira gravação.',
    falhasSimuladas: 'Leitura/escrita e atraso de respostas pelo fetch do navegador; evidência de comportamento da interface, não de RLS.',
    limites: ['Pedidos continuam demonstrativos no navegador.', 'Testes autenticados online, SMS real, CAPTCHA e custos pendentes.'],
  };
  fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261119_enderecos_interface_local.json'), JSON.stringify(evidencia, null, 2) + '\n');
  console.log('OK: interface, isolamento local e capturas; sem acesso à nuvem, recursos ausentes ou exceções JavaScript.');
})().catch(erro => { console.error('Falha no teste de endereços:', erro.message); process.exitCode = 1; })
  .finally(async () => {
    if (navegadorLimpo) await navegadorLimpo.fechar();
    if (navegador) {
      try { await navegador.pagina.avaliar('window.liberarEndereco?.(); LuaKids.autenticacao.obterConta().id ? LuaKids.autenticacao.sair() : undefined'); } catch { /* Limpeza de teste. */ }
      await navegador.fechar();
    }
    servidor?.kill();
  });
