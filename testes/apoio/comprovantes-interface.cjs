/** Interface com arquivos reais e perfis isolados; simulações de rede são identificadas. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const{spawn}=require('node:child_process');const{abrirNavegador,pausa}=require('./navegador.cjs');
const raiz=path.resolve(__dirname,'../..'),origem='http://127.0.0.1:5202';
module.exports=async({sessoes,pedido,modelo,foto,aprovado})=>{
  let servidor,navegador,cliente;const verificacoes=[],capturas=[],falhasDeRede=[],requisicoes=new Map;
  const registrar=t=>{verificacoes.push(t);aprovado('Interface: '+t);};
  try{
    servidor=spawn(process.execPath,['servidor.mjs','--login-local'],{cwd:raiz,env:{...process.env,PORT:'5202'},windowsHide:true,stdio:'ignore'});
    let iniciado=false;for(let i=0;i<120;i++){try{iniciado=(await fetch(origem)).ok;}catch{}if(iniciado)break;await pausa(100);}assert.ok(iniciado);
    navegador=await abrirNavegador(9274);cliente=await abrirNavegador(9275);const p=navegador.pagina,q=cliente.pagina;
    p.aoEvento('Network.requestWillBeSent',e=>{if(e.request.url.includes('/functions/v1/comprovantes'))requisicoes.set(e.requestId,{url:e.request.url,metodo:e.request.method});});
    p.aoEvento('Network.loadingFailed',e=>{const r=requisicoes.get(e.requestId);if(r)falhasDeRede.push({...r,erro:e.errorText,bloqueio:e.blockedReason,cors:e.corsErrorStatus});});
    for (const pagina of [p,q]) await pagina.enviar('Page.addScriptToEvaluateOnNewDocument',{source:
      'window.violacoesCsp=[];document.addEventListener("securitypolicyviolation",e=>window.violacoesCsp.push(e.effectiveDirective));'});
    await p.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const original=fetch.bind(window);window.fetch=async(url,opcoes)=>{
      const anexo=String(url?.url||url).includes('/functions/v1/comprovantes'),escrita=anexo&&['POST','DELETE'].includes(opcoes?.method);
      if(escrita&&window.falhaComprovante==='antes')return new Response(JSON.stringify({erro:'Falha de rede simulada. Atualize o pedido.'}),{status:503});
      const atrasar=anexo&&window.falhaComprovante==='atrasar';if(atrasar)window.falhaComprovante='';
      const resposta=await original(url,opcoes);
      if(atrasar){window.comprovantePendente=true;await new Promise(r=>window.liberarComprovante=()=>{window.comprovantePendente=false;r();});}
      if(escrita&&window.falhaComprovante==='depois'){window.falhaComprovante='';return new Response(JSON.stringify({erro:'Resposta perdida. Atualize o pedido.'}),{status:503});}
      return resposta;
    };})()`});
    const iniciar=async pagina=>{await pagina.enviar('Page.navigate',{url:origem+'/#/pedidos'});await pagina.esperar('window.LuaKids?.comprovantesConta && !LuaKids.autenticacao.obterConta().carregando','loja iniciar');};
    await iniciar(p);await iniciar(q);
    const entrar=async(pagina,sessao)=>{
      await pagina.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
      await pagina.esperar('LuaKids.administracao.obterSituacao().pronto && !LuaKids.administracao.obterSituacao().carregando','sessão administrativa conferida');
    };
    const abrir=async(pagina,admin)=>{await pagina.navegar((admin?'painel/pedido/':'pedido/')+pedido.codigo);await pagina.esperar('!!document.querySelector(".order-heading")','pedido visível');};
    for(const sessao of sessoes.slice(0,2)){
      await entrar(p,sessao);await p.navegar('painel/pedido/'+pedido.codigo);assert.ok(await p.avaliar('!document.querySelector("#dispatch-file")'));
    }
    await entrar(p,sessoes[2]);await entrar(q,sessoes[0]);await abrir(p,true);
    assert.ok(await p.avaliar('!!document.querySelector("#dispatch-file") && !document.querySelector("[data-action=comprovante-ver]")'));
    await p.enviar('Page.setInterceptFileChooserDialog',{enabled:true});
    const enviar=async()=>{
      const doc=await p.enviar('DOM.getDocument');const n=await p.enviar('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#dispatch-file'});
      // Exercita a abertura real: o clique registra a preservação do input durante
      // releituras de foco/Realtime, assim como na regressão específica do seletor.
      await p.enviar('Runtime.evaluate',{expression:'document.querySelector("#dispatch-file").click()',userGesture:true});
      await p.enviar('DOM.setFileInputFiles',{nodeId:n.nodeId,files:[foto]});
    };
    const terminou=()=>p.esperar('!LuaKids.comprovantesConta.obterSituacao().ocupado','operação de comprovante terminar',35000);
    await p.avaliar('window.falhaComprovante="antes"');await enviar();await terminou();
    assert.ok(await p.avaliar('!LuaKids.administracao.obterPedido('+JSON.stringify(pedido.codigo)+').attachment && document.querySelector("#toast").textContent.includes("Atualize")'));
    await p.avaliar('window.falhaComprovante=""');await enviar();await terminou();
    await p.esperar('!!document.querySelector("[data-action=comprovante-ver]")','anexo registrado');
    await p.clicar('[data-action=comprovante-ver]');await p.esperar('document.querySelector(".attachment-preview")?.complete && document.querySelector(".attachment-preview").naturalWidth>0','imagem privada renderizada',35000);
    assert.ok(await p.avaliar('document.querySelector(".attachment-preview").src.startsWith("blob:") && !JSON.stringify(localStorage).includes("data:image/")'));
    await p.recarregar();await p.esperar('!!document.querySelector("[data-action=comprovante-ver]")','metadado após recarga');
    await abrir(q,false);await q.avaliar('LuaKids.pedidosConta.recarregar().then(()=>true)');
    await q.esperar('!!document.querySelector("[data-action=comprovante-ver]")','anexo na conta cliente');
    assert.ok(await q.avaliar('!document.querySelector("#dispatch-file") && !document.querySelector("[data-action=comprovante-remover]")'));
    await q.clicar('[data-action=comprovante-ver]');await q.esperar('document.querySelector(".attachment-preview")?.naturalWidth>0','cliente lê imagem',35000);
    registrar('A/B sem controles administrativos; upload real por C e leitura privada por A; recarga recupera metadados sem guardar bytes no localStorage.');
    for(const largura of [390,1440]){
      for(const[pagina,perfil]of[[p,'administrador'],[q,'cliente']]){
        await pagina.enviar('Page.bringToFront');
        await pagina.enviar('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        if(!await pagina.avaliar('!!document.querySelector(".attachment-preview")')){await pagina.clicar('[data-action=comprovante-ver]');await pagina.esperar('document.querySelector(".attachment-preview")?.naturalWidth>0','prévia privada',35000);}
        await pagina.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura===390});
        await pagina.avaliar('document.fonts.ready.then(()=>true)');assert.ok(await pagina.avaliar('document.documentElement.scrollWidth<=innerWidth'));
        const captura=await pagina.enviar('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});const arquivo='.cache/comprovante-'+perfil+'-'+largura+'.png';
        fs.writeFileSync(path.join(raiz,arquivo),Buffer.from(captura.data,'base64'));capturas.push(arquivo);
      }
    }
    const idAntes=await p.avaliar('LuaKids.administracao.obterPedido('+JSON.stringify(pedido.codigo)+').attachment.id');
    await p.avaliar('window.falhaComprovante="depois"');await enviar();await terminou();
    assert.notEqual(await p.avaliar('LuaKids.administracao.obterPedido('+JSON.stringify(pedido.codigo)+').attachment.id'),idAntes);
    assert.ok(await p.avaliar('document.querySelector("#toast").textContent.includes("Resposta perdida")'));
    await p.clicar('[data-action=comprovante-remover]');await p.clicar('[data-action=dialogo-voltar]');assert.ok(await p.avaliar('!!document.querySelector("[data-action=comprovante-ver]")'));
    await p.avaliar('window.falhaComprovante="antes"');await p.clicar('[data-action=comprovante-remover]');await p.clicar('[data-action=dialogo-confirmar]');await terminou();
    assert.ok(await p.avaliar('!!LuaKids.administracao.obterPedido('+JSON.stringify(pedido.codigo)+').attachment && document.querySelector("#toast").textContent.includes("Falha de rede")'));
    await p.avaliar('window.falhaComprovante=""');
    await p.clicar('[data-action=comprovante-remover]');await p.clicar('[data-action=dialogo-confirmar]');await terminou();
    assert.ok(await p.avaliar('!LuaKids.administracao.obterPedido('+JSON.stringify(pedido.codigo)+').attachment'));
    await q.avaliar('window.dispatchEvent(new Event("focus"));true');await q.esperar('!LuaKids.pedidosConta.obterPedido('+JSON.stringify(pedido.codigo)+')?.attachment','remoção recuperada pelo cliente');
    assert.ok(await q.avaliar('!document.querySelector(".attachment-preview") && !document.querySelector("[data-action=comprovante-ver]")'));
    registrar('Rede antes da gravação preserva ausência; resposta perdida recupera substituição oficial. Voltar conserva anexo; remover limpa acesso e imagem do cliente ao retomar foco.');
    // Resposta de C atrasada não revela imagem nem sucesso depois de trocar para B.
    await enviar();await terminou();
    await p.esperar('!!document.querySelector("[data-action=comprovante-ver]")','anexo confirmado antes do teste de resposta atrasada',35000);
    await p.avaliar('window.falhaComprovante="atrasar"');await p.clicar('[data-action=comprovante-ver]');
    await p.esperar('window.comprovantePendente','download atrasado',35000);assert.ok(await p.avaliar('document.querySelector("#dispatch-file").disabled'));
    await entrar(p,sessoes[1]);await p.avaliar('window.liberarComprovante();true');await pausa(220);
    assert.ok(await p.avaliar('!document.querySelector(".attachment-preview") && !document.querySelector("#dispatch-file") && LuaKids.administracao.obterLista().length===0'));
    await p.navegar('pedido/'+pedido.codigo);await p.esperar('LuaKids.pedidosConta.obterSituacao().pronto','histórico B');assert.ok(await p.avaliar('!document.querySelector(".order-heading")'));
    await entrar(p,sessoes[0]);await abrir(p,false);await p.clicar('[data-action=comprovante-ver]');await p.esperar('document.querySelector(".attachment-preview")?.naturalWidth>0','imagem antes de sair',35000);
    const antigo=await p.avaliar('document.querySelector(".attachment-preview").src');await p.avaliar('LuaKids.autenticacao.sair().then(()=>true)');
    assert.ok(await p.avaliar('!document.querySelector(".attachment-preview")'));
    // img-src permite blob:, enquanto connect-src recusa fetch(blob:). Assim a
    // prova abaixo verifica a revogação real, sem confundi-la com bloqueio da CSP.
    assert.equal(await p.avaliar(`new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(false);img.onerror=()=>resolve(true);img.src=${JSON.stringify(antigo)}})`),true);
    registrar('Resposta atrasada C→B é descartada; B não abre o pedido de A. Saída remove imagem e revoga a URL em memória.');
    assert.equal(navegador.erros.length,0);assert.equal(cliente.erros.length,0);
    assert.deepEqual(await p.avaliar('window.violacoesCsp'),[]);
    assert.deepEqual(await q.avaliar('window.violacoesCsp'),[]);
    const respostas=[...navegador.respostas,...cliente.respostas];assert.ok(!respostas.some(r=>r.url.includes('emzmtlpibcripzhzgrgx')));
    assert.ok(!respostas.some(r=>r.url.startsWith(origem+'/')&&r.status===404));
    return{verificacoes,capturas,larguras:[390,1440],semExcecoes:true,semChamadasOnline:true};
  }catch(erro){
    if(navegador)try{
      const estado=await navegador.pagina.avaliar('({aviso:document.querySelector("#toast")?.textContent,ocupado:LuaKids.comprovantesConta.obterSituacao().ocupado,seletor:LuaKids.comprovantesConta.preservarSeletor(),campo:!!document.querySelector("#dispatch-file"),visualizacao:!!document.querySelector("[data-action=comprovante-ver]")})');
      fs.writeFileSync(path.join(raiz,'.cache/comprovantes-interface-falha.json'),JSON.stringify({estado,erros:navegador.erros,falhasDeRede,respostas:navegador.respostas.filter(r=>r.url.includes('/functions/v1/comprovantes'))},null,2));
    }catch{}
    throw erro;
  }finally{await navegador?.fechar();await cliente?.fechar();servidor?.kill();}
};
