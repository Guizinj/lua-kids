/** Conferência da entrega/WhatsApp demonstrativos, sem Docker, SMS ou escritas online. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const raiz = path.resolve(__dirname, '..');
const arquivoRelatorio = path.join(raiz, 'supabase/evidencias/20261123_entrega_previa.json');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const evidencia = { data: new Date().toISOString(), resultado: 'em conferência',
  ambiente: 'Chromium isolado no Windows; demonstração HTTP e ZIP extraído por arquivo', cenarios: [], limites: [
    'Entrega/rastreio são simulações no navegador; não há migração, autorização/RLS ou sincronização entre aparelhos nesta etapa.',
    'Combinações de mensagens são testadas com estados fictícios; transições demonstrativas também conferidas pela interface.',
    'Não abre o WhatsApp nem envia mensagens; confere texto, destinatário e URL preparados para abertura manual.',
    'ZIP conferido no Chromium Windows; macOS/Safari físico e serviços de transporte não testados.',
  ] };
if (fs.existsSync(arquivoRelatorio)) {
  const anterior = JSON.parse(fs.readFileSync(arquivoRelatorio, 'utf8'));
  evidencia.rodadasAnteriores = [...(anterior.rodadasAnteriores || []), {
    data: anterior.data, resultado: anterior.resultado, falha: anterior.falha,
    cenariosConcluidos: anterior.cenarios.length,
  }];
}
let servidor, navegador;
const salvar = () => fs.writeFileSync(arquivoRelatorio, JSON.stringify(evidencia, null, 2) + '\n');

(async () => {
  servidor = spawn(process.execPath, ['servidor.mjs', '--catalogo-demo'], {
    cwd: raiz, env: { ...process.env, PORT: '5207' }, windowsHide: true, stdio: 'ignore',
  });
  let pronto = false;
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch('http://127.0.0.1:5207')).status === 200) { pronto = true; break; } } catch { /* Inicialização. */ }
    await pausa(100);
  }
  assert.ok(pronto, 'Servidor de teste disponível');
  navegador = await abrirNavegador(9267);
  const p = navegador.pagina;
  const conferir = async (expressao, descricao) => {
    assert.ok(await p.avaliar(expressao), descricao);
    evidencia.cenarios.push(descricao); console.log('OK: ' + descricao);
  };
  const abrirAviso = async () => { await p.clicar('[data-action=message][data-kind=shipping]'); };
  const fecharAviso = async () => { await p.clicar('[data-action=message-close]'); };
  const preencherEntrega = async dados => {
    for (const [campo, valor] of Object.entries(dados))
      await p.preencher('#formulario-entrega-pedido [name=' + campo + ']', valor);
    await p.enviarFormulario('formulario-entrega-pedido');
    await p.esperar("document.querySelector('[data-despacho-resultado]').textContent.includes('salvos')", 'salvar entrega');
  };

  await p.enviar('Page.navigate', { url: 'http://127.0.0.1:5207/#/painel/pedido/LK-DEMO-1001' });
  await p.esperar('!!document.querySelector("#formulario-entrega-pedido")', 'entrega no painel');
  await p.avaliar("LuaKids.sacola.adicionarGrade('vestido-flor-de-lua',1)");
  const sacola = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)');
  const estoque = await p.avaliar('JSON.stringify([LuaKids.armazenamento.obterEstado().stock,LuaKids.armazenamento.obterEstado().sold])');
  const origem = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().orders)');
  await conferir("document.querySelector('[name=tipo]').disabled && document.querySelector('[name=tipo]').value==='local' && !LuaKids.armazenamento.obterEstado().orders.find(o=>o.id==='LK-DEMO-1001').delivery.despacho", 'Pedido antigo de Caruaru mantém entrega da loja sem preencher/gravar campos automaticamente');
  await abrirAviso();
  await conferir("!document.querySelector('#message-text').readOnly && /saiu para entrega/.test(document.querySelector('#message-text').value) && /gratuita/.test(document.querySelector('#message-text').value) && !/DEMONSTRAÇÃO|TESTE LOCAL|file:|localhost|127\\.0\\.0\\.1|Página do pedido/.test(document.querySelector('#message-text').value) && /demonstração/.test(document.querySelector('#message-dialog .notice').textContent)", 'Aviso local pronto para aprovação, editável, com demonstração fora do texto e sem link local');
  await conferir("new URL(document.querySelector('#message-whatsapp').href).pathname==='/5581900000001'", 'Destinatário do aviso é o telefone fictício do pedido');
  const sugestao = await p.avaliar("document.querySelector('#message-text').value");
  const editada = 'Olá! Ajustei o aviso 💕\nCódigo: A&B + 123? #detalhes';
  await p.preencher('#message-text', editada);
  await conferir(`new URL(document.querySelector('#message-whatsapp').href).searchParams.get('text')===${JSON.stringify(editada)} && document.querySelector('#message-whatsapp').target==='_blank'`, 'Link de abertura usa exatamente o texto editado, incluindo acentos, emoji, quebras e caracteres especiais');
  await p.clicar('[data-action=message-restore]');
  assert.equal(await p.avaliar("document.querySelector('#message-text').value"), sugestao);
  evidencia.cenarios.push('Restaurar recupera a sugestão e o link originais');
  await p.preencher('#message-text', ' \n ');
  await conferir("!document.querySelector('#message-whatsapp').hasAttribute('href') && document.querySelector('#message-whatsapp').getAttribute('aria-disabled')==='true'", 'Mensagem vazia não prepara um link para envio');
  await fecharAviso(); await abrirAviso();
  assert.equal(await p.avaliar("document.querySelector('#message-text').value"), sugestao);
  await fecharAviso();
  assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().orders)'), origem);
  evidencia.cenarios.push('Fechar/reabrir descarta edição temporária sem alterar pedidos ou registrar envio');

  await p.navegar('painel/pedido/LK-DEMO-1002');
  await conferir("document.querySelector('[name=tipo]').value==='combinar' && !document.querySelector('[name=tipo]').disabled && /Loteiro a combinar/.test(document.querySelector('#conteudo').textContent)", 'Destino externo começa a combinar, sem transformar preferência da cliente em transporte contratado');
  const entrega = { tipo: 'transportadora', nome: 'Transportes Exemplo', codigo: 'TESTE-123',
    link: 'https://rastreamento.example/consulta?codigo=TESTE-123&origem=loja', orientacoes: 'Receber no endereço combinado.\nApresentar documento.' };
  await preencherEntrega(entrega);
  await abrirAviso();
  await conferir("/foi confirmado/.test(document.querySelector('#message-text').value) && !/despachado|Código de rastreio|Acompanhe:/.test(document.querySelector('#message-text').value)", 'Rastreio preenchido não anuncia despacho enquanto pedido está confirmado');
  await fecharAviso();
  await p.clicar('[data-action=status][data-status=preparando]'); await abrirAviso();
  await conferir("/está em preparação/.test(document.querySelector('#message-text').value) && !/foi despachado/.test(document.querySelector('#message-text').value)", 'Mensagem de preparação segue a transição feita no painel');
  await fecharAviso(); await p.clicar('[data-action=status][data-status=enviado]');
  await p.recarregar();
  await p.esperar('!!document.querySelector("#formulario-entrega-pedido")', 'entrega após recarga');
  await conferir("document.querySelector('[name=nome]').value==='Transportes Exemplo' && document.querySelector('[name=codigo]').value==='TESTE-123' && document.querySelector('[name=orientacoes]').value.includes('\\n')", 'Dados de entrega e orientações persistem após recarregar');
  await abrirAviso();
  await conferir("/despachado pela Transportes Exemplo/.test(document.querySelector('#message-text').value) && /Código de rastreio: TESTE-123/.test(document.querySelector('#message-text').value) && /Acompanhe: https:/.test(document.querySelector('#message-text').value) && /Apresentar documento/.test(document.querySelector('#message-text').value)", 'Aviso de transporte usa nome, código, link e orientações salvos');
  await p.preencher('#message-text', 'Edição exclusiva do pedido de Beatriz.'); await fecharAviso();
  await p.navegar('painel/pedido/LK-DEMO-1001'); await abrirAviso();
  await conferir("!document.querySelector('#message-text').value.includes('Beatriz') && /saiu para entrega/.test(document.querySelector('#message-text').value)", 'Troca de pedido não reaproveita rascunho, texto ou destinatário anterior');
  await fecharAviso();
  await p.navegar('painel/pedido/LK-DEMO-1002');
  for (const [tipo, trecho] of [['correios', 'pelos Correios'], ['transportadora', 'pela Transportes Exemplo'], ['loteiro', 'com Transportes Exemplo'], ['combinar', 'informações do transporte serão combinadas']]) {
    await preencherEntrega({ tipo }); await abrirAviso();
    await conferir(`document.querySelector('#message-text').value.includes(${JSON.stringify(trecho)}) && !/\[[^\]]+\]/.test(document.querySelector('#message-text').value)`, 'Texto de envio conforme transporte: ' + tipo);
    await fecharAviso();
  }
  await preencherEntrega({ tipo: 'loteiro', nome: '', codigo: '', link: '', orientacoes: '' });
  await abrirAviso();
  await conferir("/loteiro combinado/.test(document.querySelector('#message-text').value) && !/Código de rastreio|Acompanhe:|Informações para recebimento:|undefined|null/.test(document.querySelector('#message-text').value)", 'Transporte sem dados opcionais produz mensagem completa sem campos vazios');
  await fecharAviso();

  // Estados fictícios para cobrir todas as sugestões sem criar movimentos de estoque.
  const estados = await p.avaliar(`(() => {
    const resultados=[]; const original=JSON.stringify(LuaKids.armazenamento.obterEstado().orders.find(o=>o.id==='LK-DEMO-1002'));
    for(const status of ['aguardando','confirmado','preparando','enviado','entregue','cancelado']) {
      LuaKids.armazenamento.alterarEstado(e=>{e.orders.find(o=>o.id==='LK-DEMO-1002').status=status});
      LuaKids.whatsapp.mostrarMensagemWhatsApp('LK-DEMO-1002','shipping');
      resultados.push({status,texto:document.querySelector('#message-text').value});document.querySelector('#message-dialog').close();
    }
    LuaKids.armazenamento.alterarEstado(e=>{e.orders[e.orders.findIndex(o=>o.id==='LK-DEMO-1002')]=JSON.parse(original)});
    return resultados;
  })()`);
  for (const { status, texto } of estados) {
    assert.ok(texto.includes('Beatriz Santos') && texto.includes('LK-DEMO-1002'), status);
    assert.ok(!/pago|pagamento confirmado|amanhã|reembolso|DEMONSTRAÇÃO|Página do pedido/.test(texto), status);
  }
  assert.match(estados.find(e => e.status === 'aguardando').texto, /conferindo a disponibilidade/);
  assert.match(estados.find(e => e.status === 'entregue').texto, /foi entregue/);
  assert.match(estados.find(e => e.status === 'cancelado').texto, /foi cancelado/);
  evidencia.cenarios.push('Seis estados sugerem textos de atendimento sem inventar pagamento, prazo ou reembolso');

  const antesInvalidos = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado())');
  for (const link of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'http://exemplo.test/rastreio', '/rastreio', 'https://usuario:senha@example.com/', 'https://example.com/\\outro', 'https://example.com/a\nb']) {
    await conferir(`(() => {try {LuaKids.despachos.salvar('LK-DEMO-1002',{tipo:'correios',link:${JSON.stringify(link)}});return false;}catch{return true;}})()`, 'Recusa link inválido sem gravar: ' + link.split(':')[0]);
  }
  await conferir("(() => {try {LuaKids.despachos.salvar('LK-DEMO-1002',{tipo:'local'});return false;}catch{return true;}})()", 'Destino externo não aceita entrega gratuita da loja');
  assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado())'), antesInvalidos);
  evidencia.cenarios.push('Validação inválida preserva integralmente o estado anterior');
  await p.preencher('[name=link]', 'javascript:alert(1)');
  await p.enviarFormulario('formulario-entrega-pedido');
  await conferir("/https:/.test(document.querySelector('[data-despacho-resultado]').textContent) && !LuaKids.armazenamento.obterEstado().orders.find(o=>o.id==='LK-DEMO-1002').delivery.despacho.link", 'Formulário mostra erro de link e mantém a entrega salva');
  const malicioso = '</textarea><img src=x onerror="window.codigoIndevido=1">';
  await preencherEntrega({ tipo: 'correios', nome: malicioso, codigo: '<b>TESTE</b>',
    link: entrega.link, orientacoes: '<script>window.codigoIndevido=1</script>\nTexto de exemplo.' });
  await p.avaliar("LuaKids.pedidos.selecionarCliente('demo-beatriz')");
  await p.navegar('pedido/LK-DEMO-1002');
  await conferir("!!document.querySelector('.entrega-pedido') && !document.querySelector('#formulario-entrega-pedido') && document.querySelector('.entrega-pedido dd').textContent==='Correios' && !document.querySelector('.entrega-pedido img,.entrega-pedido script,.entrega-pedido b') && !window.codigoIndevido", 'Cliente consulta o envio sem controles administrativos; HTML é exibido como texto');
  await conferir("document.querySelector('[data-link-rastreamento]').href.startsWith('https://rastreamento.example/') && document.querySelector('[data-link-rastreamento]').rel.includes('noopener')", 'Botão de rastreio usa somente link HTTPS validado e abre com proteção da janela');
  await p.avaliar("LuaKids.armazenamento.alterarEstado(e=>{e.orders.find(o=>o.id==='LK-DEMO-1002').delivery.despacho.link='javascript:alert(1)'})");
  await p.navegar('pedidos'); await p.navegar('pedido/LK-DEMO-1002');
  await conferir("!document.querySelector('[data-link-rastreamento]') && !window.codigoIndevido", 'Dado inválido já persistido não cria botão de rastreamento');
  await p.navegar('painel/pedido/LK-DEMO-1002');
  await abrirAviso();
  await conferir("!document.querySelector('#message-dialog img,#message-dialog script') && document.querySelector('#message-text').value.includes('</textarea>') && !window.codigoIndevido", 'Dados com HTML não fecham a área de edição nem executam código no diálogo');
  await fecharAviso();
  await preencherEntrega({ ...entrega, tipo: 'correios' });
  for (const largura of [390, 1440]) {
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 800, deviceScaleFactor: 1, mobile: largura < 500 });
    await p.navegar('painel/pedido/LK-DEMO-1002');
    await conferir('document.documentElement.scrollWidth<=innerWidth', 'Formulário sem transbordamento em ' + largura + 'px');
    await p.avaliar("document.querySelector('.entrega-pedido').scrollIntoView({block:'start'})"); await pausa(100);
    let captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(raiz, '.cache/entrega-painel-' + largura + '.png'), Buffer.from(captura.data, 'base64'));
    await abrirAviso();
    await conferir("(() => {const r=document.querySelector('#message-dialog').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height<=innerHeight&&document.querySelector('#message-dialog').scrollWidth<=document.querySelector('#message-dialog').clientWidth})()", 'Prévia editável cabe na tela em ' + largura + 'px');
    captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(raiz, '.cache/entrega-mensagem-' + largura + '.png'), Buffer.from(captura.data, 'base64'));
    await fecharAviso(); await p.navegar('pedido/LK-DEMO-1002');
    await conferir('document.documentElement.scrollWidth<=innerWidth && !!document.querySelector("[data-link-rastreamento]")', 'Consulta da cliente sem transbordamento em ' + largura + 'px');
  }
  assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)'), sacola);
  assert.equal(await p.avaliar('JSON.stringify([LuaKids.armazenamento.obterEstado().stock,LuaKids.armazenamento.obterEstado().sold])'), estoque);
  await conferir("(() => {const e=LuaKids.armazenamento.obterEstado();return e.orders.find(o=>o.id==='LK-DEMO-1002').delivery.preference==='Loteiro a combinar' && e.orders.find(o=>o.id==='LK-DEMO-1002').timeline.slice(-2).map(x=>x.status).join(',')==='preparando,enviado';})()", 'Preferência original e histórico preservados; salvar envio não muda andamento, sacola ou estoque');
  await conferir("(() => {const pedido={...LuaKids.armazenamento.obterEstado().orders[0],real:true};const html=LuaKids.entregaPedido.montar(pedido,false);return html.includes('Entrega e rastreamento')&&!html.includes('<form');})()", 'Consulta do cliente de banco continua sem formulário administrativo');
  await conferir("(() => {const original=LuaKids.pedidosConta.ativo;LuaKids.pedidosConta.ativo=true;let recusou=false;try{LuaKids.despachos.salvar('LK-DEMO-1002',{tipo:'correios'})}catch{recusou=true}finally{LuaKids.pedidosConta.ativo=original}return recusou;})()", 'Serviço recusa gravação demonstrativa no modo de pedidos do banco');

  // Pacote entregue: extração nova, manifesto e fontes iguais; navegação real por file:.
  const destino = path.join(raiz, '.cache/entrega-extraida-' + randomUUID());
  execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Expand-Archive -LiteralPath $env:LUA_KIDS_ZIP -DestinationPath $env:LUA_KIDS_DESTINO -ErrorAction Stop'], {
    windowsHide: true, stdio: 'pipe', env: { ...process.env, LUA_KIDS_ZIP: path.join(raiz, 'previa/Lua-Kids-previa.zip'), LUA_KIDS_DESTINO: destino },
  });
  const site = path.join(destino, 'Lua-Kids');
  const manifesto = JSON.parse(fs.readFileSync(path.join(site, 'manifesto.json'), 'utf8'));
  for (const f of manifesto.arquivos) {
    assert.equal(hash(fs.readFileSync(path.join(site, f.arquivo))), f.sha256);
    assert.equal(hash(fs.readFileSync(path.join(raiz, f.arquivo))), f.sha256);
  }
  await p.enviar('Page.navigate', { url: pathToFileURL(path.join(site, 'index.html')).href + '#/catalogo' });
  await p.esperar('window.LuaKids?.catalogoDados?.obterSituacao().pronto && !!document.querySelector(".product-card")', 'catálogo do ZIP', 25000);
  const id = await p.avaliar(`(() => {
    const produto=LuaKids.catalogoDados.listar().find(p=>p.id==='vestido-3-babados-laco');LuaKids.sacola.adicionarGrade(produto.id,2);
    return LuaKids.pedidos.criarPedido({name:'Cliente de exemplo',phone:'81900000003',cep:'50000000',city:'Recife',uf:'PE',street:'Rua Exemplo',number:'1',neighborhood:'Centro'});
  })()`);
  await p.navegar('painel/pedido/' + id);
  await preencherEntrega({ tipo: 'loteiro', nome: 'Loteiro de exemplo', orientacoes: 'Recebimento a combinar.' });
  await abrirAviso();
  await conferir("location.protocol==='file:' && !LuaKids.autenticacao.ativa && /conferindo a disponibilidade/.test(document.querySelector('#message-text').value) && !/file:/.test(document.querySelector('#message-text').value)", 'ZIP extraído abre catálogo real e permite simular entrega/aviso sem Docker ou Auth');
  await fecharAviso(); await p.recarregar();
  await p.esperar('!!document.querySelector("#formulario-entrega-pedido") && LuaKids.catalogoDados.obterSituacao().pronto', 'formulário após recarga do ZIP');
  await conferir("document.querySelector('[name=nome]').value==='Loteiro de exemplo'", 'Dados demonstrativos do ZIP persistem na recarga do mesmo navegador');
  assert.equal(navegador.erros.length, 0);
  const chamadas = navegador.requisicoes.filter(r => r.url.includes('.supabase.co'));
  assert.ok(chamadas.every(r => ['GET', 'OPTIONS'].includes(r.metodo) && (r.url.includes('/rest/v1/produtos?') || r.url.includes('/storage/v1/object/public/fotos-produtos/'))));
  assert.equal(navegador.requisicoes.filter(r => /^https:\/\/(wa\.me|rastreamento\.example)/.test(r.url)).length, 0);
  evidencia.requisicoesOnline = { total: chamadas.length, somenteLeituraPublica: true, mensagensOuRastreiosConsultados: 0 };
  evidencia.excecoesJavascript = 0;
  evidencia.zip = { arquivo: 'previa/Lua-Kids-previa.zip', sha256: hash(fs.readFileSync(path.join(raiz, 'previa/Lua-Kids-previa.zip'))), extraidoEConferido: true };
  evidencia.fontes = ['js/servicos/despachos.js', 'js/componentes/entrega-pedido.js', 'js/componentes/mensagem-whatsapp.js', 'js/paginas/pedidos.js', 'js/eventos.js', 'index.html', 'estilos/ajustes-previa.css', 'ferramentas/preparar-previa.cjs'].map(arquivo => ({ arquivo, sha256: hash(fs.readFileSync(path.join(raiz, arquivo))) }));
  evidencia.resultado = 'aprovado na prévia demonstrativa; sem alterações de banco ou envio de mensagens';
  salvar(); console.log('Entrega, mensagens e ZIP aprovados.');
})().catch(erro => {
  evidencia.resultado = 'interrompido'; evidencia.falha = erro.message; salvar();
  console.error(erro.message); process.exitCode = 1;
}).finally(async () => { if (navegador) await navegador.fechar(); servidor?.kill(); });
