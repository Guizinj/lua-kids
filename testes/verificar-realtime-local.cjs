/** Realtime real no Docker: RLS por evento, REST e navegadores com perfis separados. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto'),{createClient}=require('@supabase/supabase-js');
const {raiz,obterAmbienteLocal,executarSqlLocal,literalSql:sql}=require('../ferramentas/apoio/supabase-local.cjs');
const {abrirNavegador,pausa}=require('./apoio/navegador.cjs');
const rodada=randomUUID(),modelo='teste-realtime-'+rodada,marcador='Teste realtime '+rodada;
const sessoes=[],clientes=[],navegadores=[],chamadas=[],cenarios=[],eventos=[],estados=[],recusas=[];
const tabelas=['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes',
 'public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','public.comprovantes_pedidos',
 'privado.administradores','privado.reservas_pedidos','privado.cancelamentos_pedidos','privado.andamentos_pedidos','privado.operacoes_comprovantes'];
const consulta=q=>JSON.parse(executarSqlLocal(q,{somenteLeitura:true})).rows;
const alterar=q=>executarSqlLocal(`do $teste$ begin ${q} end $teste$;`);
const capturar=()=>Object.fromEntries(Object.entries(consulta('select jsonb_build_object('+tabelas.map(t=>sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${t} r)`).join(',')+') dados')[0].dados)
 .map(([t,rows])=>[t,rows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
let ambiente,operador,antes,auditoria,limpeza=false,antesAvisos,interfaceResultado;
const ok=t=>{cenarios.push(t);console.log('OK: '+t);};
const aguardar=async(fn,descricao,limite=20000)=>{const fim=Date.now()+limite;do{if(await fn())return;await pausa(100);}while(Date.now()<fim);throw Error('Não ocorreu: '+descricao);};
async function pedir(rota,{sessao,metodo='GET',corpo,tipo='application/json',token}={}){
 const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,'Content-Type':tipo,
 ...(sessao||token?{Authorization:'Bearer '+(token||sessao.access_token)}:{})},body:corpo===undefined?undefined:tipo==='application/json'?JSON.stringify(corpo):corpo,signal:AbortSignal.timeout(30000)});
 const bytes=Buffer.from(await r.arrayBuffer());let dados;try{dados=JSON.parse(bytes.toString());}catch{}
 chamadas.push({rota:rota.split('?')[0],metodo,perfil:token?'adulterado':sessao?'ABC'[sessoes.indexOf(sessao)]:'visitante',status:r.status});return{status:r.status,dados,bytes};
}
async function registrar(sessao){const r=await pedir('/rest/v1/rpc/registrar_pedido',{sessao,metodo:'POST',corpo:{p_cliente_id:sessao.user.id,p_solicitacao_id:randomUUID(),
 p_itens:[{produto_id:modelo,quantidade_grades:2,preco_grade_centavos:12500,tamanhos:['2','4','6','8','10'],tipo_unidade:'peca',pecas_por_unidade:1}],
 p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Teste',logradouro:'Rua fictícia',numero:'S/N',observacoes:marcador}}});assert.equal(r.status,200,JSON.stringify(r.dados));return r.dados[0];}
async function mudar(pedido,operacao,status){const c=sessoes[2];const r=await pedir('/rest/v1/rpc/'+operacao,{sessao:c,metodo:'POST',corpo:{p_administrador_id:c.user.id,p_pedido_id:pedido.pedido_id,...(status?{p_status:status}:{}),...(operacao==='cancelar_pedido'?{p_motivo:'Cancelamento de teste local'}:{})}});assert.equal(r.status,200,JSON.stringify(r.dados));}
async function assinar(sessao,rotulo,filtro){
 const cli=createClient(ambiente.url,ambiente.chave,{accessToken:async()=>sessao?.access_token||ambiente.chave,auth:{persistSession:false,autoRefreshToken:false}});clientes.push(cli);
 await cli.realtime.setAuth(sessao?.access_token||ambiente.chave);
 const canal=cli.channel('teste-'+rotulo+'-'+rodada,{config:{postgres_changes_options:{wait:true,timeout:15000}}})
 .on('postgres_changes',{event:'*',schema:'public',table:'atualizacoes_contas',...(filtro?{filter:filtro}:{})},p=>{
  // Realtime também entrega envelopes de erro ao assinante sem SELECT; isso não é dado.
  if(p.errors?.length){assert.deepEqual(p.new,{});assert.deepEqual(p.old,{});recusas.push({perfil:rotulo,erros:p.errors});return;}
  eventos.push({perfil:rotulo,tipo:p.eventType,novo:p.new,antigo:p.old});
 });
 let estado='',motivo='';canal.subscribe((s,e)=>{estado=s;motivo=e?.message||'';estados.push({perfil:rotulo,estado:s});});
 await aguardar(()=>['SUBSCRIBED','CHANNEL_ERROR','TIMED_OUT'].includes(estado),'assinatura '+rotulo,25000);
 return{cli,canal,estado,motivo};
}
async function abrir(sessao,porta,rota){
 const n=await abrirNavegador(porta);navegadores.push(n);const p=n.pagina;
 await p.enviar('Page.navigate',{url:'http://127.0.0.1:5173/#/'+rota});
 await p.esperar('window.LuaKids?.atualizacoesConta && !LuaKids.autenticacao.obterConta().carregando','loja iniciar');
 await p.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
 await p.esperar('LuaKids.atualizacoesConta.obterSituacao().conectado && !LuaKids.atualizacoesConta.obterSituacao().conferindo && LuaKids.pedidosConta.obterSituacao().pronto','Realtime da interface',30000);
 return p;
}
async function comprovante(pedido,{base,remover=false}={}){
 const id=randomUUID(),r=await pedir('/functions/v1/comprovantes?'+new URLSearchParams({pedido:pedido.pedido_id,id,...(base?{base}:{})}),
 {sessao:sessoes[2],metodo:remover?'DELETE':'POST',...(!remover?{corpo:fs.readFileSync(path.join(raiz,'recursos/imagens/logo-original.jpg')),tipo:'image/jpeg'}:{})});
 assert.equal(r.status,200,JSON.stringify(r.dados));return id;
}
(async()=>{
 ambiente=obterAmbienteLocal({privilegiado:true});operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});
 antes=capturar();antesAvisos=consulta('select * from public.atualizacoes_contas order by usuario_id');
 auditoria=consulta(fs.readFileSync(path.join(raiz,'supabase/verificacoes/atualizacoes_contas.sql'),'utf8'))[0];
 assert.ok(Object.values(auditoria).every(v=>v===true),JSON.stringify(auditoria));ok('Auditoria: 12 verificações de publicação mínima, RLS forçado, sessão, concessões e gatilhos aprovadas.');
 for(const[i,phone]of['+12025550101','+12025550102','+12025550103'].entries()){
  // Esta bateria trata de sessões/Realtime. Números fixos locais permitem verificar
  // diretamente, sem pedir outro envio. A cota de verificações Auth continua aplicada.
  const r=await pedir('/auth/v1/verify',{metodo:'POST',corpo:{phone,token:['246810','135790','112233'][i],type:'sms'}});assert.equal(r.status,200);sessoes.push(r.dados);
 }
 const[a,b,c]=sessoes;
 assert.ok(antes['privado.administradores'].some(r=>r.usuario_id===c.user.id&&r.ativo),'C preparado previamente por operador.');
 alterar(sessoes.slice(0,2).map(s=>`insert into public.perfis_clientes(id,nome) values(${sql(s.user.id)}::uuid,${sql(marcador)}) on conflict(id) do nothing;`).join('')+
  `insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado) values(${sql(modelo)},'Modelo fictício Realtime','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,100,true);`);
 for(const[s,rotulo,filtro]of[[a,'A'],[b,'B'],[c,'C'],[b,'B-filtro-A','usuario_id=eq.'+a.user.id]]){
  const sub=await assinar(s,rotulo,filtro);assert.equal(sub.estado,'SUBSCRIBED',rotulo+': '+sub.motivo);
 }
 const visitante=await assinar(undefined,'visitante');
 const p=await registrar(a);await aguardar(()=>eventos.some(e=>e.perfil==='A')&&eventos.some(e=>e.perfil==='C'),'avisos A/C');await pausa(1200);
 assert.equal(eventos.filter(e=>['B','B-filtro-A','visitante'].includes(e.perfil)).length,0,'Avisos indevidos: '+JSON.stringify(eventos.map(e=>({perfil:e.perfil,tipo:e.tipo}))));
 const aAntes=eventos.filter(e=>e.perfil==='A').length,pb=await registrar(b);await aguardar(()=>eventos.some(e=>e.perfil==='B'),'aviso B');await pausa(1200);
 assert.equal(eventos.filter(e=>e.perfil==='A').length,aAntes,'A não recebe B.');assert.equal(eventos.filter(e=>e.perfil==='B-filtro-A').length,0,'B não recebe A via filtro.');
 for(const e of eventos){assert.deepEqual(Object.keys(e.novo).sort(),['atualizado_em','sequencia','usuario_id']);assert.equal(e.novo.usuario_id,sessoes['ABC'.indexOf(e.perfil)]?.user.id);}
 ok('WebSocket real: A/B/C recebem apenas o sinal da própria conta; filtro amplo e filtro de B para A não vazam eventos; visitante sem eventos. Sem dados de pedidos nos eventos.');
 assert.ok([401,403].includes((await pedir('/rest/v1/atualizacoes_contas')).status));
 for(const s of sessoes){
  const todos=await pedir('/rest/v1/atualizacoes_contas',{sessao:s});assert.equal(todos.status,200);assert.ok(todos.dados.length===1&&todos.dados[0].usuario_id===s.user.id);
  const outro=await pedir('/rest/v1/atualizacoes_contas?usuario_id=eq.'+(s===a?b:a).user.id,{sessao:s});assert.deepEqual(outro.dados,[]);
  for(const metodo of['POST','PATCH','DELETE'])assert.equal((await pedir('/rest/v1/atualizacoes_contas?usuario_id=eq.'+s.user.id,{sessao:s,metodo,corpo:{usuario_id:s.user.id,sequencia:999}})).status,403);
  assert.ok([404,406].includes((await pedir('/rest/v1/rpc/sinalizar_contas_pedido',{sessao:s,metodo:'POST',corpo:{p_usuario_id:s.user.id}})).status));
 }
 const jwt=a.access_token.split('.');jwt[1]=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(jwt[1],'base64url')),role:'service_role'})).toString('base64url');
 assert.equal((await pedir('/rest/v1/atualizacoes_contas',{token:jwt.join('.')})).status,401);
 ok('REST direto: leitura própria e recusa de leitura alheia/escrita inclusive por C; função privada indisponível e JWT adulterado recusado.');

 const renovado=await pedir('/auth/v1/token?grant_type=refresh_token',{metodo:'POST',corpo:{refresh_token:a.refresh_token}});
 assert.equal(renovado.status,200);Object.assign(a,renovado.dados);
 await clientes[0].realtime.setAuth(a.access_token);
 const antesRenovar=eventos.filter(e=>e.perfil==='A').length;await registrar(a);
 await aguardar(()=>eventos.filter(e=>e.perfil==='A').length>antesRenovar,'aviso após renovar JWT');
 ok('Token renovado pela API Auth e atualizado no WebSocket continua recebendo os avisos próprios. Expiração natural prolongada não simulada.');

 const pa=await abrir(a,9281,'pedido/'+p.codigo),pc=await abrir(c,9282,'painel');
 await pc.esperar('!!document.querySelector("#admin-search")','painel C');
 await pc.avaliar(`document.querySelector('#admin-search').value=${JSON.stringify(p.codigo)};document.querySelector('#admin-status').value='aguardando';LuaKids.painel.atualizarTabelaPedidos();document.querySelector('#admin-search').focus();true`);
 const novo=await registrar(a);await pc.esperar(`!!LuaKids.administracao.obterPedido(${JSON.stringify(novo.codigo)})`,'novo pedido sem recarga');
 assert.deepEqual(await pc.avaliar('[document.querySelector("#admin-search").value,document.querySelector("#admin-status").value,document.activeElement.id]'),[p.codigo,'aguardando','admin-search']);
 await pc.avaliar('document.querySelector("#admin-status").focus();true');
 await mudar(p,'confirmar_pedido');await pa.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.status==='confirmado' && document.querySelector('.status')?.textContent.includes('Confirmado')`,'confirmação na tela');
 await pc.esperar(`LuaKids.administracao.obterPedido(${JSON.stringify(p.codigo)})?.status==='confirmado'`,'confirmação no painel');
 await pc.esperar('!LuaKids.atualizacoesConta.obterSituacao().conferindo','painel concluir leitura');
 assert.equal(await pc.avaliar('document.activeElement.id'),'admin-status');
 ok('Dois navegadores separados: pedido novo aparece no painel e confirmação aparece no cliente, sem recarga/foco; busca, status e foco preservados.');
 const id1=await comprovante(p);await pa.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.attachment?.id===${JSON.stringify(id1)} && !!document.querySelector('[data-action=comprovante-ver]')`,'anexo novo');
 await pa.clicar('[data-action=comprovante-ver]');await pa.esperar('document.querySelector(".attachment-preview")?.naturalWidth>0','imagem aberta');
 const urlAntiga=await pa.avaliar('document.querySelector(".attachment-preview").src');
 const id2=await comprovante(p,{base:id1});await pa.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.attachment?.id===${JSON.stringify(id2)} && !document.querySelector('.attachment-preview')`,'anexo substituído');
 assert.ok(await pa.avaliar(`fetch(${JSON.stringify(urlAntiga)}).then(()=>false,()=>true)`));
 await comprovante(p,{base:id2,remover:true});await pa.esperar(`!LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.attachment && !document.querySelector('[data-action=comprovante-ver]')`,'anexo removido');
 ok('Anexar, substituir e remover comprovante atualizam o cliente automaticamente; a URL em memória da versão antiga foi revogada.');

 await pa.enviar('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await pa.esperar('!navigator.onLine && !!document.querySelector("[data-aviso-atualizacoes]")','aviso offline');
 for(const largura of[390,1440]){
  await pa.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura===390});
  assert.ok(await pa.avaliar('document.documentElement.scrollWidth<=innerWidth'));
  const png=await pa.enviar('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(raiz,'.cache/realtime-offline-'+largura+'.png'),Buffer.from(png.data,'base64'));
 }
 await require('./apoio/pagamento-local.cjs')(c,p.pedido_id);await mudar(p,'avancar_pedido','preparando');
 await pausa(1000);assert.equal(await pa.avaliar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.status`),'confirmado');
 await pa.enviar('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await pa.esperar(`LuaKids.atualizacoesConta.obterSituacao().conectado && LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.status==='preparando' && !document.querySelector('[data-aviso-atualizacoes]')`,'recuperação após offline',40000);
 ok('Rede realmente desligada pelo DevTools: aviso visível e mudança perdida recuperada ao reconectar, sem recarregar.');

 await pa.avaliar(`window.fetchAntesDaFalha=window.fetch;window.falharLeitura=true;window.fetch=(...args)=>{if(window.falharLeitura&&String(args[0]?.url||args[0]).includes('/rest/v1/pedidos_clientes'))return Promise.resolve(new Response('{}',{status:503,headers:{'Content-Type':'application/json'}}));return window.fetchAntesDaFalha(...args);};LuaKids.atualizacoesConta.retomar();true`);
 await pa.esperar('!!LuaKids.pedidosConta.obterSituacao().erro && !!document.querySelector("[data-aviso-atualizacoes]")','falha REST avisada');
 await pa.avaliar('window.falharLeitura=false;true');
 await pa.esperar('LuaKids.pedidosConta.obterSituacao().pronto && !LuaKids.atualizacoesConta.obterSituacao().problema && !document.querySelector("[data-aviso-atualizacoes]")','recuperação REST automática',20000);
 await pa.avaliar('window.fetch=window.fetchAntesDaFalha;true');
 ok('503 simulado na leitura mostra aviso e se recupera pela tentativa automática, sem ação do usuário.');

 await pa.avaliar(`window.leituraPresa=false;window.liberarLeitura=null;window.fetchReal=window.fetch;window.fetch=async(...args)=>{const r=await window.fetchReal(...args);if(!window.leituraPresa&&String(args[0]?.url||args[0]).includes('/rest/v1/pedidos_clientes')){window.leituraPresa=true;await new Promise(resolve=>window.liberarLeitura=resolve);}return r;};LuaKids.atualizacoesConta.retomar();true`);
 await pa.esperar('typeof window.liberarLeitura==="function"','leitura anterior presa');
 await mudar(p,'avancar_pedido','enviado');await pausa(1200);
 await pa.avaliar('window.liberarLeitura();true');
 await pa.esperar(`!LuaKids.atualizacoesConta.obterSituacao().conferindo && LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})?.status==='enviado'`,'aviso durante consulta');
 await pa.avaliar('window.fetch=window.fetchReal;true');
 ok('Mudança recebida durante leitura atrasada provoca nova consulta e termina com o estado mais recente.');

 // Preserva o seletor nativo mesmo com um aviso recebido de outro aparelho.
 await pc.navegar('painel/pedido/'+p.codigo);await pc.esperar('!!document.querySelector("#dispatch-file")','seletor C');
 await pc.enviar('Page.setInterceptFileChooserDialog',{enabled:true});
 await pc.enviar('Runtime.evaluate',{expression:'window.campoAberto=document.querySelector("#dispatch-file");window.campoAberto.click()',userGesture:true});
 await mudar(p,'avancar_pedido','entregue');await pc.esperar(`LuaKids.administracao.obterPedido(${JSON.stringify(p.codigo)})?.status==='entregue'`,'evento enquanto seletor aberto');
 assert.ok(await pc.avaliar('window.campoAberto.isConnected && window.campoAberto===document.querySelector("#dispatch-file")'));
 await pc.avaliar('window.campoAberto.dispatchEvent(new Event("cancel",{bubbles:true}));true');
 await pc.esperar('!LuaKids.comprovantesConta.preservarSeletor()','seletor cancelado');
 const estoque=consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0].estoque_grades;
 await mudar(novo,'confirmar_pedido');await mudar(novo,'cancelar_pedido');
 await pa.esperar(`LuaKids.pedidosConta.obterPedido(${JSON.stringify(novo.codigo)})?.status==='cancelado'`,'cancelamento automático');
 assert.equal(consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0].estoque_grades,estoque);
 ok('Envio/entrega e cancelamento chegam automaticamente; reserva devolvida uma vez. Aviso não remove input de arquivo aberto e cancelar libera a tela.');

 await pc.navegar('painel');await pc.esperar('!!document.querySelector("#admin-search")','painel antes da revogação');
 alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
 await pc.esperar('!LuaKids.administracao.obterSituacao().acesso && !document.querySelector("#admin-search")','revogação automática C');
 const totalC=eventos.filter(e=>e.perfil==='C').length;
 await registrar(a);await pausa(2200);assert.equal(eventos.filter(e=>e.perfil==='C').length,totalC);
 assert.deepEqual((await pedir('/rest/v1/pedidos_clientes?id=eq.'+p.pedido_id,{sessao:c})).dados,[]);
 alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
 await pc.esperar('LuaKids.administracao.obterSituacao().acesso && !!document.querySelector("#admin-search")','permissão restaurada');
 ok('Revogar/restaurar C avisa sua sessão aberta; painel perde/recupera acesso e C revogado não recebe sinais posteriores de pedidos alheios.');

 // Resposta atrasada da conta A não pode reaparecer ao entrar com B.
 await pa.avaliar(`window.trocando=false;window.fetch=async(...args)=>{const r=await window.fetchReal(...args);if(!window.trocando&&String(args[0]?.url||args[0]).includes('/rest/v1/pedidos_clientes')){window.trocando=true;await new Promise(resolve=>window.soltarConta=resolve);}return r;};LuaKids.atualizacoesConta.retomar();true`);
 await pa.esperar('typeof window.soltarConta==="function"','resposta A presa');
 const sacola=await pa.avaliar(`LuaKids.sacola.adicionarGrade('vestido-3-babados-laco',1);JSON.stringify(LuaKids.armazenamento.obterEstado().cart)`);
 await pa.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(b))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
 await pa.avaliar('window.soltarConta();window.fetch=window.fetchReal;true');
 await pa.esperar(`LuaKids.atualizacoesConta.obterSituacao().contaId===${JSON.stringify(b.user.id)} && LuaKids.atualizacoesConta.obterSituacao().conectado && !LuaKids.atualizacoesConta.obterSituacao().conferindo`,'B conectado');
 assert.ok(await pa.avaliar(`LuaKids.pedidosConta.obterLista().every(p=>p.customer.id===${JSON.stringify('auth-local:'+b.user.id)}) && !LuaKids.pedidosConta.obterPedido(${JSON.stringify(p.codigo)})`));
 assert.equal(await pa.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)'),sacola);
 await pa.avaliar('LuaKids.autenticacao.sair().then(()=>true)');
 assert.ok(await pa.avaliar('!LuaKids.atualizacoesConta.obterSituacao().contaId && !LuaKids.atualizacoesConta.obterSituacao().conectado && !LuaKids.pedidosConta.obterLista().length'));
 assert.equal(await pa.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)'),sacola);
 ok('Troca A→B descarta resposta atrasada e canal anterior; saída encerra acompanhamento e limpa pedidos. Sacola preservada.');

 const totalB=eventos.filter(e=>e.perfil==='B').length;
 assert.ok([200,204,403].includes((await pedir('/auth/v1/logout?scope=local',{sessao:b,metodo:'POST',corpo:{}})).status));
 assert.deepEqual((await pedir('/rest/v1/atualizacoes_contas',{sessao:b})).dados,[]);
 // C cancela um pedido fictício para gerar um aviso à sessão B já encerrada.
 await mudar(pb,'cancelar_pedido');
 await pausa(2200);assert.equal(eventos.filter(e=>e.perfil==='B').length,totalB);
 ok('Mesmo JWT e WebSocket após logout: sessão encerrada não lê nem recebe avisos novos.');
 for(const largura of[390,1440]){
  await pc.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura===390});
  assert.ok(await pc.avaliar('document.documentElement.scrollWidth<=innerWidth'));
  const png=await pc.enviar('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(raiz,'.cache/realtime-painel-'+largura+'.png'),Buffer.from(png.data,'base64'));
 }
 assert.ok(navegadores.every(n=>n.erros.length===0));
 interfaceResultado={navegadoresIsolados:2,semExcecoes:true,larguras:[390,1440],offlineReal:true,consultaAtrasada:true};
 ok('Interface sem exceções ou transbordamento em 390/1440px; capturas registradas.');
})().catch(e=>{console.error('Falha no Realtime:',e.message,String(e.stack).split('\n').find(l=>l.includes('verificar-realtime-local.cjs'))||'');process.exitCode=1;}).finally(async()=>{
 for(const n of navegadores)await n.fechar();for(const cli of clientes)await cli.removeAllChannels();
 try{if(antes){
  const caminhos=consulta(`select pedido_id::text||'/'||id::text||'.jpg' caminho from privado.operacoes_comprovantes where pedido_id in(select id from public.pedidos_clientes where observacoes like ${sql(marcador+'%')}) and tipo='anexar'`).map(r=>r.caminho);
  if(caminhos.length)assert.ifError((await operador.storage.from('comprovantes-despacho').remove(caminhos)).error);
  alterar(`delete from public.pedidos_clientes where observacoes like ${sql(marcador+'%')};delete from public.produtos where id=${sql(modelo)};
   delete from public.perfis_clientes where nome=${sql(marcador)};
   ${antes['privado.administradores'].filter(r=>r.usuario_id===sessoes[2]?.user.id).map(r=>`update privado.administradores set ativo=${r.ativo} where usuario_id=${sql(r.usuario_id)}::uuid;`).join('')}`);
  assert.deepEqual(capturar(),antes,'Preservar registros anteriores.');
  for(const r of antesAvisos)assert.ok(consulta(`select sequencia from public.atualizacoes_contas where usuario_id=${sql(r.usuario_id)}::uuid`)[0]?.sequencia>=r.sequencia,'Sinal nunca retrocede.');
  limpeza=true;ok('Fixtures/arquivos removidos; registros comerciais anteriores preservados. Sequências de aviso seguem monotônicas.');
 }}catch(e){console.error('Falha na limpeza:',e.message);process.exitCode=1;}
 for(const s of sessoes)try{await pedir('/auth/v1/logout?scope=local',{sessao:s,metodo:'POST',corpo:{}});}catch{process.exitCode=1;}
 if(!process.exitCode){const arquivos=['supabase/config.toml','supabase/migrations/20261121000200_criar_atualizacoes_contas.sql','supabase/verificacoes/atualizacoes_contas.sql',
  'js/servicos/autenticacao.js','js/servicos/atualizacoes-conta.js','js/servicos/comprovantes-conta.js','js/eventos.js','js/aplicacao.js','index.html','testes/verificar-realtime-local.cjs'];
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261121_realtime_local.json'),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker Lua Kids + REST/WebSocket + Chrome isolado',comando:'npm.cmd run testar:realtime-local',codigoSaida:0,resultado:'aprovado',
   auditoria,cenarios,chamadas,assinaturas:estados,recusasSemDados:recusas,eventos:eventos.map(e=>({perfil:e.perfil,tipo:e.tipo,campos:Object.keys(e.novo).sort()})),interface:interfaceResultado,dadosAnterioresPreservados:limpeza,
   avisoSobreLimpeza:'Sequências/data dos avisos das contas fictícias podem avançar e suas linhas mínimas permanecem; não restaurar versões para trás. Dados comerciais comparados integralmente.',
   sha256:Object.fromEntries(arquivos.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(raiz,f))).digest('hex')])),
   limites:['Somente Docker; nenhuma consulta/aplicação online ou SMS real.','Dois navegadores no mesmo computador; aparelhos/redes externos e carga/custos não validados.','Negativas WebSocket observadas após evento positivo e janela de 1,2/2,2 segundos; não representam teste de carga.','CAPTCHA, produção e expiração natural/renovação prolongada de JWT permanecem pendentes.']},null,2)+'\n');
 }
});
