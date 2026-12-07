/** CSP real no Chromium e entradas hostis em dados fictícios. Sem banco ou mensagens. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const { obterCabecalhos } = require('../ferramentas/apoio/cabecalhos-seguranca.cjs');
const raiz = path.resolve(__dirname, '..'), origem = 'http://127.0.0.1:5216';
const catalogoPublico = process.argv.includes('--catalogo-publico');
const cenarios = [];
const ok = texto => { cenarios.push(texto); console.log('OK: ' + texto); };
let servidor, navegador;

(async () => {
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const politica = obterCabecalhos()[0].value;
  assert.ok(html.indexOf('http-equiv="Content-Security-Policy"') < html.indexOf('<link'));
  assert.ok(!/unsafe-inline|unsafe-eval|localhost|127\.0\.0\.1|\*/.test(politica));
  assert.ok(!/\bon\w+=|\bstyle=|<script(?![^>]*\bsrc=)/i.test(html));
  servidor = spawn(process.execPath, ['servidor.mjs', ...(catalogoPublico ? [] : ['--catalogo-demo'])], {
    cwd: raiz, env: { ...process.env, PORT: '5216' }, stdio: 'ignore', windowsHide: true,
  });
  let resposta;
  for (let i = 0; i < 60; i++) {
    try { resposta = await fetch(origem); if (resposta.ok) break; } catch { /* Inicialização. */ }
    await pausa(100);
  }
  assert.ok(resposta?.ok, 'Servidor exclusivo do teste.');
  for (const { key, value } of obterCabecalhos()) assert.equal(resposta.headers.get(key), value);
  ok('CSP antes dos recursos; política pública sem loopback, wildcard, unsafe-inline ou unsafe-eval; cabeçalhos de proteção conferidos.');
  navegador = await abrirNavegador(9281);
  const p = navegador.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.violacoesCsp=[];
    document.addEventListener('securitypolicyviolation',e=>window.violacoesCsp.push({diretiva:e.effectiveDirective,destino:e.blockedURI}));
  ` });
  await p.enviar('Page.navigate', { url: origem + '/?phone=5511999999999' });
  await p.esperar('!!document.querySelector(".perks")', 'início', 30000);
  if (catalogoPublico) {
    assert.equal(await p.avaliar('LuaKids.autenticacao.ativa'), false, 'Prévia HTTP não autentica no projeto online.');
    const modelos = await p.avaliar('LuaKids.utilitarios.listarProdutos().map(p=>({id:p.id,fotos:p.images.length}))');
    assert.ok(modelos.length > 0);
    for (const modelo of modelos) {
      await p.navegar('produto/' + modelo.id);
      for (let i = 0; i < modelo.fotos; i++) {
        if (modelo.fotos > 1) await p.clicar(`[data-action=produto-foto][data-indice="${i}"]`);
        await p.esperar('document.querySelector("#foto-principal-produto")?.naturalWidth>0', 'foto pública permitida pela CSP', 25000);
      }
    }
    assert.deepEqual(await p.avaliar('window.violacoesCsp'), []);
    await p.enviar('Page.navigate', { url: pathToFileURL(path.join(raiz,'index.html')).href });
    await p.esperar('!!document.querySelector(".perks")', 'catálogo por arquivo com CSP', 30000);
    assert.deepEqual(await p.avaliar('window.violacoesCsp'), []);
    assert.equal(await p.avaliar('LuaKids.autenticacao.ativa'), false);
    const online = navegador.requisicoes.filter(r=>r.url.includes('.supabase.co/'));
    assert.ok(online.length > 0 && online.every(r=>['GET','OPTIONS'].includes(r.metodo) &&
      (new URL(r.url).pathname==='/rest/v1/produtos' || new URL(r.url).pathname.startsWith('/storage/v1/object/public/fotos-produtos/'))));
    assert.deepEqual(navegador.erros, []);
    ok('CSP permite catálogo e todas as fotos públicas por HTTP; abertura por arquivo preservada. Nenhum Auth, escrita ou mensagem online.');
    fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261207_csp_catalogo_publico.json'),JSON.stringify({
      data:new Date().toISOString(),resultado:'aprovado',cenarios,modelos: modelos.length,fotos:modelos.reduce((n,p)=>n+p.fotos,0),
      escritasOnline:0,sms:0,violacoesCsp:0,limites:['Prévia local com catálogo público; não valida login/CAPTCHA do domínio de produção.'],
    },null,2)+'\n');
    return;
  }
  for (const rota of ['catalogo', 'produto/vestido-flor-de-lua', 'favoritos', 'endereco', 'finalizar', 'pedidos', 'painel', 'painel/pedido/LK-DEMO-1001', 'como-comprar']) {
    await p.navegar(rota);
    assert.ok(await p.avaliar('!!document.querySelector("#conteudo").textContent.trim()'));
  }
  await p.avaliar(`LuaKids.sacola.adicionarGrade('vestido-flor-de-lua',2);LuaKids.telaSacola.renderizarSacola();document.querySelector('#cart-dialog').showModal()`);
  assert.equal(await p.avaliar('document.querySelector(".progress-fill").getBoundingClientRect().width/document.querySelector(".progress-track").getBoundingClientRect().width'), .8);
  await p.avaliar('LuaKids.dialogos.fecharTodos();LuaKids.menu.abrirMenu()');
  assert.equal(await p.avaliar(`document.querySelector('#menu-lateral a[href^="https://wa.me/"]').getAttribute('href')`), 'https://wa.me/5581981164812');
  await p.avaliar('LuaKids.dialogos.fecharTodos()');
  assert.equal(await p.avaliar(`new Promise(resolve=>{
    const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r5sAAAAASUVORK5CYII='),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'})),img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);resolve(img.naturalWidth===1)};
    img.onerror=()=>{URL.revokeObjectURL(url);resolve(false)};img.src=url;
  })`), true, 'Prévia raster em blob continua permitida.');
  assert.equal(await p.avaliar('window.violacoesCsp.length'), 0);
  assert.deepEqual(navegador.erros, []);
  ok('Navegação, produto, sacola/progresso, menu, cliente/painel demonstrativos e cores funcionam sem violações da CSP.');

  // Sem a defesa CSP APENAS neste navegador fictício, a codificação ainda deve proteger os dados.
  await p.enviar('Page.setBypassCSP', { enabled: true });
  const payload = '\"><img data-injecao src=x onerror="window.codigoIndevido=1"><svg data-injecao onload="window.codigoIndevido=1"></svg></textarea><script>window.codigoIndevido=1</script>';
  await p.avaliar(`(() => {
    const ataque=${JSON.stringify(payload)}, modelo=LuaKids.demonstracao.produtos[0];
    modelo.name=ataque;modelo.description=ataque;modelo.fabric=ataque;modelo.category=ataque;modelo.tag=ataque;
    modelo.sizes=['2',ataque];modelo.colors=[{name:ataque,hex:'red;background:url(https://nao-autorizado.invalid/)'}];
    LuaKids.armazenamento.alterarEstado(e=>{e.profile.name=ataque;for(const o of e.orders){
      Object.assign(o.customer,{name:ataque,street:ataque,complement:ataque});o.items[0].name=ataque;
      o.delivery.despacho={tipo:'correios',nome:ataque,codigo:ataque,orientacoes:ataque,link:'javascript:window.codigoIndevido=1'};
      o.attachment={name:ataque,data:'data:image/png;base64,AAAA" onerror="window.codigoIndevido=1',uploadedAt:new Date().toISOString()};
    }});
  })()`);
  for (const rota of ['inicio', 'catalogo', 'produto/vestido-flor-de-lua', 'conta', 'endereco', 'pedidos', 'painel/pedido/LK-DEMO-1001', 'pedido/LK-DEMO-1001']) {
    await p.navegar(rota);
    await pausa(50);
    assert.equal(await p.avaliar('!!document.querySelector("[data-injecao],#conteudo script") || !!window.codigoIndevido'), false, 'Entrada tratada como texto em ' + rota);
  }
  // Atributos com identificador também devem ser escapados, mesmo fora do catálogo validado.
  assert.equal(await p.avaliar(`(() => {const m={...LuaKids.demonstracao.produtos[0],id:${JSON.stringify(payload)}};const d=document.createElement('div');d.innerHTML=LuaKids.cartaoProduto.montarCartaoProduto(m);return !!d.querySelector('[data-injecao]')})()`), false);
  await p.avaliar(`LuaKids.whatsapp.mostrarMensagemWhatsApp('LK-DEMO-1001','order')`);
  assert.equal(await p.avaliar('!!document.querySelector("#message-dialog [data-injecao],#message-dialog script")'), false);
  await p.preencher('#message-text', 'Mensagem editada &phone=5511999999999 #texto https://wa.me/5511999999999');
  assert.equal(await p.avaliar(`(() => {const u=new URL(document.querySelector('#message-whatsapp').href);return u.origin==='https://wa.me'&&u.pathname==='/5581981164812'&&u.searchParams.size===1})()`), true);
  await p.avaliar('LuaKids.dialogos.fecharTodos()');
  for (const link of ['javascript:alert(1)', 'data:text/html,teste', '//exemplo.invalid/', 'http://exemplo.invalid/', 'https://usuario:senha@exemplo.invalid/', 'https://exemplo.invalid/\\outro', 'https://exemplo.invalid/a\nb'])
    assert.equal(await p.avaliar(`(() => {try{LuaKids.despachos.validarLink(${JSON.stringify(link)});return false}catch{return true}})()`), true);
  assert.equal(await p.avaliar('!!window.codigoIndevido'), false);
  ok('Entradas HTML/SVG, atributos e fechamento de textarea não executam mesmo sem CSP no navegador isolado; anexo adulterado e rastreios perigosos recusados; texto não muda destino do WhatsApp.');
  await p.enviar('Page.setBypassCSP', { enabled: false });
  await p.enviar('Page.reload');
  await p.esperar('!!window.LuaKids?.eventos && document.readyState==="complete"', 'recarregar com CSP aplicada');
  await p.avaliar('window.violacoesCsp=[]');
  // Estas sondas são criadas pela ferramenta do teste; não são adicionadas à aplicação.
  await p.avaliar(`(() => {
    const s=document.createElement('script');s.textContent='window.sondaInline=1';document.body.append(s);
    const b=document.createElement('button');b.setAttribute('onclick','window.sondaEvento=1');document.body.append(b);b.click();
    const externo=document.createElement('script');externo.src='https://nao-autorizado.invalid/injetado.js';document.head.append(externo);
    const css=document.createElement('style');css.textContent='body{display:none}';document.head.append(css);
    const d=document.createElement('div');d.id='sonda-style';d.setAttribute('style','display:none');document.body.append(d);
    const base=document.createElement('base');base.href='https://nao-autorizado.invalid/';document.head.append(base);
    const img=new Image();img.src='https://nao-autorizado.invalid/exfiltrar';document.body.append(img);
    const iframe=document.createElement('iframe');iframe.src='https://nao-autorizado.invalid/';document.body.append(iframe);
    const f=document.createElement('form');f.action='https://nao-autorizado.invalid/coleta';f.method='POST';document.body.append(f);f.submit();
  })()`);
  const avaliacao = await p.enviar('Runtime.evaluate', { expression: `(() => {try{new Function('window.sondaEval=1')();return false}catch(e){return e.name==='EvalError'}})()`, returnByValue: true, allowUnsafeEvalBlockedByCSP: false });
  assert.equal(avaliacao.result.value, true, 'Compilação de código bloqueada pela CSP.');
  assert.equal(await p.avaliar(`fetch('https://nao-autorizado.invalid/coleta').then(()=>false,()=>true)`), true);
  await pausa(200);
  assert.equal(await p.avaliar('!!(window.sondaInline||window.sondaEvento||window.sondaEval)'), false);
  assert.equal(await p.avaliar('getComputedStyle(document.body).display!=="none" && getComputedStyle(document.querySelector("#sonda-style")).display!=="none"'), true);
  assert.equal(await p.avaliar('document.baseURI.startsWith(' + JSON.stringify(origem) + ')'), true);
  const diretivas = await p.avaliar('[...new Set(window.violacoesCsp.map(v=>v.diretiva))]');
  for (const d of ['script-src-elem', 'script-src-attr', 'style-src-elem', 'style-src-attr', 'base-uri', 'img-src', 'frame-src', 'form-action', 'connect-src', 'script-src'])
    assert.ok(diretivas.includes(d), 'Bloqueio comprovado: ' + d);
  ok('Navegador bloqueia scripts inline/externos, handlers, eval, estilos embutidos, base, imagem/iframe externo, formulário e conexão não autorizados.');
  const evidencias = { data: new Date().toISOString(), resultado: 'aprovado', ambiente: 'Chromium isolado; HTTP loopback; dados fictícios; sem Supabase/SMS/WhatsApp', cenarios, diretivasBloqueadas: diretivas,
    limites: ['Não é teste de intrusão exaustivo ou garantia de ausência de falhas.', 'CSP desativada apenas durante a prova de escape, no navegador isolado.', 'Turnstile, Auth, Realtime e comprovantes oficiais requerem regressões locais e conferência publicada separadas.', 'GitHub Pages recebe CSP por meta; frame-ancestors e demais cabeçalhos dependem da hospedagem.'],
    sha256: Object.fromEntries(['index.html','servidor.mjs','estilos/seguranca.css','js/componentes/cores.js','js/componentes/cartao-produto.js','js/paginas/pedidos.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(raiz,f))).digest('hex')])) };
  assert.equal(navegador.requisicoes.some(r=>r.url.includes('.supabase.co') || r.url.startsWith('https://wa.me/')), false);
  fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261207_seguranca_interface.json'), JSON.stringify(evidencias,null,2)+'\n');
})().catch(erro => { console.error(erro.message); process.exitCode=1; }).finally(async () => {
  if (navegador) await navegador.fechar();
  if (servidor) servidor.kill();
});
