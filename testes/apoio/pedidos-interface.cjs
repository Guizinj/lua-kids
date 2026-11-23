/** Criação e histórico reais em navegadores isolados; falhas simuladas só verificam a interface. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {abrirNavegador,pausa}=require('./navegador.cjs');
const raiz=path.resolve(__dirname,'../..'),origem='http://127.0.0.1:5197',chaveAuth='lua-kids:auth:local:v1';
const vestido='vestido-3-babados-laco',conjunto='conjunto-basico';

module.exports=async({sessoes,marcador,ler,requisitar,aprovado})=>{
  let servidor,navegador,outro;
  const verificacoes=[],capturas=[];
  const registrar=texto=>{verificacoes.push(texto);aprovado('Interface: '+texto);};
  try{
    servidor=spawn(process.execPath,['servidor.mjs','--login-local'],{cwd:raiz,env:{...process.env,PORT:'5197'},windowsHide:true,stdio:'ignore'});
    let disponivel=false;for(let i=0;i<100;i++){try{disponivel=(await fetch(origem)).ok;}catch{}if(disponivel)break;await pausa(100);}assert.ok(disponivel);
    navegador=await abrirNavegador(9265);const p=navegador.pagina;
    await p.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
      const original=window.fetch.bind(window),gravar=Storage.prototype.setItem;
      Storage.prototype.setItem=function(chave,valor){if(window.bloquearGravacaoPedido&&chave.includes('prototype:v1'))throw new DOMException('Quota fictícia','QuotaExceededError');return gravar.call(this,chave,valor);};
      window.fetch=async(url,opcoes)=>{
        const caminho=String(url?.url||url),metodo=opcoes?.method||url?.method||'GET';
        const rpc=caminho.includes('/rest/v1/rpc/registrar_pedido'),consulta=caminho.includes('/rest/v1/pedidos_clientes?');
        if(rpc&&window.modoPedido==='antes')return new Response(JSON.stringify({message:'Conexão simulada'}),{status:503,headers:{'Content-Type':'application/json'}});
        if(consulta&&window.falharHistorico)return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
        const atrasar=(rpc&&window.atrasarPedido==='POST')||(consulta&&window.atrasarPedido==='GET');
        if(atrasar)window.atrasarPedido='';
        const resposta=await original(url,opcoes);
        if(rpc&&resposta.ok&&window.modoPedido==='depois')return new Response(JSON.stringify({message:'Resposta perdida simulada'}),{status:503,headers:{'Content-Type':'application/json'}});
        if(rpc&&resposta.ok&&window.modoPedido==='armazenamento')window.bloquearGravacaoPedido=true;
        if(atrasar){window.respostaPedidoPendente=true;await new Promise(resolver=>{window.liberarPedido=resolver;});window.respostaPedidoPendente=false;}
        return resposta;
      };
    })()`});
    const iniciar=async pagina=>{
      await pagina.enviar('Page.navigate',{url:origem+'/#/catalogo'});
      await pagina.esperar('window.LuaKids?.pedidosConta && LuaKids.catalogoDados.obterSituacao().pronto && !LuaKids.autenticacao.obterConta().carregando','loja iniciar');
    };
    const entrar=async(pagina,sessao)=>{
      await pagina.avaliar(`localStorage.setItem(${JSON.stringify(chaveAuth)},${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
      await pagina.esperar(`LuaKids.autenticacao.obterConta().id===${JSON.stringify(sessao.user.id)} && LuaKids.pedidosConta.obterSituacao().pronto`,'histórico da sessão carregar');
    };
    const sacola=()=>p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)');
    const montarSacola=()=>p.avaliar(`LuaKids.armazenamento.alterarEstado(e=>{e.cart={${JSON.stringify(vestido)}:1,${JSON.stringify(conjunto)}:1}});LuaKids.estrutura.renderizarCabecalho()`);
    const preparar=async(rua='Rua fictícia pedido')=>{
      await p.navegar('finalizar');await p.esperar('!!document.querySelector("#checkout-form")','fechamento disponível');
      await p.avaliar('LuaKids.dialogos.fecharTodos()');
      for(const [campo,valor]of Object.entries({cep:'55000001',city:'Caruaru',uf:'PE',neighborhood:'Bairro fictício',street:rua,number:'12A',complement:'',preference:'Transportador fictício',notes:marcador}))
        await p.preencher('#checkout-form [name='+campo+']',valor);
      await p.avaliar('document.querySelector("#checkout-form [name=saveAddress]").checked=false');
    };
    const enviar=()=>p.enviarFormulario('checkout-form');
    const aguardarErro=()=>p.esperar('!document.querySelector("#checkout-form").inert && !LuaKids.pedidosConta.obterSituacao().ocupado && document.querySelector("#toast").textContent.length>0','envio com erro devolver formulário');
    const aguardarCriacao=()=>p.esperar('location.hash.startsWith("#/pedido/") && LuaKids.pedidosConta.obterSituacao().pronto && !!document.querySelector(".order-heading")','pedido confirmado na tela');
    const quantidade=async sessao=>(await ler(sessao)).length;
    const antesA=await quantidade(sessoes[0]),antesB=await quantidade(sessoes[1]);
    await iniciar(p);await montarSacola();const sacolaInicial=await sacola();
    await p.navegar('finalizar');assert.ok(await p.avaliar('!document.querySelector("#checkout-form") && !!document.querySelector("a[href*=entrar]")'));
    await entrar(p,sessoes[0]);
    await p.avaliar(`LuaKids.armazenamento.alterarEstado(e=>{e.orders.unshift({id:'LK-ANTIGO-TESTE',customer:{id:'auth-local:'+LuaKids.autenticacao.obterConta().id,name:'Pedido antigo do navegador',phone:'+12025550101'},items:[],total:1,pieces:1,status:'aguardando',reserved:false,createdAt:new Date().toISOString(),timeline:[],attachment:null,delivery:{fee:0}})})`);
    await p.navegar('pedidos');assert.ok(!await p.avaliar('document.body.textContent.includes("LK-ANTIGO-TESTE")'));
    assert.equal(await quantidade(sessoes[0]),antesA);assert.equal(await sacola(),sacolaInicial);
    registrar('login preserva sacola e o histórico do banco não importa pedidos antigos do navegador.');

    await preparar();await p.avaliar('window.modoPedido="antes"');await enviar();await aguardarErro();
    assert.equal(await sacola(),sacolaInicial);assert.ok(await p.avaliar('!!LuaKids.pedidosConta.obterPendente() && document.querySelector("[name=street]").value==="Rua fictícia pedido"'));
    assert.equal(await quantidade(sessoes[0]),antesA);
    await p.avaliar('window.modoPedido=""');await enviar();await aguardarCriacao();
    const codigo1=await p.avaliar('location.hash.split("/")[2].split("?")[0]');
    assert.equal(await quantidade(sessoes[0]),antesA+1);assert.equal(await sacola(),'{}');
    assert.ok(await p.avaliar('LuaKids.armazenamento.obterEstado().orders.length===1 && !LuaKids.pedidosConta.obterPendente() && document.body.textContent.includes("R$ 305,00")'));
    registrar('falha antes da API mantém campos/sacola; repetição registra uma vez, limpa só após confirmar e mantém exemplos separados.');
    await p.clicar('[data-action=message][data-kind=order]');
    assert.ok(await p.avaliar('document.querySelector("#message-text").value.includes("TESTE LOCAL LUA KIDS") && document.querySelector("#message-text").value.includes("Pagamento e disponibilidade")'));
    assert.ok(await p.avaliar('document.querySelector("#message-dialog a[target=_blank]").href.startsWith("https://wa.me/")'));
    await p.clicar('[data-action=message-close]');
    registrar('mensagem de WhatsApp usa o pedido do banco, identifica teste e depende de abertura/envio manual.');

    await montarSacola();await preparar('Rua resposta perdida');const bagPerdida=await sacola();
    await p.avaliar('window.modoPedido="depois"');await enviar();await aguardarErro();
    const pendente=await p.avaliar('LuaKids.pedidosConta.obterPendente()');
    assert.equal(await quantidade(sessoes[0]),antesA+2);assert.equal(await sacola(),bagPerdida);
    await p.recarregar();await p.esperar('LuaKids.pedidosConta.obterSituacao().pronto','recarga recuperar histórico');
    assert.equal(await p.avaliar('LuaKids.pedidosConta.obterPendente().parametros.p_solicitacao_id'),pendente.parametros.p_solicitacao_id);
    await p.avaliar(`LuaKids.sacola.adicionarGrade('${conjunto}',1)`);const bagNova=await sacola();
    await preparar('Rua alterada após falha');await enviar();await aguardarErro();
    assert.ok(await p.avaliar('document.querySelector("#toast").textContent.includes("envio anterior")'));
    assert.equal(await quantidade(sessoes[0]),antesA+2);
    await p.navegar('pedidos');await p.clicar('[data-action=pedido-retomar]');await aguardarCriacao();
    assert.equal(await quantidade(sessoes[0]),antesA+2);assert.equal(await sacola(),bagNova);
    assert.ok(await p.avaliar('document.body.textContent.includes("Rua resposta perdida") && document.querySelector("#toast").textContent.includes("mantida")'));
    registrar('resposta perdida após commit conserva referência na recarga; conferir recupera o mesmo pedido e preserva sacola/endereço alterados.');

    outro=await abrirNavegador(9266);const p2=outro.pagina;await iniciar(p2);await entrar(p2,sessoes[0]);
    await p2.navegar('pedido/'+codigo1);await p2.esperar('!!document.querySelector(".order-heading")','outro navegador ler o pedido');
    assert.ok(await p2.avaliar('document.body.textContent.includes("Rua fictícia pedido")'));
    registrar('outro navegador sem armazenamento da loja recupera os pedidos da mesma conta.');
    await p.navegar('pedidos');await p.avaliar('window.falharHistorico=true;LuaKids.pedidosConta.carregar();true');
    await p.esperar('!!LuaKids.pedidosConta.obterSituacao().erro','erro de histórico');
    assert.ok(await p.avaliar('!!document.querySelector("[data-action=pedidos-recarregar]") && !document.body.textContent.includes("LK-ANTIGO-TESTE")'));
    await p.avaliar('window.falharHistorico=false');await p.clicar('[data-action=pedidos-recarregar]');
    await p.esperar('LuaKids.pedidosConta.obterSituacao().pronto && !LuaKids.pedidosConta.obterSituacao().carregando','histórico recuperar');
    await p.avaliar('window.atrasarPedido="GET";LuaKids.pedidosConta.carregar();true');
    await p.esperar('window.respostaPedidoPendente','consulta de A atrasada');
    await entrar(p,sessoes[1]);await p.avaliar('window.liberarPedido();true');await pausa(200);
    assert.ok(await p.avaliar(`LuaKids.pedidosConta.obterLista().every(o=>o.customer.id===${JSON.stringify('auth-local:'+sessoes[1].user.id)})`));
    await p.navegar('pedido/'+codigo1);assert.ok(!await p.avaliar('!!document.querySelector(".order-heading") || document.body.textContent.includes("Rua fictícia pedido")'));
    registrar('erro de histórico não usa exemplos; troca A/B descarta consulta antiga e link de A não revela o pedido para B.');

    await entrar(p,sessoes[0]);await montarSacola();await preparar('Rua envio durante troca');const bagTroca=await sacola();
    await p.avaliar('window.atrasarPedido="POST"');await enviar();
    await p.esperar('window.respostaPedidoPendente','resposta de criação atrasada');
    assert.ok(await p.avaliar('document.querySelector("button[form=checkout-form]").disabled'));
    await entrar(p,sessoes[1]);await p.avaliar('window.liberarPedido();true');await pausa(200);
    assert.equal(await quantidade(sessoes[1]),antesB);assert.equal(await sacola(),bagTroca);
    assert.ok(await p.avaliar('!LuaKids.pedidosConta.obterPendente()'));
    await entrar(p,sessoes[0]);await p.navegar('pedidos');await p.clicar('[data-action=pedido-retomar]');await aguardarCriacao();
    assert.equal(await quantidade(sessoes[0]),antesA+3);assert.equal(await sacola(),'{}');
    registrar('troca de conta durante registro não aplica resposta nem limpa sacola de B; A recupera o registro sem duplicar.');

    await montarSacola();await preparar('<img src=x onerror="window.injecaoPedido=1">');
    await p.avaliar('window.modoPedido="armazenamento"');await enviar();await aguardarCriacao();
    assert.equal(await quantidade(sessoes[0]),antesA+4);
    assert.ok(await p.avaliar('!window.injecaoPedido && document.querySelector(".address").textContent.includes("<img") && document.querySelector("#toast").textContent.includes("Pedido registrado no banco")'));
    assert.notEqual(await sacola(),'{}');assert.ok(await p.avaliar('!!LuaKids.pedidosConta.obterPendente()'));
    await p.avaliar('window.bloquearGravacaoPedido=false;window.modoPedido=""');await p.navegar('pedidos');
    await p.clicar('[data-action=pedido-retomar]');await aguardarCriacao();assert.equal(await quantidade(sessoes[0]),antesA+4);assert.equal(await sacola(),'{}');
    registrar('erro de armazenamento após commit mantém pedido confirmado/sacola e permite recuperar sem duplicar; HTML no endereço é texto.');
    await p.navegar('painel/pedido/'+codigo1);assert.ok(!await p.avaliar('!!document.querySelector("[data-action=status]")'));
    const p1=(await ler(sessoes[0],'pedidos_clientes','codigo=eq.'+codigo1))[0];assert.equal(p1.status,'aguardando');assert.equal(p1.reservado,false);
    await p.navegar('pedido/'+codigo1);
    for(const rota of ['pedidos','pedido/'+codigo1]){
      await p.navegar(rota);await p.enviar('Page.bringToFront');
      for(const largura of [390,1440]){
        await p.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura<500});
        await p.avaliar('Promise.race([Promise.all([...document.images].map(async i=>{i.loading="eager";await i.decode();})).then(()=>document.fonts.ready).then(()=>true),new Promise((_,r)=>setTimeout(()=>r(new Error("Fotos não carregaram")),12000))])');
        assert.ok(await p.avaliar('document.documentElement.scrollWidth<=innerWidth'));
        const imagem=await p.enviar('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
        const nome='.cache/pedidos-banco-'+rota.split('/')[0]+'-'+largura+'.png';fs.writeFileSync(path.join(raiz,nome),Buffer.from(imagem.data,'base64'));capturas.push(nome);
      }
    }
    await p.avaliar('LuaKids.armazenamento.reiniciarDemonstracao();LuaKids.autenticacao.restaurarProjecao();LuaKids.navegacao.renderizarPagina(false)');
    assert.equal(await quantidade(sessoes[0]),antesA+4);
    await p.avaliar('LuaKids.autenticacao.sair()');await p.navegar('pedido/'+codigo1);
    assert.ok(await p.avaliar('!document.querySelector(".order-heading") && !!document.querySelector("a[href*=entrar]")'));
    registrar('painel demo não opera pedido do banco; reinício preserva pedidos e saída oculta dados; 390/1440px sem transbordamento.');
    for(const n of [navegador,outro]){assert.deepEqual(n.erros,[]);assert.ok(!n.respostas.some(r=>r.url.includes('.supabase.co')));assert.ok(!n.respostas.some(r=>/\/auth\/v1\/otp/.test(r.url)));assert.ok(!n.respostas.some(r=>/\.(js|css|jpg|png|woff2)(\?|$)/.test(r.url)&&r.status>=400));}
    return {resultado:'aprovado',verificacoes,capturas,excecoesJavascript:0,chamadasOnline:0,nota:'Sessões de OTP local reutilizadas só em memória; falhas/atrasos simulados não substituem a API/RLS.'};
  }finally{if(navegador)await navegador.fechar();if(outro)await outro.fechar();servidor?.kill();}
};
