/** Interface isolada; sessões de OTP verificadas pela API reutilizadas apenas em memória. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {abrirNavegador,pausa}=require('./navegador.cjs');
const raiz=path.resolve(__dirname,'../..'),origem='http://127.0.0.1:5198';
module.exports=async({sessoes,pedidos,modelo,confirmar,ler,aprovado})=>{
 let servidor,navegador;const verificacoes=[],capturas=[];
 const registrar=t=>{verificacoes.push(t);aprovado('Interface: '+t);};
 try{
  servidor=spawn(process.execPath,['servidor.mjs','--login-local'],{cwd:raiz,env:{...process.env,PORT:'5198'},windowsHide:true,stdio:'ignore'});
  let ok=false;for(let i=0;i<120;i++){try{ok=(await fetch(origem)).ok;}catch{}if(ok)break;await pausa(100);}assert.ok(ok);
  navegador=await abrirNavegador(9268);const p=navegador.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
   const original=window.fetch.bind(window);
   window.fetch=async(url,opcoes)=>{
    const caminho=String(url?.url||url),metodo=opcoes?.method||'GET';
    const consulta=caminho.includes('/rest/v1/pedidos_clientes?'),confirmacao=caminho.includes('/rest/v1/rpc/confirmar_pedido');
    if(consulta&&window.falharPainel)return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
    const atrasar=consulta&&window.atrasarPainel||confirmacao&&window.atrasarConfirmacao;
    if(atrasar){window.atrasarPainel=false;window.atrasarConfirmacao=false;}
    const resposta=await original(url,opcoes);
    if(confirmacao&&window.perderConfirmacao){window.perderConfirmacao=false;return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});}
    if(atrasar){window.respostaAdministrativaPendente=true;await new Promise(r=>window.liberarPainel=()=>{window.respostaAdministrativaPendente=false;r();});}
    return resposta;
   };
  })()`});
  await p.enviar('Page.navigate',{url:origem+'/#/painel'});
  await p.esperar('window.LuaKids?.administracao && !LuaKids.autenticacao.obterConta().carregando','loja iniciar');
  assert.ok(await p.avaliar('!document.querySelector("#admin-table") && !!document.querySelector("a[href*=entrar]")'));
  const entrar=async s=>{
   await p.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(s))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
   await p.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando','conferir acesso da sessão');
  };
  for(const s of sessoes.slice(0,2)){await entrar(s);await p.navegar('painel/pedido/'+pedidos[0].codigo);assert.ok(await p.avaliar('document.body.textContent.includes("Acesso exclusivo") && !document.querySelector(".order-heading") && !document.querySelector("[data-action=administracao-confirmar]")'));}
  registrar('visitante precisa entrar; contas A/B não abrem painel ou detalhe administrativo por link direto.');
  await entrar(sessoes[2]);await p.navegar('painel');
  assert.ok(await p.avaliar(`!!document.querySelector('#admin-table') && document.body.textContent.includes(${JSON.stringify(pedidos[0].codigo)}) && document.body.textContent.includes(${JSON.stringify(pedidos[1].codigo)})`));
  await p.preencher('#admin-search',pedidos[0].codigo);
  assert.equal(await p.avaliar('document.querySelectorAll("#admin-table tbody tr").length'),1);
  await p.preencher('#admin-search','');await p.navegar('painel/pedido/'+pedidos[0].codigo);
  assert.ok(await p.avaliar('!!document.querySelector("[data-action=administracao-confirmar]") && !!document.querySelector("[data-action=administracao-cancelar]") && !document.querySelector("#dispatch-file")'));
  const estoqueAntes=await p.avaliar(`LuaKids.catalogoDados.listar().find(p=>p.id===${JSON.stringify(modelo)}).stock`);
  await p.clicar('[data-action=administracao-confirmar]');await p.clicar('[data-action=dialogo-voltar]');
  assert.equal((await ler(sessoes[0],pedidos[0].pedido_id))[0].status,'aguardando');
  await p.clicar('[data-action=administracao-confirmar]');await p.clicar('[data-action=dialogo-confirmar]');
  await p.esperar(`!LuaKids.administracao.obterSituacao().ocupado && LuaKids.administracao.obterPedido(${JSON.stringify(pedidos[0].codigo)})?.status==='confirmado'`,'confirmação no banco');
  assert.equal(await p.avaliar(`LuaKids.catalogoDados.listar().find(p=>p.id===${JSON.stringify(modelo)}).stock`),estoqueAntes-2);
  assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-confirmar]") && document.querySelectorAll(".timeline li").length===2'));
  await p.recarregar();await p.esperar('LuaKids.administracao.obterSituacao().pronto && !!document.querySelector(".order-heading")','recarga do painel');
  assert.ok(await p.avaliar('document.querySelector(".order-heading").textContent.includes("Confirmado")'));
  registrar('C consulta A/B, filtra pedidos, volta sem confirmar e confirma com reserva; recarga conserva status e histórico. Anexos permanecem indisponíveis.');
  await entrar(sessoes[0]);await p.navegar('pedido/'+pedidos[0].codigo);
  await p.esperar('!!document.querySelector(".order-heading")','cliente recuperar confirmação');
  assert.ok(await p.avaliar('document.querySelector(".order-heading").textContent.includes("Confirmado") && !document.querySelector("[data-action=administracao-confirmar]")'));
  await entrar(sessoes[2]);await p.navegar('painel/pedido/'+pedidos[1].codigo);
  await p.avaliar('window.perderConfirmacao=true');await p.clicar('[data-action=administracao-confirmar]');await p.clicar('[data-action=dialogo-confirmar]');
  await p.esperar('!LuaKids.administracao.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("resultado")','resposta perdida');
  assert.equal((await ler(sessoes[1],pedidos[1].pedido_id))[0].status,'confirmado');
  assert.equal((await confirmar(sessoes[2],pedidos[1])).status,200);
  registrar('cliente recupera a confirmação sem controles administrativos; perder a resposta depois de reservar permite conferir/repetir sem duplicar.');
  await p.navegar('painel/pedido/'+pedidos[2].codigo);await p.avaliar('window.atrasarConfirmacao=true');
  await p.clicar('[data-action=administracao-confirmar]');await p.clicar('[data-action=dialogo-confirmar]');
  await p.esperar('window.respostaAdministrativaPendente','resposta de confirmação atrasada');
  await entrar(sessoes[0]);await p.avaliar('window.liberarPainel();true');await pausa(150);
  assert.ok(await p.avaliar('LuaKids.administracao.obterLista().length===0 && !document.querySelector(".order-heading") && !document.querySelector("[data-action=administracao-confirmar]")'));
  assert.equal((await ler(sessoes[0],pedidos[2].pedido_id))[0].status,'confirmado');
  registrar('troca de C para A durante confirmação descarta resposta administrativa; o resultado já gravado fica consultável pelo dono do pedido.');
  await entrar(sessoes[2]);await p.navegar('painel/pedido/'+pedidos[1].codigo);
  await p.avaliar('window.falharPainel=true;LuaKids.administracao.carregar();true');
  await p.esperar('!!LuaKids.administracao.obterSituacao().erro','erro de consulta');
  assert.ok(await p.avaliar('!document.querySelector(".order-heading") && !!document.querySelector("[data-action=administracao-recarregar]")'));
  await p.avaliar('window.falharPainel=false');await p.clicar('[data-action=administracao-recarregar]');
  await p.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando','painel recuperar');
  await p.avaliar('window.atrasarPainel=true;LuaKids.administracao.carregar();true');await p.esperar('window.respostaAdministrativaPendente','consulta administrativa atrasada');
  await entrar(sessoes[0]);await p.avaliar('window.liberarPainel();true');await pausa(150);
  assert.ok(await p.avaliar('LuaKids.administracao.obterLista().length===0 && !document.querySelector(".order-heading") && document.body.textContent.includes("Acesso exclusivo")'));
  registrar('falha no painel não mostra exemplos; consulta atrasada de C é descartada depois de trocar para A.');
  await entrar(sessoes[2]);
  for(const rota of ['painel','painel/pedido/'+pedidos[0].codigo]){
   await p.navegar(rota);await p.enviar('Page.bringToFront');
   for(const largura of [390,1440]){
    await p.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura<500});
    await p.avaliar('document.querySelector("#toast").classList.remove("visible");Promise.race([Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode()})).then(()=>document.fonts.ready).then(()=>true),new Promise((_,r)=>setTimeout(()=>r(new Error("Fotos não carregaram")),12000))])');
    assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'));
    const captura=await p.enviar('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});const arquivo='.cache/admin-'+(rota==='painel'?'painel':'pedido')+'-'+largura+'.png';fs.writeFileSync(path.join(raiz,arquivo),Buffer.from(captura.data,'base64'));capturas.push(arquivo);
   }
  }
  await p.avaliar('LuaKids.autenticacao.sair()');await p.navegar('painel');assert.ok(await p.avaliar('!document.querySelector("#admin-table") && LuaKids.administracao.obterLista().length===0'));
  assert.deepEqual(navegador.erros,[]);assert.ok(!navegador.respostas.some(r=>r.url.includes('.supabase.co')));assert.ok(!navegador.respostas.some(r=>/\.(js|css|png|jpg|woff2)(\?|$)/.test(r.url)&&r.status>=400));
  registrar('saída remove dados do painel; telas 390/1440px sem transbordamento, exceções JavaScript ou chamadas online.');
  return {resultado:'aprovado',verificacoes,capturas,excecoesJavascript:0,chamadasOnline:0,limite:'Falhas/atrasos são simulações da interface; privilégios e concorrência usam API real separadamente.'};
 }finally{if(navegador)await navegador.fechar();servidor?.kill();}
};
