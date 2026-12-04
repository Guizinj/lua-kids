const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Regressão do seletor: abrir arquivos, retomar foco, escolher/cancelar e trocar de conta. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const{randomUUID,createHash}=require('node:crypto');const{createClient}=require('@supabase/supabase-js');
const{obterAmbienteLocal,executarSqlLocal,literalSql:sql,raiz}=require('../ferramentas/apoio/supabase-local.cjs');
const{abrirNavegador,pausa}=require('./apoio/navegador.cjs');
const diagnostico=process.argv.includes('--diagnosticar'),rodada=randomUUID(),modelo='teste-seletor-'+rodada,marcador='Teste seletor '+rodada;
const foto=path.join(raiz,'recursos/imagens/logo-original.jpg'),cenarios=[];
const tabelas=['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes',
 'public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','public.comprovantes_pedidos',
 'privado.administradores','privado.reservas_pedidos','privado.cancelamentos_pedidos','privado.andamentos_pedidos','privado.operacoes_comprovantes'];
const consulta=q=>JSON.parse(executarSqlLocal(q,{somenteLeitura:true})).rows;
const alterar=q=>executarSqlLocal(`do $teste$ begin ${q} end $teste$;`);
const capturar=()=>Object.fromEntries(Object.entries(consulta('select jsonb_build_object('+tabelas.map(t=>sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${t} r)`).join(',')+') dados')[0].dados)
 .map(([t,rows])=>[t,rows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
let ambiente,operador,sessao,antes,navegador,pedido,reproducao,resultado,limpeza=false;
const ok=t=>{cenarios.push(t);console.log('OK: '+t);};
async function pedir(rota,{metodo='GET',corpo,autenticado=true}={}){
 const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,'Content-Type':'application/json',
 ...(autenticado&&sessao?{Authorization:'Bearer '+sessao.access_token}:{})},body:corpo===undefined?undefined:JSON.stringify(comCaptchaLocal(rota, corpo)),signal:AbortSignal.timeout(30000)});
 const dados=await r.json().catch(()=>null);return{status:r.status,dados};
}
(async()=>{
 ambiente=obterAmbienteLocal({privilegiado:true});operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});antes=capturar();
 assert.equal((await pedir('/auth/v1/otp',{metodo:'POST',autenticado:false,corpo:{phone:'+12025550103',channel:'sms'}})).status,200,'Respeitar intervalo/cota local de OTP.');
 const login=await pedir('/auth/v1/verify',{metodo:'POST',autenticado:false,corpo:{phone:'+12025550103',token:'112233',type:'sms'}});assert.equal(login.status,200);sessao=login.dados;
 alterar(`insert into public.perfis_clientes(id,nome) values(${sql(sessao.user.id)}::uuid,${sql(marcador)}) on conflict(id) do update set nome=excluded.nome where public.perfis_clientes.nome is null or btrim(public.perfis_clientes.nome)='';
  insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
  values(${sql(modelo)},'Modelo fictício do seletor','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,10,true);`);
 const registro=await pedir('/rest/v1/rpc/registrar_pedido',{metodo:'POST',corpo:{p_cliente_id:sessao.user.id,p_solicitacao_id:randomUUID(),
  p_itens:[{produto_id:modelo,quantidade_grades:2,preco_grade_centavos:12500,tamanhos:['2','4','6','8','10'],tipo_unidade:'peca',pecas_por_unidade:1}],
  p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Teste',logradouro:'Rua fictícia',numero:'S/N',observacoes:marcador}}});
 assert.equal(registro.status,200,JSON.stringify(registro.dados));pedido=registro.dados[0];
 assert.equal((await pedir('/rest/v1/rpc/confirmar_pedido',{metodo:'POST',corpo:{p_administrador_id:sessao.user.id,p_pedido_id:pedido.pedido_id}})).status,200);
 const pedidoAntes=consulta(`select * from public.pedidos_clientes where id=${sql(pedido.pedido_id)}::uuid`),estoqueAntes=consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`);
 navegador=await abrirNavegador(9278);const p=navegador.pagina;
 await p.enviar('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const original=fetch.bind(window);window.enviosSeletor=0;window.fetch=(url,opcoes)=>{if(String(url?.url||url).includes('/functions/v1/comprovantes')&&opcoes?.method==='POST')window.enviosSeletor++;return original(url,opcoes);};})()`});
 await p.enviar('Page.navigate',{url:'http://127.0.0.1:5173/#/painel'});
 await p.esperar('window.LuaKids?.comprovantesConta && !LuaKids.autenticacao.obterConta().carregando','loja iniciar');
 await p.avaliar(`localStorage.setItem('lua-kids:auth:local:v1',${JSON.stringify(JSON.stringify(sessao))});LuaKids.autenticacao.atualizarSessao().then(()=>true)`);
 await p.esperar('LuaKids.administracao.obterSituacao().acesso && !LuaKids.administracao.obterSituacao().carregando','C carregar');
 await p.navegar('painel/pedido/'+pedido.codigo);await p.esperar('!!document.querySelector("#dispatch-file")','campo de arquivo');
 await p.enviar('Page.setInterceptFileChooserDialog',{enabled:true});
 const abrir=async()=>{
  await p.avaliar('window.seletorOriginal=document.querySelector("#dispatch-file");true');
  const dom=await p.enviar('DOM.getDocument');const n=await p.enviar('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#dispatch-file'});
  await p.enviar('Runtime.evaluate',{expression:'window.seletorOriginal.click()',userGesture:true});
  await p.avaliar('window.dispatchEvent(new Event("focus"));true');
  await p.esperar('!LuaKids.administracao.obterSituacao().carregando','consulta no retorno do foco');
  return n.nodeId;
 };
 const node=await abrir();
 reproducao={campoOriginalConectado:await p.avaliar('window.seletorOriginal.isConnected'),mesmoCampo:await p.avaliar('window.seletorOriginal===document.querySelector("#dispatch-file")'),envios:await p.avaliar('window.enviosSeletor')};
 if(diagnostico){assert.equal(reproducao.campoOriginalConectado,false);ok('Defeito reproduzido: retomar foco substitui o campo antes de escolher o arquivo; nenhum upload é iniciado.');return;}
 assert.ok(reproducao.campoOriginalConectado&&reproducao.mesmoCampo,'Preservar campo aberto durante atualização de foco.');
 await p.enviar('DOM.setFileInputFiles',{nodeId:node,files:[foto]});
 await p.esperar('!LuaKids.comprovantesConta.obterSituacao().ocupado && !!document.querySelector("[data-action=comprovante-ver]")','arquivo pequeno anexado',40000);
 assert.equal(await p.avaliar('window.enviosSeletor'),1);assert.ok(await p.avaliar('document.querySelector("#toast").textContent.includes("Comprovante anexado")'));
 const meta=(await pedir('/rest/v1/comprovantes_pedidos?pedido_id=eq.'+pedido.pedido_id)).dados;assert.equal(meta.length,1);
 const bytes=await fetch(ambiente.url+'/functions/v1/comprovantes?'+new URLSearchParams({pedido:pedido.pedido_id,id:meta[0].id}),{headers:{apikey:ambiente.chave,Authorization:'Bearer '+sessao.access_token}});
 assert.equal(bytes.status,200);assert.equal(bytes.headers.get('content-type'),'image/jpeg');
 assert.equal(createHash('sha256').update(Buffer.from(await bytes.arrayBuffer())).digest('hex'),meta[0].sha256);
 ok('Selecionar imagem de '+fs.statSync(foto).size+' bytes após abrir/retomar foco gera um POST, aviso de sucesso e arquivo conferido diretamente pela API.');
 await p.clicar('[data-action=comprovante-ver]');await p.esperar('document.querySelector(".attachment-preview")?.naturalWidth>0','foto visível');
 await abrir();await p.avaliar('window.seletorOriginal.dispatchEvent(new Event("cancel",{bubbles:true}));true');
 assert.equal(await p.avaliar('window.enviosSeletor'),1);assert.ok(await p.avaliar('!LuaKids.comprovantesConta.preservarSeletor()'));
 ok('Cancelar o seletor libera a atualização, mantém o comprovante e não envia arquivo.');
 const n2=await abrir();await p.enviar('DOM.setFileInputFiles',{nodeId:n2,files:[foto]});
 await p.esperar('!LuaKids.comprovantesConta.obterSituacao().ocupado && LuaKids.administracao.obterPedido('+JSON.stringify(pedido.codigo)+')?.attachment?.id!=='+JSON.stringify(meta[0].id),'substituição',40000);
 assert.equal(await p.avaliar('window.enviosSeletor'),2);
 ok('Reabrir e selecionar a mesma imagem permite substituir após cancelar, sem duplicar envios.');
 await abrir();await p.avaliar('location.hash="#/catalogo";true');await pausa(200);
 assert.ok(await p.avaliar('!document.querySelector("#dispatch-file") && !LuaKids.comprovantesConta.preservarSeletor()'));
 await p.navegar('painel/pedido/'+pedido.codigo);await p.esperar('!!document.querySelector("#dispatch-file")','pedido reaberto');
 await abrir();await p.avaliar('LuaKids.autenticacao.sair().then(()=>true)');
 assert.ok(await p.avaliar('!document.querySelector("#dispatch-file") && !LuaKids.comprovantesConta.preservarSeletor()'));
 assert.equal(await p.avaliar('window.enviosSeletor'),2);assert.equal(navegador.erros.length,0);
 assert.deepEqual(consulta(`select * from public.pedidos_clientes where id=${sql(pedido.pedido_id)}::uuid`),pedidoAntes);
 assert.deepEqual(consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`),estoqueAntes);
 ok('Navegar/sair com seletor aberto não retém a tela nem envia arquivo na outra sessão. Pedido e estoque preservados; zero exceções JS.');
 resultado={arquivoBytes:fs.statSync(foto).size,postagens:2,semExcecoes:true};
})().catch(e=>{console.error('Falha no seletor:',e.message);process.exitCode=1;}).finally(async()=>{
 await navegador?.fechar();
 try{if(antes){
  if(pedido){const caminhos=consulta(`select pedido_id::text||'/'||id::text||'.jpg' caminho from privado.operacoes_comprovantes where pedido_id=${sql(pedido.pedido_id)}::uuid and tipo='anexar'`).map(r=>r.caminho);if(caminhos.length)assert.ifError((await operador.storage.from('comprovantes-despacho').remove(caminhos)).error);}
  alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};delete from public.produtos where id=${sql(modelo)};
   ${sessao?`delete from public.perfis_clientes where id=${sql(sessao.user.id)}::uuid and nome=${sql(marcador)};
    ${antes['public.perfis_clientes'].filter(r=>r.id===sessao.user.id).map(r=>`insert into public.perfis_clientes select * from jsonb_populate_record(null::public.perfis_clientes,${sql(JSON.stringify(r))}::jsonb) on conflict(id) do nothing;`).join('')}`:''}`);
  assert.deepEqual(capturar(),antes,'Preservar registros anteriores');limpeza=true;ok('Arquivos e registros fictícios removidos; dados anteriores preservados.');
 }}catch(e){console.error('Falha na limpeza:',e.message);process.exitCode=1;}
 if(sessao)try{const r=await pedir('/auth/v1/logout?scope=local',{metodo:'POST',corpo:{}});assert.ok([204,200,403,401].includes(r.status));}catch{process.exitCode=1;}
 if(!process.exitCode){const arquivos=['js/aplicacao.js','js/eventos.js','js/servicos/comprovantes-conta.js','index.html','testes/verificar-seletor-comprovante.cjs'];
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261121_seletor_comprovante'+(diagnostico?'_diagnostico':'')+'.json'),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker local + Chrome isolado',resultado:diagnostico?'defeito reproduzido':'aprovado',codigoSaida:0,
   comando:'node testes/verificar-seletor-comprovante.cjs'+(diagnostico?' --diagnosticar':''),reproducao,cenarios,interface:resultado,dadosAnterioresPreservados:limpeza,
   sha256:Object.fromEntries(arquivos.map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(raiz,f))).digest('hex')])),limites:['Foco disparado pelo teste com seletor do navegador interceptado; confirmação final do usuário no seletor Windows pendente.','Nenhuma migração/escrita online, alteração de RLS ou SMS real.']},null,2)+'\n');
 }
});
