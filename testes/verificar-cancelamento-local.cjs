const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Cancelamento/devolução reais: API A/B/C, transações concorrentes e interface isolada. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {createClient}=require('@supabase/supabase-js');
const {raiz,obterAmbienteLocal,executarSqlLocal,literalSql:sql}=require('../ferramentas/apoio/supabase-local.cjs');
const pausa=ms=>new Promise(r=>setTimeout(r,ms)),rodada=randomUUID(),marcador='Teste cancelamento '+rodada;
const modelos=['a','b'].map(s=>'teste-cancelar-'+rodada+'-'+s),foto=modelos[0]+'/original.jpg';
const sessoes=[],chamadas=[],cenarios=[];
const tabelas=['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes','public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','privado.administradores','privado.reservas_pedidos','privado.cancelamentos_pedidos','privado.andamentos_pedidos'];
let ambiente,operador,antes,sequenciaAnterior,resultadoInterface,auditorias,fotoEnviada=false;
const aprovado=t=>{cenarios.push(t);console.log('OK: '+t);};
const consulta=texto=>JSON.parse(executarSqlLocal(texto,{somenteLeitura:true})).rows;
const alterar=texto=>executarSqlLocal(`do $teste$ begin ${texto} end $teste$;`);
const capturar=()=>Object.fromEntries(Object.entries(consulta('select jsonb_build_object('+tabelas.map(t=>sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${t} r)`).join(',')+') as dados')[0].dados).map(([t,r])=>[t,r.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
async function pedir(rota,{sessao,metodo='GET',corpo,headers={},token}={}){
 const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,'Content-Type':'application/json',Prefer:'return=representation',...(sessao||token?{Authorization:'Bearer '+(token||sessao.access_token)}:{}),...headers},body:corpo===undefined?undefined:JSON.stringify(comCaptchaLocal(rota, corpo)),signal:AbortSignal.timeout(20000)});
 const texto=await r.text(),dados=texto?JSON.parse(texto):null;
 if(rota.startsWith('/rest/'))chamadas.push({rota:rota.split('?')[0],metodo,perfil:token?'JWT adulterado':sessao?'ABC'[sessoes.indexOf(sessao)]:'visitante',status:r.status,codigo:dados?.code||null});
 return {status:r.status,dados};
}
async function ler(sessao,id){const r=await pedir('/rest/v1/pedidos_clientes?select=*&id=eq.'+id,{sessao});assert.equal(r.status,200);return r.dados;}
const itens=id=>consulta(`select * from public.itens_pedidos_clientes where pedido_id=${sql(id)}::uuid order by produto_id`);
const reservas=id=>consulta(`select * from privado.reservas_pedidos where pedido_id=${sql(id)}::uuid order by produto_id`);
const cancelamentos=id=>consulta(`select * from privado.cancelamentos_pedidos where pedido_id=${sql(id)}::uuid`);
const estoque=()=>consulta(`select id,estoque_grades from public.produtos where id in (${modelos.map(sql).join(',')}) order by id`).map(r=>r.estoque_grades);
const modeloSql=(id,quantidade=100)=>`insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado) values(${sql(id)},'Modelo fictício de cancelamento','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,${quantidade},true);`;
async function registrar(sessao,composicao=[[0,2]]){
 const r=await pedir('/rest/v1/rpc/registrar_pedido',{sessao,metodo:'POST',corpo:{p_cliente_id:sessao.user.id,p_solicitacao_id:randomUUID(),p_itens:composicao.map(([n,q])=>({produto_id:modelos[n],quantidade_grades:q,preco_grade_centavos:12500,tamanhos:['2','4','6','8','10'],tipo_unidade:'peca',pecas_por_unidade:1})),p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Bairro fictício',logradouro:'Rua fictícia',numero:'S/N',observacoes:marcador}}});assert.equal(r.status,200,JSON.stringify(r.dados));return r.dados[0];
}
const operar=(nome,sessao,pedido,administrador=sessao?.user.id)=>pedir('/rest/v1/rpc/'+nome,{sessao,metodo:'POST',corpo:{p_administrador_id:administrador||randomUUID(),p_pedido_id:pedido.pedido_id,...(nome==='cancelar_pedido'?{p_motivo:'Cancelamento de teste local'}:{})}});
const confirmar=(s,p)=>operar('confirmar_pedido',s,p);
const cancelar=(s,p,id)=>operar('cancelar_pedido',s,p,id);
const pagar=require('./apoio/pagamento-local.cjs');
const avancar=(s,p,status)=>pedir('/rest/v1/rpc/avancar_pedido',{sessao:s,metodo:'POST',corpo:{p_administrador_id:s.user.id,p_pedido_id:p.pedido_id,p_status:status}});
const historico=p=>{const {status,reservado,cancelado_em,cancelamento_motivo,...restante}=p;return restante;};
(async()=>{
 ambiente=obterAmbienteLocal({privilegiado:true});operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});antes=capturar();sequenciaAnterior=consulta('select last_value::text valor,is_called usada from public.pedidos_clientes_numero_seq')[0];
 for(const [i,phone]of ['+12025550101','+12025550102','+12025550103'].entries()){
  let r=await pedir('/auth/v1/otp',{metodo:'POST',corpo:{phone,channel:'sms'}});
  if(r.status===429&&['over_sms_send_rate_limit'].includes(r.dados?.error_code||r.dados?.code)){console.log('Aguardando intervalo local de OTP, sem elevar limites.');for(let n=0;n<7;n++)await pausa(10000);r=await pedir('/auth/v1/otp',{metodo:'POST',corpo:{phone}});}
  assert.equal(r.status,200,'Intervalo/limite de OTP local.');r=await pedir('/auth/v1/verify',{metodo:'POST',corpo:{phone,token:['246810','135790','112233'][i],type:'sms'}});assert.equal(r.status,200);sessoes.push(r.dados);
 }
 const [a,b,c]=sessoes;
 alterar(sessoes.slice(0,2).map((s,i)=>`insert into public.perfis_clientes(id,nome) values(${sql(s.user.id)}::uuid,'Cliente cancelamento ${i?'B':'A'}') on conflict(id) do update set nome=excluded.nome;`).join('')+modelos.map(id=>modeloSql(id)).join(''));
 const upload=await operador.storage.from('fotos-produtos').upload(foto,fs.readFileSync(path.join(raiz,'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg')),{contentType:'image/jpeg'});assert.ifError(upload.error);fotoEnviada=true;
 alterar(`insert into public.fotos_produtos(produto_id,ordem,caminho,texto_alternativo) values(${sql(modelos[0])},0,${sql(foto)},'Foto fictícia de teste');`);
 const pendente=await registrar(a),reservado=await registrar(a),deB=await registrar(b);assert.equal((await confirmar(c,reservado)).status,200);
 assert.ok([401,403].includes((await cancelar(undefined,pendente,c.user.id)).status));
 for(const s of [a,b])for(const p of [pendente,reservado,deB]){assert.equal((await cancelar(s,p)).status,403);assert.equal((await cancelar(s,p,c.user.id)).status,403);}
 assert.equal((await cancelar(c,pendente,a.user.id)).status,403);assert.equal((await ler(b,pendente.pedido_id)).length,0);
 for(const s of [a,b,c]){
  assert.equal((await pedir('/rest/v1/pedidos_clientes?id=eq.'+reservado.pedido_id,{sessao:s,metodo:'PATCH',corpo:{status:'cancelado',reservado:false,cancelado_em:new Date().toISOString()}})).status,403);
  assert.equal((await pedir('/rest/v1/produtos?id=eq.'+modelos[0],{sessao:s,metodo:'PATCH',corpo:{estoque_grades:999}})).status,403);
  for(const tabela of ['cancelamentos_pedidos','reservas_pedidos'])for(const metodo of ['GET','POST','PATCH','DELETE']){const r=await pedir('/rest/v1/'+tabela+'?pedido_id=eq.'+reservado.pedido_id,{sessao:s,metodo,headers:{'Accept-Profile':'privado','Content-Profile':'privado'},corpo:['POST','PATCH'].includes(metodo)?{pedido_id:reservado.pedido_id,devolvido_por:s.user.id}:undefined});assert.ok([404,406].includes(r.status));}
 }
 aprovado('Visitante/A/B e identidade administrativa forjada não cancelam; nem C edita status/estoque/devolução diretamente. Histórico privado não é exposto.');
 const meta=a.user.user_metadata||{};
 try{
  assert.equal((await pedir('/auth/v1/user',{sessao:a,metodo:'PUT',corpo:{data:{administrador:true,role:'admin'}}})).status,200);
  const r=await pedir('/auth/v1/token?grant_type=refresh_token',{metodo:'POST',corpo:{refresh_token:a.refresh_token}});assert.equal(r.status,200);Object.assign(a,r.dados);assert.equal((await cancelar(a,pendente)).status,403);
  const partes=a.access_token.split('.'),dados=JSON.parse(Buffer.from(partes[1],'base64url'));partes[1]=Buffer.from(JSON.stringify({...dados,role:'service_role'})).toString('base64url');
  assert.equal((await pedir('/rest/v1/rpc/cancelar_pedido',{metodo:'POST',token:partes.join('.'),corpo:{p_administrador_id:c.user.id,p_pedido_id:pendente.pedido_id}})).status,401);
 }finally{await pedir('/auth/v1/user',{sessao:a,metodo:'PUT',corpo:{data:{administrador:meta.administrador??null,role:meta.role??null}}});}
 aprovado('Metadados em JWT renovado não promovem cliente; JWT adulterado não executa cancelamento.');
 let antesEstoque=estoque();const semReserva=await Promise.all(Array.from({length:6},()=>cancelar(c,pendente)));
 assert.ok(semReserva.every(r=>r.status===200&&r.dados[0].devolveu_estoque===false));assert.deepEqual(estoque(),antesEstoque);assert.equal(reservas(pendente.pedido_id).length,0);assert.equal(cancelamentos(pendente.pedido_id).length,1);
 assert.ok(semReserva.every(r=>r.dados[0].cancelado_em===semReserva[0].dados[0].cancelado_em));
 aprovado('Seis cancelamentos concorrentes de pedido aguardando não aumentam estoque; um registro/data, sem reserva inventada.');
 const pedidoAntes=(await ler(a,reservado.pedido_id))[0],itensAntes=itens(reservado.pedido_id),reservasAntes=reservas(reservado.pedido_id);antesEstoque=estoque();
 const devolucoes=await Promise.all(Array.from({length:6},()=>cancelar(c,reservado)));assert.ok(devolucoes.every(r=>r.status===200&&r.dados[0].devolveu_estoque));
 assert.deepEqual(estoque(),[antesEstoque[0]+2,antesEstoque[1]]);const depois=(await ler(a,reservado.pedido_id))[0];assert.equal(depois.status,'cancelado');assert.equal(depois.reservado,false);assert.ok(depois.cancelado_em);assert.deepEqual(historico(depois),historico(pedidoAntes));assert.deepEqual(itens(reservado.pedido_id),itensAntes);
 const devolvida=reservas(reservado.pedido_id)[0];assert.deepEqual({...devolvida,devolvido_por:null,devolvido_em:null},reservasAntes[0]);assert.equal(devolvida.devolvido_por,c.user.id);assert.equal(devolvida.devolvido_em,cancelamentos(reservado.pedido_id)[0].criado_em);assert.equal(cancelamentos(reservado.pedido_id).length,1);assert.equal((await confirmar(c,reservado)).status,400);
 aprovado('Seis cancelamentos de pedido reservado devolvem duas grades uma vez; preservam preço/itens/destino/confirmação e autoria original, com nova autoria/data da devolução. Reconfirmar é recusado.');
 const misto=await registrar(a,[[0,2],[1,1]]);assert.equal((await confirmar(c,misto)).status,200);antesEstoque=estoque();alterar(`update public.produtos set publicado=false where id=${sql(modelos[1])};`);assert.equal((await cancelar(c,misto)).status,200);assert.deepEqual(estoque(),[antesEstoque[0]+2,antesEstoque[1]+1]);assert.equal(reservas(misto.pedido_id).filter(r=>r.devolvido_em).length,2);alterar(`update public.produtos set publicado=true where id=${sql(modelos[1])};`);
 const preparando=await registrar(a);assert.equal((await confirmar(c,preparando)).status,200);await pagar(c,preparando.pedido_id);assert.equal((await avancar(c,preparando,'preparando')).status,200);assert.equal((await cancelar(c,preparando)).status,200);
 for(const status of ['enviado','entregue']){const p=await registrar(a);assert.equal((await confirmar(c,p)).status,200);await pagar(c,p.pedido_id);for(const etapa of ['preparando','enviado',...(status==='entregue'?['entregue']:[])])assert.equal((await avancar(c,p,etapa)).status,200);antesEstoque=estoque();assert.equal((await cancelar(c,p)).status,400);assert.deepEqual(estoque(),antesEstoque);assert.equal(cancelamentos(p.pedido_id).length,0);}
 aprovado('Devolve todos os modelos, inclusive oculto; preparando pode cancelar. Enviado/entregue não cancelam nem devolvem estoque.');
 for(let i=0;i<4;i++){
  const p=await registrar(a);antesEstoque=estoque();const tarefas=[()=>confirmar(c,p),()=>cancelar(c,p)];if(i%2)tarefas.reverse();const r=await Promise.all(tarefas.map(t=>t()));assert.ok(r.every(x=>[200,400].includes(x.status)));const atual=(await ler(a,p.pedido_id))[0];assert.equal(atual.status,'cancelado');assert.equal(atual.reservado,false);assert.deepEqual(estoque(),antesEstoque);assert.equal(cancelamentos(p.pedido_id).length,1);assert.ok(reservas(p.pedido_id).every(x=>x.devolvido_em));
 }
 aprovado('Confirmação/cancelamento concorrentes serializam o mesmo pedido: termina cancelado, sem reserva ativa ou aumento líquido de estoque.');
 const parcial=await registrar(a,[[0,1],[1,1]]);assert.equal((await confirmar(c,parcial)).status,200);antesEstoque=estoque();const registroB=reservas(parcial.pedido_id).find(r=>r.produto_id===modelos[1]);
 async function recusar(){assert.equal((await cancelar(c,parcial)).status,400);assert.deepEqual(estoque(),antesEstoque);assert.equal(cancelamentos(parcial.pedido_id).length,0);assert.equal((await ler(a,parcial.pedido_id))[0].status,'confirmado');}
 alterar(`delete from privado.reservas_pedidos where pedido_id=${sql(parcial.pedido_id)}::uuid and produto_id=${sql(modelos[1])};`);await recusar();alterar(`insert into privado.reservas_pedidos select * from jsonb_populate_record(null::privado.reservas_pedidos,${sql(JSON.stringify(registroB))}::jsonb);`);
 alterar(`update privado.reservas_pedidos set quantidade_grades=2 where pedido_id=${sql(parcial.pedido_id)}::uuid and produto_id=${sql(modelos[1])};`);await recusar();alterar(`update privado.reservas_pedidos set quantidade_grades=1 where pedido_id=${sql(parcial.pedido_id)}::uuid and produto_id=${sql(modelos[1])};`);
 alterar(`update privado.reservas_pedidos set devolvido_em=clock_timestamp(),devolvido_por=${sql(c.user.id)}::uuid where pedido_id=${sql(parcial.pedido_id)}::uuid and produto_id=${sql(modelos[1])};`);await recusar();alterar(`update privado.reservas_pedidos set devolvido_em=null,devolvido_por=null where pedido_id=${sql(parcial.pedido_id)}::uuid and produto_id=${sql(modelos[1])};`);
 alterar(`update public.produtos set tamanhos=array['P','M'] where id=${sql(modelos[1])};`);await recusar();alterar(`update public.produtos set tamanhos=array['2','4','6','8','10'] where id=${sql(modelos[1])};`);
 alterar(`update public.produtos set estoque_grades=2147483647 where id=${sql(modelos[1])};`);assert.equal((await cancelar(c,parcial)).status,400);assert.equal(estoque()[0],antesEstoque[0]);assert.equal(cancelamentos(parcial.pedido_id).length,0);alterar(`update public.produtos set estoque_grades=${antesEstoque[1]} where id=${sql(modelos[1])};`);
 alterar(`delete from public.produtos where id=${sql(modelos[1])};`);assert.equal((await cancelar(c,parcial)).status,400);assert.equal(estoque()[0],antesEstoque[0]);assert.equal(cancelamentos(parcial.pedido_id).length,0);alterar(modeloSql(modelos[1],antesEstoque[1]));assert.equal((await cancelar(c,parcial)).status,200);
 aprovado('Reserva ausente/divergente/já devolvida, composição alterada, estoque excedido ou modelo excluído bloqueiam toda a devolução, sem devolver parcialmente outro item.');
 alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);assert.equal((await cancelar(c,deB)).status,403);assert.equal((await ler(c,deB.pedido_id)).length,0);alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
 assert.equal((await cancelar(c,{pedido_id:randomUUID()})).status,400);
 aprovado('Revogação bloqueia cancelamento com o mesmo JWT; pedido inexistente é recusado sem movimentos.');
 const interfacePedidos=[];for(let i=0;i<5;i++){const p=await registrar(i===1?b:a);if(i>0)assert.equal((await confirmar(c,p)).status,200);interfacePedidos.push(p);}
 const estoqueAntesInterface=estoque();
 resultadoInterface=await require('./apoio/cancelamento-interface.cjs')({sessoes,pedidos:interfacePedidos,modelo:modelos[0],confirmar,cancelar,ler,estoque,aprovado});
 assert.deepEqual(estoque(),[estoqueAntesInterface[0]+8,estoqueAntesInterface[1]]);
 for(const p of interfacePedidos)assert.equal(cancelamentos(p.pedido_id).length,1);
})().catch(e=>{console.error('Falha no cancelamento:',e.message);process.exitCode=1;}).finally(async()=>{
 try{if(antes){
   const maiorFixture=consulta(`select max(numero)::text maior from public.pedidos_clientes where observacoes=${sql(marcador)}`)[0]?.maior;
  alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};delete from public.produtos where id in (${modelos.map(sql).join(',')});
   ${sessoes.slice(0,2).map(s=>`delete from public.perfis_clientes where id=${sql(s.user.id)}::uuid;`).join('')}
   ${antes['public.perfis_clientes'].filter(p=>sessoes.slice(0,2).some(s=>s.user.id===p.id)).map(p=>`insert into public.perfis_clientes select * from jsonb_populate_record(null::public.perfis_clientes,${sql(JSON.stringify(p))}::jsonb);`).join('')}
   ${antes['privado.administradores'].filter(p=>sessoes[2]?.user.id===p.usuario_id).map(p=>`update privado.administradores set ativo=${p.ativo} where usuario_id=${sql(p.usuario_id)}::uuid;`).join('')}`);
  if(fotoEnviada){const r=await operador.storage.from('fotos-produtos').remove([foto]);assert.ifError(r.error);}
  if(maiorFixture&&sequenciaAnterior)alterar(`lock table public.pedidos_clientes in access exclusive mode;
 if(select last_value from public.pedidos_clientes_numero_seq)=${maiorFixture} then
 perform setval('public.pedidos_clientes_numero_seq',${sql(sequenciaAnterior.valor)}::bigint,${sequenciaAnterior.usada});end if;`);
   assert.deepEqual(capturar(),antes,'Preservar todos os dados anteriores');
  auditorias=Object.fromEntries(['cancelamento_pedidos','administracao_pedidos','pedidos_clientes','favoritos_clientes','catalogo','perfis_clientes','enderecos_clientes'].map(n=>{const r=consulta(fs.readFileSync(path.join(raiz,'supabase/verificacoes/'+n+'.sql'),'utf8'))[0];assert.ok(Object.values(r).every(v=>v===true),'Auditoria '+n);return[n,r];}));
  aprovado('Fixtures/foto removidas, dados anteriores preservados e sete auditorias aprovadas.');
 }}catch(e){console.error('Falha na restauração/auditoria:',e.message);process.exitCode=1;}
 for(const sessao of sessoes)try{const r=await pedir('/auth/v1/logout?scope=local',{sessao,metodo:'POST',corpo:{}});assert.ok([200,204].includes(r.status)||[401,403].includes(r.status)&&['session_not_found','session_expired'].includes(r.dados?.error_code||r.dados?.code));}catch{console.error('Falha ao encerrar sessão do teste.');process.exitCode=1;}
 if(!process.exitCode)fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261120_cancelamento_local.json'),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker local',resultado:'aprovado',comando:'node testes/verificar-cancelamento-local.cjs',migracao:'20261120000200',sha256Migracao:createHash('sha256').update(fs.readFileSync(path.join(raiz,'supabase/migrations/20261120000200_cancelar_pedidos_e_devolver_reservas.sql'))).digest('hex'),cenarios,chamadasDiretas:chamadas,auditorias,interface:resultadoInterface,dadosAnterioresPreservados:true,sessoesEncerradas:true,migracaoMotivos:'20261205000100',limites:["Sem aplicação/teste online, SMS real ou cobrança bancária. Pagamentos fictícios explícitos preparam as fixtures.","Produto excluído/composição alterada e reserva inconsistente exigem conferência do operador; não há correção automática.","Esta suíte cobre cancelamento, permissões, estoque e interface. Comprovantes e demais recursos possuem testes próprios."]},null,2)+'\n');
});
