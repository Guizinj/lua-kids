/** Dois navegadores com sessões reais locais, sem SMS nem dados de demonstração importados. */
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {raiz}=require('../../ferramentas/apoio/supabase-local.cjs');
const {abrirNavegador,pausa}=require('./navegador.cjs');
module.exports=async({sessoes,pedidos,aprovado,ler})=>{
 let servidor,admin,cliente;const cenarios=[];
 const registrar=t=>{cenarios.push(t);aprovado('Interface: '+t);};
 try{
  servidor=spawn(process.execPath,['servidor.mjs','--login-local'],{cwd:raiz,env:{...process.env,PORT:'5209'},windowsHide:true,stdio:'ignore'});
  for(let i=0;i<80;i++){try{if((await fetch('http://127.0.0.1:5209')).ok)break;}catch{}await pausa(100);}
  admin=await abrirNavegador(9277);cliente=await abrirNavegador(9278);const p=admin.pagina,q=cliente.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`(() => {
    const original=window.fetch.bind(window);window.fetch=async(url,opcoes)=>{
      const salvar=String(url?.url||url).includes('/rpc/salvar_entrega_pedido');
      const modo=salvar?window.modoEntrega:'';if(salvar)window.modoEntrega='';
      if(modo==='antes')return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
      const resposta=await original(url,opcoes);
      if(modo==='depois')return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
      if(modo==='atrasar'){window.entregaPendente=true;await new Promise(r=>window.liberarEntrega=()=>{window.entregaPendente=false;r()});}
      return resposta;
    };
  })()`});
  const iniciar=async pagina=>{await pagina.enviar('Page.navigate',{url:'http://127.0.0.1:5209/#/painel'});await pagina.esperar('window.LuaKids?.administracao && !LuaKids.autenticacao.obterConta().carregando','iniciar loja');};
  const entrar=async(pagina,sessao)=>{
   await pagina.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
   await pagina.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando','identidade conferida');
  };
  await iniciar(p);await iniciar(q);
  assert.ok(await p.avaliar('!document.querySelector("#formulario-entrega-pedido")'));
  await entrar(p,sessoes[0]);await p.navegar('painel/pedido/'+pedidos[0].codigo);
  assert.ok(await p.avaliar('!document.querySelector("#formulario-entrega-pedido") && document.body.textContent.includes("Acesso exclusivo")'));
  await entrar(p,sessoes[2]);await entrar(q,sessoes[0]);
  await p.navegar('painel/pedido/'+pedidos[0].codigo);await p.esperar('!!document.querySelector("#formulario-entrega-pedido")','formulário administrativo');
  await q.navegar('pedido/'+pedidos[0].codigo);await q.esperar('!!document.querySelector(".entrega-pedido")','consulta da cliente');
  assert.ok(await q.avaliar('!document.querySelector("#formulario-entrega-pedido")'));
  registrar('Visitante/cliente não têm formulário administrativo; cliente consulta o envio do próprio pedido.');
  const editar=async nome=>{await p.preencher('#formulario-entrega-pedido [name=nome]',nome);await p.enviarFormulario('formulario-entrega-pedido');};
  const salvo=async nome=>p.esperar(`!LuaKids.administracao.obterSituacao().ocupado && LuaKids.administracao.obterPedido(${JSON.stringify(pedidos[0].codigo)})?.delivery.despacho?.nome===${JSON.stringify(nome)}`,'entrega salva');
  await editar('Transportes da interface');await salvo('Transportes da interface');
  await p.recarregar();await p.esperar('document.querySelector("#formulario-entrega-pedido [name=nome]")?.value==="Transportes da interface"','persistência administrativa');
  await q.recarregar();await q.esperar('document.querySelector(".entrega-pedido")?.textContent.includes("Transportes da interface")','outro navegador ler');
  assert.equal((await ler(sessoes[0],pedidos[0]))[0].responsavel,'Transportes da interface');
  await p.clicar('[data-action=message][data-kind=shipping]');
  assert.ok(await p.avaliar('!document.querySelector("#message-text").readOnly && /conferindo a disponibilidade/.test(document.querySelector("#message-text").value)'));
  await p.clicar('[data-action=message-close]');
  registrar('Administrador salva pela RPC; recarga e outro navegador recuperam a mesma entrega; aviso segue o pedido oficial.');
  await p.avaliar('window.modoEntrega="antes"');await editar('Não deve gravar');
  await p.esperar('!LuaKids.administracao.obterSituacao().ocupado','falha antes da gravação');
  assert.equal((await ler(sessoes[0],pedidos[0]))[0].responsavel,'Transportes da interface');
  await p.avaliar('window.modoEntrega="depois"');await editar('Gravado com resposta perdida');await salvo('Gravado com resposta perdida');
  assert.equal((await ler(sessoes[0],pedidos[0]))[0].responsavel,'Gravado com resposta perdida');
  registrar('Falha antes da API não grava; resposta perdida após gravação é recuperada pela leitura do banco.');
  for(const largura of[390,1440]){
   await p.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:900,deviceScaleFactor:1,mobile:largura<500});
   assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'));
  }
  registrar('Formulário oficial preserva o layout em 390/1440px.');
  await p.avaliar('window.modoEntrega="atrasar"');await editar('Resultado administrativo tardio');
  await p.esperar('window.entregaPendente','resposta atrasada');
  assert.ok(await p.avaliar('document.querySelector("#formulario-entrega-pedido fieldset").disabled'));
  await entrar(p,sessoes[0]);await p.avaliar('window.liberarEntrega();true');await pausa(250);
  assert.ok(await p.avaliar('!document.querySelector("#formulario-entrega-pedido") && LuaKids.administracao.obterLista().length===0'));
  registrar('Operação em andamento desabilita o formulário; troca de conta descarta a resposta administrativa.');
  assert.equal(admin.erros.length+cliente.erros.length,0);
  return{cenarios,excecoesJavascript:0,navegadores:2};
 }finally{if(admin)await admin.fechar();if(cliente)await cliente.fechar();servidor?.kill();}
};
