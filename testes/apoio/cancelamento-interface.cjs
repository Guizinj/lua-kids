/** Cancelamento pelo navegador isolado, com falhas de rede controladas e sessão real local. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const {abrirNavegador,pausa}=require('./navegador.cjs');
const raiz=path.resolve(__dirname,'../..'),origem='http://127.0.0.1:5199';
module.exports=async({sessoes,pedidos,modelo,cancelar,ler,aprovado})=>{
 let servidor,navegador;const verificacoes=[],capturas=[];
 const registrar=t=>{verificacoes.push(t);aprovado('Interface: '+t);};
 try{
  servidor=spawn(process.execPath,['servidor.mjs','--login-local'],{cwd:raiz,env:{...process.env,PORT:'5199'},windowsHide:true,stdio:'ignore'});
  let ok=false;for(let i=0;i<120;i++){try{ok=(await fetch(origem)).ok;}catch{}if(ok)break;await pausa(100);}assert.ok(ok);
  navegador=await abrirNavegador(9269);const p=navegador.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
   const original=window.fetch.bind(window);
   window.fetch=async(url,opcoes)=>{
    const caminho=String(url?.url||url),cancelamento=caminho.includes('/rest/v1/rpc/cancelar_pedido');
    const consulta=caminho.includes('/rest/v1/pedidos_clientes?');
    if(cancelamento&&window.modoCancelar==='antes')return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
    if(consulta&&window.falharConsultaCancelamento)return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
    const atrasar=cancelamento&&window.modoCancelar==='atrasar'||consulta&&window.atrasarConsultaCancelamento;
    if(atrasar){window.modoCancelar='';window.atrasarConsultaCancelamento=false;}
    const resposta=await original(url,opcoes);
    if(cancelamento&&window.modoCancelar==='depois'){window.modoCancelar='';return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});}
    if(atrasar){window.respostaCancelamentoPendente=true;await new Promise(r=>window.liberarCancelamento=()=>{window.respostaCancelamentoPendente=false;r();});}
    return resposta;
   };
  })()`});
  await p.enviar('Page.navigate',{url:origem+'/#/painel'});
  await p.esperar('window.LuaKids?.administracao && !LuaKids.autenticacao.obterConta().carregando','loja iniciar');
  assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-cancelar]") && !!document.querySelector("a[href*=entrar]")'));
  const entrar=async s=>{
   await p.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(s))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
   await p.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando','acesso da sessão');
  };
  for(const s of sessoes.slice(0,2)){
   await entrar(s);await p.navegar('painel/pedido/'+pedidos[0].codigo);
   assert.ok(await p.avaliar('document.body.textContent.includes("Acesso exclusivo") && !document.querySelector("[data-action=administracao-cancelar]")'));
  }
  registrar('visitante e contas A/B não recebem controles de cancelamento ou detalhe administrativo.');
  await entrar(sessoes[2]);
  const abrir=async i=>{await p.navegar('painel/pedido/'+pedidos[i].codigo);await p.esperar('!!document.querySelector("[data-action=administracao-cancelar]")','botão de cancelar');};
  const acionar=async()=>{await p.clicar('[data-action=administracao-cancelar]');assert.ok(await p.avaliar('document.querySelector("#dialogo-aviso").textContent.includes("Se houver grades reservadas")'));await p.preencher('#dialogo-motivo','Cancelamento de teste local');await p.clicar('[data-action=dialogo-confirmar]');};
  const esperarCancelado=async i=>p.esperar(`!LuaKids.administracao.obterSituacao().ocupado && LuaKids.administracao.obterPedido(${JSON.stringify(pedidos[i].codigo)})?.status==='cancelado'`,'cancelamento no painel');
  const estoqueTela=()=>p.avaliar(`LuaKids.catalogoDados.listar().find(x=>x.id===${JSON.stringify(modelo)}).stock`);
  await abrir(0);const semReserva=await estoqueTela();
  await p.clicar('[data-action=administracao-cancelar]');await p.clicar('[data-action=dialogo-voltar]');
  assert.equal((await ler(sessoes[0],pedidos[0].pedido_id))[0].status,'aguardando');
  await acionar();await esperarCancelado(0);assert.equal(await estoqueTela(),semReserva);
  assert.ok(await p.avaliar('!document.querySelector("[data-action=administracao-cancelar]") && !document.querySelector("[data-action=administracao-confirmar]") && document.querySelectorAll(".timeline li").length===2 && document.querySelector("#toast").textContent.includes("Não havia reserva")'));
  registrar('Voltar não cancela; cancelar aguardando mantém estoque, registra histórico e remove ações de confirmar/cancelar.');
  await abrir(1);const comReserva=await estoqueTela();await acionar();await esperarCancelado(1);assert.equal(await estoqueTela(),comReserva+2);
  assert.ok(await p.avaliar('document.querySelectorAll(".timeline li").length===3 && document.querySelector("#toast").textContent.includes("reserva foi devolvida")'));
  await p.recarregar();await p.esperar('LuaKids.administracao.obterSituacao().pronto && !!document.querySelector(".order-heading")','cancelado após recarga');
  assert.ok(await p.avaliar('document.querySelector(".order-heading").textContent.includes("Cancelado") && !document.querySelector("[data-action=administracao-cancelar]")'));
  await entrar(sessoes[1]);await p.navegar('pedido/'+pedidos[1].codigo);await p.esperar('!!document.querySelector(".order-heading")','cliente ler cancelado');
  assert.ok(await p.avaliar('document.querySelector(".order-heading").textContent.includes("Cancelado") && !document.querySelector("[data-action=administracao-cancelar]")'));
  await p.clicar('[data-action=message][data-kind=order]');assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("Status: Cancelado")'));await p.clicar('[data-action=message-close]');
  registrar('Cancelar reservado devolve duas grades; recarga e conta cliente mostram Cancelado com histórico completo. Mensagem manual inclui status.');
  await entrar(sessoes[2]);await abrir(2);const antesFalha=await estoqueTela();await p.avaliar('window.modoCancelar="antes"');await acionar();
  await p.esperar('!LuaKids.administracao.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("resultado")','falha anterior à API');
  assert.equal((await ler(sessoes[0],pedidos[2].pedido_id))[0].status,'confirmado');assert.equal(await estoqueTela(),antesFalha);
  await p.avaliar('window.modoCancelar=""');await acionar();await esperarCancelado(2);assert.equal(await estoqueTela(),antesFalha+2);
  registrar('Falha antes da API não anuncia sucesso nem muda estoque/status; nova tentativa cancela normalmente.');
  await abrir(3);const antesPerdida=await estoqueTela();await p.avaliar('window.modoCancelar="depois"');await acionar();
  await p.esperar('!LuaKids.administracao.obterSituacao().ocupado && document.querySelector("#toast").textContent.includes("resultado")','resposta perdida após devolução');
  assert.equal((await ler(sessoes[0],pedidos[3].pedido_id))[0].status,'cancelado');assert.equal((await cancelar(sessoes[2],pedidos[3])).status,200);
  await p.clicar('[data-action=administracao-recarregar]');await p.esperar('!LuaKids.administracao.obterSituacao().carregando','painel atualizado');
  await p.avaliar('LuaKids.catalogoDados.carregar().then(()=>true)');assert.equal(await estoqueTela(),antesPerdida+2);
  registrar('Resposta perdida após devolução pode ser consultada e repetida sem devolver estoque novamente.');
  await abrir(4);await p.avaliar('window.modoCancelar="atrasar"');await acionar();await p.esperar('window.respostaCancelamentoPendente','cancelamento atrasado');
  await entrar(sessoes[0]);await p.avaliar('window.liberarCancelamento();true');await pausa(150);
  assert.ok(await p.avaliar('LuaKids.administracao.obterLista().length===0 && !document.querySelector(".order-heading") && !document.querySelector("[data-action=administracao-cancelar]")'));
  assert.equal((await ler(sessoes[0],pedidos[4].pedido_id))[0].status,'cancelado');
  registrar('Troca C→A durante cancelamento descarta resposta administrativa; o resultado permanece no histórico do cliente correto.');
  await entrar(sessoes[2]);await p.navegar('painel/pedido/'+pedidos[1].codigo);
  await p.avaliar('window.falharConsultaCancelamento=true;LuaKids.administracao.carregar();true');await p.esperar('!!LuaKids.administracao.obterSituacao().erro','histórico indisponível');
  assert.ok(await p.avaliar('!document.querySelector(".order-heading") && !!document.querySelector("[data-action=administracao-recarregar]")'));
  await p.avaliar('window.falharConsultaCancelamento=false');await p.clicar('[data-action=administracao-recarregar]');await p.esperar('!LuaKids.administracao.obterSituacao().carregando && LuaKids.administracao.obterSituacao().pronto','histórico recuperado');
  await p.navegar('painel');await p.avaliar('document.querySelector("#admin-status").value="cancelado";LuaKids.painel.atualizarTabelaPedidos()');
  assert.ok(await p.avaliar('document.querySelectorAll("#admin-table tbody tr").length>=5 && [...document.querySelectorAll("#admin-table tbody tr")].every(t=>t.textContent.includes("Cancelado"))'));
  for(const rota of ['painel/pedido/'+pedidos[1].codigo,'pedido/'+pedidos[1].codigo]){
   if(rota.startsWith('pedido/'))await entrar(sessoes[1]);await p.navegar(rota);await p.esperar('!!document.querySelector(".order-heading")','detalhe cancelado');await p.enviar('Page.bringToFront');
   for(const largura of [390,1440]){
    await p.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura<500});
    await p.avaliar('document.querySelector("#toast").classList.remove("visible");Promise.race([Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode()})).then(()=>document.fonts.ready).then(()=>true),new Promise((_,r)=>setTimeout(()=>r(new Error("Fotos não carregaram")),12000))])');
    assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'));const img=await p.enviar('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});const arq='.cache/cancelado-'+(rota.startsWith('painel')?'administrador':'cliente')+'-'+largura+'.png';fs.writeFileSync(path.join(raiz,arq),Buffer.from(img.data,'base64'));capturas.push(arq);
   }
  }
  await p.avaliar('LuaKids.autenticacao.sair()');await p.navegar('painel');assert.ok(await p.avaliar('!document.querySelector("#admin-table") && LuaKids.administracao.obterLista().length===0'));
  assert.deepEqual(navegador.erros,[]);assert.ok(!navegador.respostas.some(r=>r.url.includes('.supabase.co')));assert.ok(!navegador.respostas.some(r=>/\.(js|css|png|jpg|woff2)(\?|$)/.test(r.url)&&r.status>=400));
  registrar('Falha de histórico não usa exemplos; filtro Cancelado, saída e detalhes administrador/cliente em 390/1440px aprovados, sem exceções ou chamadas online.');
  return {resultado:'aprovado',verificacoes,capturas,excecoesJavascript:0,chamadasOnline:0,limite:'Falhas/atrasos simulados exercitam a interface; a segurança e os movimentos são conferidos separadamente na API.'};
 }finally{if(navegador)await navegador.fechar();servidor?.kill();}
};
