/** Gestos reais em Chromium isolado, com catálogo fictício e sem acesso ao banco. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const raiz = path.resolve(__dirname, '..');
const origem = 'http://127.0.0.1:5206';
let servidor, navegador;

(async () => {
  servidor = spawn(process.execPath, ['servidor.mjs', '--catalogo-demo'], {
    cwd: raiz, env: { ...process.env, PORT: '5206' }, windowsHide: true, stdio: 'ignore',
  });
  let pronto = false;
  for (let i = 0; i < 60; i++) {
    try { pronto = (await fetch(origem)).ok; if (pronto) break; } catch { /* Inicialização. */ }
    await pausa(100);
  }
  assert.ok(pronto, 'Servidor exclusivo do teste disponível.');
  navegador = await abrirNavegador(9280);
  const p = navegador.pagina;
  await p.enviar('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: true });
  await p.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  await p.enviar('Page.navigate', { url: origem });
  await p.esperar('!!document.querySelector(".perks")', 'catálogo fictício');
  await p.avaliar(`LuaKids.demonstracao.produtos[0].images = ['dress','set','romper'].map((image,i)=>({image,alt:'Foto de teste '+(i+1)}))`);
  const id = 'vestido-flor-de-lua';
  await p.navegar('produto/' + id);
  const indice = () => p.avaliar('Number(document.querySelector("[data-galeria-produto]").dataset.indice)');
  const selecionar = i => p.clicar(`[data-action=produto-foto][data-indice="${i}"]`);
  const ponto = async () => {
    await p.avaliar('document.querySelector(".detail-photo").scrollIntoView({block:"center",behavior:"instant"})');
    return p.avaliar(`(() => { const r=document.querySelector('.detail-photo').getBoundingClientRect();
      return {x:r.left+r.width/2,y:Math.max(document.querySelector('#header').getBoundingClientRect().bottom+60,r.top+100)}; })()`);
  };
  async function gesto(dx, dy = 0, cancelar = false) {
    const a = await ponto();
    await p.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
    for (let i = 1; i <= 8; i++) {
      await p.enviar('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + dx*i/8, y: a.y + dy*i/8 }] });
      await pausa(20);
    }
    await p.enviar('Input.dispatchTouchEvent', { type: cancelar ? 'touchCancel' : 'touchEnd', touchPoints: [] });
    await pausa(220);
  }
  const memoriaAntes = await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado())');
  await gesto(-110); assert.equal(await indice(), 1, 'Deslizar à esquerda avança.');
  assert.equal(await p.avaliar('document.querySelector("[data-contador-fotos]").textContent'), '2 / 3');
  assert.equal(await p.avaliar(`document.querySelector('[data-action=produto-foto][data-indice="1"]').getAttribute('aria-pressed')`), 'true');
  assert.equal(await p.avaliar('document.querySelector("#foto-principal-produto").alt'), 'Foto de teste 2');
  await gesto(110); assert.equal(await indice(), 0, 'Deslizar à direita volta.');
  await gesto(110); assert.equal(await indice(), 2, 'A primeira foto volta à última.');
  await gesto(-110); assert.equal(await indice(), 0, 'A última foto avança à primeira.');
  await selecionar(1); await gesto(-110); assert.equal(await indice(), 2, 'Miniaturas e gesto compartilham seleção.');
  await gesto(-15); assert.equal(await indice(), 2, 'Toque curto não troca foto.');
  await gesto(-110, 0, true); assert.equal(await indice(), 2, 'Gesto cancelado não troca foto.');
  await selecionar(0);
  await gesto(5, -110);
  assert.equal(await indice(), 0, 'Rolagem vertical não troca foto.');
  assert.equal(await p.avaliar('scrollY>0'), true, 'Página continua rolando sobre a foto.');
  const a = await ponto();
  await p.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...a, id: 1 }] });
  await p.enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...a, id: 1 }, { x:a.x+40, y:a.y+40, id:2 }] });
  await p.enviar('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x:a.x-40, y:a.y, id:1 }, { x:a.x+80, y:a.y+40, id:2 }] });
  await p.enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(await indice(), 0, 'Dois dedos não trocam foto.');
  await p.enviar('Emulation.resetPageScaleFactor');
  await p.enviar('Emulation.setEmulatedMedia', { features: [{ name:'prefers-reduced-motion', value:'reduce' }] });
  await gesto(-110); assert.equal(await indice(), 1, 'Gesto funciona com movimento reduzido.');
  assert.equal(await p.avaliar('document.querySelector("#foto-principal-produto").getAnimations().length'), 0);
  const inicio = await ponto();
  await p.enviar('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[inicio] });
  await p.navegar('produto/conjunto-brisa');
  await p.enviar('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
  assert.equal(await p.avaliar('!!document.querySelector("[data-galeria-produto]")'), false, 'Foto única não recebe gesto/contador.');
  await p.navegar('produto/' + id); assert.equal(await indice(), 1, 'Navegar preserva a seleção do produto correto.');
  await p.enviar('Emulation.setDeviceMetricsOverride', { width:1440, height:1000, deviceScaleFactor:1, mobile:false });
  await p.enviar('Emulation.setTouchEmulationEnabled', { enabled:false });
  const mouse = await ponto();
  await p.enviar('Input.dispatchMouseEvent', { type:'mousePressed', ...mouse, button:'left', clickCount:1 });
  await p.enviar('Input.dispatchMouseEvent', { type:'mouseMoved', x:mouse.x-150, y:mouse.y, button:'left', buttons:1 });
  await p.enviar('Input.dispatchMouseEvent', { type:'mouseReleased', x:mouse.x-150, y:mouse.y, button:'left', clickCount:1 });
  assert.equal(await indice(), 2, 'Arrastar com mouse também funciona.');
  assert.equal(await p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado())'), memoriaAntes, 'Galeria não altera sacola, estoque ou pedidos.');
  assert.equal(await p.avaliar('document.documentElement.scrollWidth>innerWidth'), false);
  assert.deepEqual(navegador.erros, []);
  assert.equal(navegador.requisicoes.some(r=>r.url.includes('.supabase.co')), false, 'Teste não acessa o banco.');
  console.log('OK: swipe nos dois sentidos, volta nas bordas, miniaturas, contador e texto alternativo.');
  console.log('OK: rolagem vertical, dois dedos, cancelamento, troca de produto, foto única e movimento reduzido.');
  console.log('OK: mouse e dados da sacola/estoque/pedidos preservados; nenhuma chamada ao Supabase.');
})().catch(erro => { console.error(erro.message); process.exitCode=1; }).finally(async () => {
  if (navegador) await navegador.fechar();
  if (servidor) servidor.kill();
});
