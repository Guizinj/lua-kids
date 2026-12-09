/** Loja real no Chromium: janela principal e iframes, inclusive sem scripts/cabeçalhos HTTP. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {abrirNavegador,pausa}=require('./apoio/navegador.cjs');
const {obterCabecalhos}=require('../ferramentas/apoio/cabecalhos-seguranca.cjs');
const raiz=path.resolve(__dirname,'..'),loja='http://127.0.0.1:5275',pai='http://localhost:5276';
let navegador; const servidores=[],cenarios=[];
const ok=t=>{cenarios.push(t);console.log('OK: '+t);};
async function iniciar(porta,handler){const s=http.createServer(handler);servidores.push(s);await new Promise((r,j)=>{s.once('error',j);s.listen(porta,'127.0.0.1',r)});}
async function avaliarFrame(p,expressao){
  const arvore=await p.enviar('Page.getFrameTree'),filho=arvore.frameTree.childFrames?.[0];
  if(filho){try{
    const mundo=await p.enviar('Page.createIsolatedWorld',{frameId:filho.frame.id,worldName:'conferencia-seguranca'});
    const r=await p.enviar('Runtime.evaluate',{expression:expressao,contextId:mundo.executionContextId,returnByValue:true});
    if(!r.exceptionDetails)return r.result.value;
  }catch{ /* Frame separado em outro processo. */ }}
  const alvos=await p.enviar('Target.getTargets');
  const alvo=alvos.targetInfos.find(t=>t.type==='iframe'&&t.url.startsWith(loja));
  if(!alvo)return null;
  const {sessionId}=await p.enviar('Target.attachToTarget',{targetId:alvo.targetId,flatten:false});
  try{return await new Promise((resolve,reject)=>{
    const temporizador=setTimeout(()=>{remover();reject(new Error('Frame não respondeu.'))},10000);
    const remover=p.aoEvento('Target.receivedMessageFromTarget',e=>{
      if(e.sessionId!==sessionId)return;const m=JSON.parse(e.message);if(m.id!==1)return;
      clearTimeout(temporizador);remover();m.error?reject(new Error('Frame não disponível.')):resolve(m.result.result?.value);
    });
    p.enviar('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:expressao,returnByValue:true}})}).catch(reject);
  });}finally{await p.enviar('Target.detachFromTarget',{sessionId});}
}
(async()=>{
  await iniciar(5275,async(req,res)=>{try{
    const url=new URL(req.url,loja),nome=url.pathname==='/'?'/index.html':url.pathname;
    const arquivo=path.resolve(raiz,'.'+nome);
    if(!arquivo.startsWith(raiz+path.sep)||!/^\/(?:index\.html|js\/|estilos\/|recursos\/)/.test(nome))throw new Error();
    const tipo={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(arquivo)];
    if(!tipo)throw new Error();
    res.setHeader('Content-Type',tipo);res.setHeader('Cache-Control','no-store');
    // Simula hospedagem sem os cabeçalhos de enquadramento para provar a proteção adicional.
    res.end(nome==='/js/configuracao-autenticacao.js'?'window.LuaKids.configuracaoAutenticacao={habilitada:false,catalogoDemonstrativo:true};':fs.readFileSync(arquivo));
  }catch{res.writeHead(404);res.end()}});
  await iniciar(5276,(req,res)=>{
    const modo=new URL(req.url,pai).searchParams.get('modo');
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><title>Teste isolado</title><iframe '+(modo==='sem-scripts'?'sandbox="" ':'')+'src="'+loja+'/index.html"></iframe>');
  });
  navegador=await abrirNavegador(9361);const p=navegador.pagina;
  await p.enviar('Page.navigate',{url:loja});
  await p.esperar('!!document.querySelector(".perks")','loja aberta normalmente');
  assert.equal(await p.avaliar('document.documentElement.hidden'),false);
  ok('Loja abre normalmente na própria janela, com conteúdo visível.');
  for(const modo of ['normal','sem-scripts','guarda-bloqueada']){
    if(modo==='guarda-bloqueada'){
      await p.enviar('Fetch.enable',{patterns:[{urlPattern:'*proteger-enquadramento.js*'}]});
      p.aoEvento('Fetch.requestPaused',e=>p.enviar('Fetch.failRequest',{requestId:e.requestId,errorReason:'BlockedByClient'}));
    }
    await p.enviar('Page.navigate',{url:pai+'/?modo='+modo});
    let resultado;
    for(let i=0;i<40;i++){
      resultado=await avaliarFrame(p,'JSON.stringify({url:document.URL,oculto:document.documentElement.hidden,display:getComputedStyle(document.documentElement).display,conteudo:!!document.querySelector("#conteudo")?.textContent.trim()})');
      if(resultado){resultado=JSON.parse(resultado);if(resultado.url.startsWith(loja)&&resultado.oculto)break;}
      await pausa(150);
    }
    assert.ok(resultado?.url.startsWith(loja),'Conferir o documento real, sem depender apenas da URL do alvo.');
    assert.equal(resultado.oculto,true);assert.equal(resultado.display,'none');
    if(modo!=='sem-scripts')assert.equal(resultado.conteudo,false);
    ok('Iframe '+modo+': documento real permanece oculto e sem controles disponíveis, mesmo sem cabeçalho na hospedagem.');
    if(modo==='guarda-bloqueada')await p.enviar('Fetch.disable');
  }
  const cabecalhos=obterCabecalhos();
  assert.ok(cabecalhos.some(h=>h.key==='Content-Security-Policy'&&h.value.includes("frame-ancestors 'none'")));
  assert.ok(cabecalhos.some(h=>h.key==='X-Frame-Options'&&h.value==='DENY'));
  ok('Pacote Vercel mantém os dois bloqueios HTTP de enquadramento.');
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261209_enquadramento.json'),JSON.stringify({data:new Date().toISOString(),resultado:'aprovado',cenarios,
    escritasOnline:0,loginRealizado:false,limites:['Proteção no cliente complementa os cabeçalhos; a resposta HTTPS da Vercel deve ser conferida após a publicação.']},null,2)+'\n');
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{if(navegador)await navegador.fechar();servidores.forEach(s=>s.close())});
