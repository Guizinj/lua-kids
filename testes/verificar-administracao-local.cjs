const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** API administrativa/cliente e concorrência reais no Docker; preparação/restauração como operador. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {createClient}=require('@supabase/supabase-js');
const {raiz,obterAmbienteLocal,executarSqlLocal,literalSql:sql}=require('../ferramentas/apoio/supabase-local.cjs');
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
const rodada=randomUUID(),marcador='Teste administração '+rodada;
const modelos=['a','b','c'].map(s=>'teste-admin-'+rodada+'-'+s),foto=modelos[0]+'/original.jpg';
const sessoes=[],chamadas=[],cenarios=[],criados=new Set();
const tabelas=['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes','public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','privado.administradores','privado.reservas_pedidos'];
let ambiente,operador,antes,resultadoInterface,auditorias,fotoEnviada=false;
const aprovado=t=>{cenarios.push(t);console.log('OK: '+t);};
function executar(texto,leitura=false){return JSON.parse(executarSqlLocal(texto,{somenteLeitura:leitura})).rows;}
function capturar(){return executar('select jsonb_build_object('+tabelas.map(t=>sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${t} r)`).join(',')+') as dados',true)[0].dados;}
function normalizar(dados){return Object.fromEntries(Object.entries(dados).map(([t,linhas])=>[t,linhas.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));}
async function pedir(rota,{sessao,metodo='GET',corpo,headers={},token}={}){
 const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,'Content-Type':'application/json',Prefer:'return=representation',...(sessao||token?{Authorization:'Bearer '+(token||sessao.access_token)}:{}),...headers},body:corpo===undefined?undefined:JSON.stringify(comCaptchaLocal(rota, corpo)),signal:AbortSignal.timeout(20000)});
 const texto=await r.text(),dados=texto?JSON.parse(texto):null;
 if(rota.startsWith('/rest/'))chamadas.push({rota:rota.split('?')[0],metodo,perfil:token?'JWT adulterado':sessao?'ABC'[sessoes.indexOf(sessao)]||'sessão renovada':'visitante',status:r.status,codigo:dados?.code||null});
 return {status:r.status,dados};
}
async function ler(sessao,id){const r=await pedir('/rest/v1/pedidos_clientes?select=*&'+(id?'id=eq.'+id:''),{sessao});assert.equal(r.status,200);return r.dados;}
async function registrar(sessao,itens){const r=await pedir('/rest/v1/rpc/registrar_pedido',{sessao,metodo:'POST',corpo:{p_cliente_id:sessao.user.id,p_solicitacao_id:randomUUID(),p_itens:itens.map(([n,q])=>({produto_id:modelos[n],quantidade_grades:q,preco_grade_centavos:12500,tamanhos:['2','4','6','8','10'],tipo_unidade:'peca',pecas_por_unidade:1})),p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Bairro fictício',logradouro:'Rua fictícia',numero:'S/N',observacoes:marcador}}});assert.equal(r.status,200,JSON.stringify(r.dados));criados.add(r.dados[0].pedido_id);return r.dados[0];}
const confirmar=(sessao,pedido,administrador=sessao?.user.id)=>pedir('/rest/v1/rpc/confirmar_pedido',{sessao,metodo:'POST',corpo:{p_administrador_id:administrador||randomUUID(),p_pedido_id:pedido.pedido_id}});
const estoque=n=>executar(`select estoque_grades as valor from public.produtos where id=${sql(modelos[n])}`,true)[0].valor;
const reservas=id=>executar(`select * from privado.reservas_pedidos where pedido_id=${sql(id)}::uuid`,true);
const alterar=texto=>executarSqlLocal(`do $teste$ begin ${texto} end $teste$;`);
(async()=>{
 ambiente=obterAmbienteLocal({privilegiado:true});operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});
 antes=normalizar(capturar());
 for(const [i,phone]of ['+12025550101','+12025550102','+12025550103'].entries()){
  let r=await pedir('/auth/v1/otp',{metodo:'POST',corpo:{phone,channel:'sms'}});
  if(r.status===429&&r.dados?.error_code==='over_sms_send_rate_limit'){console.log('Aguardando intervalo local de OTP.');for(let n=0;n<7;n++)await pausa(10000);r=await pedir('/auth/v1/otp',{metodo:'POST',corpo:{phone}});}
  assert.equal(r.status,200,'OTP local permitido, sem elevar limites.');
  r=await pedir('/auth/v1/verify',{metodo:'POST',corpo:{phone,token:['246810','135790','112233'][i],type:'sms'}});assert.equal(r.status,200);sessoes.push(r.dados);
 }
 const [a,b,c]=sessoes;
 alterar(sessoes.slice(0,2).map((s,i)=>`insert into public.perfis_clientes(id,nome) values(${sql(s.user.id)}::uuid,'Cliente teste ${i?'B':'A'}') on conflict(id) do update set nome=excluded.nome;`).join('')+modelos.map(id=>`insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado) values(${sql(id)},'Modelo fictício de administração','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,10,true);`).join(''));
 const upload=await operador.storage.from('fotos-produtos').upload(foto,fs.readFileSync(path.join(raiz,'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg')),{contentType:'image/jpeg'});assert.ifError(upload.error);fotoEnviada=true;
 alterar(`insert into public.fotos_produtos(produto_id,ordem,caminho,texto_alternativo) values(${sql(modelos[0])},0,${sql(foto)},'Foto de teste');`);
 for(const [s,esperado]of [[a,false],[b,false],[c,true]]){const r=await pedir('/rest/v1/rpc/consultar_acesso_administrativo',{sessao:s,metodo:'POST',corpo:{}});assert.equal(r.status,200);assert.equal(r.dados,esperado);}
 for(const rpc of ['consultar_acesso_administrativo','confirmar_pedido']){const r=await pedir('/rest/v1/rpc/'+rpc,{metodo:'POST',corpo:rpc==='confirmar_pedido'?{p_administrador_id:c.user.id,p_pedido_id:randomUUID()}:{}});assert.ok([401,403].includes(r.status));}
 for(const s of [a,c])for(const metodo of ['GET','POST','PATCH','DELETE']){const r=await pedir('/rest/v1/administradores?usuario_id=eq.'+a.user.id,{sessao:s,metodo,headers:{'Accept-Profile':'privado','Content-Profile':'privado'},corpo:['POST','PATCH'].includes(metodo)?{usuario_id:a.user.id,ativo:true}:undefined});assert.ok([404,406].includes(r.status));}
 aprovado('Visitante não chama operações; A/B não são administradores e C é. Lista privada não é exposta, nem para edição de C.');
 const unico=await registrar(a,[[0,2]]),corridaA=await registrar(a,[[0,1],[1,1]]),corridaB=await registrar(b,[[0,1],[1,1]]),parcial=await registrar(a,[[0,1],[1,1]]),composicao=await registrar(a,[[0,2]]),retirado=await registrar(a,[[2,2]]);
 for(const s of [a,b]){assert.equal((await confirmar(s,unico)).status,403);assert.equal((await confirmar(s,unico,c.user.id)).status,403);}
 for(const s of [a,b,c]){const r=await pedir('/rest/v1/produtos?id=eq.'+modelos[0],{sessao:s,metodo:'PATCH',corpo:{estoque_grades:999}});assert.equal(r.status,403);const p=await pedir('/rest/v1/pedidos_clientes?id=eq.'+unico.pedido_id,{sessao:s,metodo:'PATCH',corpo:{status:'confirmado',reservado:true}});assert.equal(p.status,403);}
 assert.equal((await ler(b,unico.pedido_id)).length,0);assert.ok((await ler(c)).some(p=>p.id===unico.pedido_id));assert.ok((await ler(c)).some(p=>p.id===corridaB.pedido_id));
 const itensB=await pedir('/rest/v1/itens_pedidos_clientes?pedido_id=eq.'+unico.pedido_id,{sessao:b});assert.deepEqual(itensB.dados,[]);
 aprovado('A/B não consultam pedidos/itens alheios nem confirmam próprios/alheios; C consulta históricos. Nem C escreve estoque/status diretamente.');
 const meta=a.user.user_metadata||{};
 try{
  assert.equal((await pedir('/auth/v1/user',{sessao:a,metodo:'PUT',corpo:{data:{administrador:true,role:'admin'}}})).status,200);
  const renovado=await pedir('/auth/v1/token?grant_type=refresh_token',{metodo:'POST',corpo:{refresh_token:a.refresh_token}});assert.equal(renovado.status,200);Object.assign(a,renovado.dados);
  assert.equal((await pedir('/rest/v1/rpc/consultar_acesso_administrativo',{sessao:a,metodo:'POST',corpo:{}})).dados,false);assert.equal((await confirmar(a,unico)).status,403);
  const partes=a.access_token.split('.');const claims=JSON.parse(Buffer.from(partes[1],'base64url'));partes[1]=Buffer.from(JSON.stringify({...claims,role:'service_role'})).toString('base64url');
  assert.equal((await pedir('/rest/v1/pedidos_clientes',{token:partes.join('.')})).status,401);
 }finally{await pedir('/auth/v1/user',{sessao:a,metodo:'PUT',corpo:{data:{administrador:meta.administrador??null,role:meta.role??null}}});}
 aprovado('Metadados administrativos em JWT renovado não promovem cliente; JWT com assinatura adulterada é recusado.');
 const respostas=await Promise.all(Array.from({length:6},()=>confirmar(c,unico)));assert.ok(respostas.every(r=>r.status===200));assert.equal(estoque(0),8);
 const registro=(await ler(a,unico.pedido_id))[0];assert.equal(registro.status,'confirmado');assert.equal(registro.reservado,true);assert.ok(registro.confirmado_em);assert.equal(reservas(unico.pedido_id).length,1);assert.equal(reservas(unico.pedido_id)[0].administrador_id,c.user.id);assert.equal(reservas(unico.pedido_id)[0].quantidade_grades,2);
 aprovado('Seis confirmações simultâneas do mesmo pedido fazem uma reserva de duas grades, com autoria/data e status visíveis ao cliente.');
 alterar(`update public.produtos set estoque_grades=case when id=${sql(modelos[0])} then 1 else 10 end where id in (${modelos.slice(0,2).map(sql).join(',')});`);
 const disputa=await Promise.all([confirmar(c,corridaA),confirmar(c,corridaB)]);assert.deepEqual(disputa.map(r=>r.status).sort(),[200,400]);assert.equal(estoque(0),0);assert.equal(estoque(1),9);
 const perdedor=disputa[0].status===400?corridaA:corridaB;assert.equal((await ler(c,perdedor.pedido_id))[0].status,'aguardando');assert.equal(reservas(perdedor.pedido_id).length,0);
 aprovado('Dois pedidos disputam a última grade do mesmo modelo: só um confirma; o perdedor não consome nenhum outro item.');
 alterar(`update public.produtos set estoque_grades=case when id=${sql(modelos[0])} then 7 else 0 end where id in (${modelos.slice(0,2).map(sql).join(',')});`);
 assert.equal((await confirmar(c,parcial)).status,400);assert.equal(estoque(0),7);assert.equal(reservas(parcial.pedido_id).length,0);assert.equal((await ler(a,parcial.pedido_id))[0].reservado,false);
 alterar(`update public.produtos set tamanhos=array['P','M'] where id=${sql(modelos[0])}; update public.produtos set publicado=false where id=${sql(modelos[2])};`);
 assert.equal((await confirmar(c,composicao)).status,400);assert.equal((await confirmar(c,retirado)).status,400);assert.equal(estoque(0),7);
 alterar(`delete from public.produtos where id=${sql(modelos[2])};`);assert.equal((await confirmar(c,retirado)).status,400);
 alterar(`update public.produtos set tamanhos=array['2','4','6','8','10'],estoque_grades=10 where id in (${modelos.slice(0,2).map(sql).join(',')});`);
 aprovado('Falta de um item, composição alterada, modelo retirado/excluído recusam confirmação inteira, preservando estoque e histórico.');
 alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
 assert.equal((await confirmar(c,parcial)).status,403);assert.equal((await pedir('/rest/v1/rpc/consultar_acesso_administrativo',{sessao:c,metodo:'POST',corpo:{}})).dados,false);assert.equal((await ler(c,unico.pedido_id)).length,0);
 alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
 aprovado('Revogar a permissão bloqueia novas leituras e confirmações com o mesmo JWT, sem esperar renovação.');
 const interfacePedidos=[await registrar(a,[[0,2]]),await registrar(b,[[0,2]]),await registrar(a,[[0,2]])];
 resultadoInterface=await require('./apoio/administracao-interface.cjs')({sessoes,pedidos:interfacePedidos,modelo:modelos[0],confirmar,ler,aprovado});
})().catch(e=>{console.error('Falha administrativa:',e.message);process.exitCode=1;}).finally(async()=>{
 try{
  if(antes){
   alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)}; delete from public.produtos where id in (${modelos.map(sql).join(',')});
    ${sessoes.slice(0,2).map(s=>`delete from public.perfis_clientes where id=${sql(s.user.id)}::uuid;`).join('')}
    ${antes['public.perfis_clientes'].filter(p=>sessoes.slice(0,2).some(s=>s.user.id===p.id)).map(p=>`insert into public.perfis_clientes select * from jsonb_populate_record(null::public.perfis_clientes,${sql(JSON.stringify(p))}::jsonb);`).join('')}
    ${antes['privado.administradores'].filter(p=>sessoes[2]?.user.id===p.usuario_id).map(p=>`update privado.administradores set ativo=${p.ativo} where usuario_id=${sql(p.usuario_id)}::uuid;`).join('')}`);
   if(fotoEnviada){const r=await operador.storage.from('fotos-produtos').remove([foto]);assert.ifError(r.error);}
   assert.deepEqual(normalizar(capturar()),antes,'Dados anteriores preservados');
   auditorias=Object.fromEntries(['administracao_pedidos','pedidos_clientes','favoritos_clientes','catalogo','perfis_clientes','enderecos_clientes'].map(n=>{const r=executar(fs.readFileSync(path.join(raiz,'supabase/verificacoes/'+n+'.sql'),'utf8'),true)[0];assert.ok(Object.values(r).every(v=>v===true),'Auditoria '+n);return[n,r];}));
   aprovado('Fixtures/foto removidas; pedidos/estoques/fotos/contas/permissões anteriores preservados e seis auditorias aprovadas.');
  }
 }catch(e){console.error('Falha na restauração/auditoria:',e.message);process.exitCode=1;}
 for(const sessao of sessoes)try{const r=await pedir('/auth/v1/logout?scope=local',{sessao,metodo:'POST',corpo:{}});assert.ok([200,204].includes(r.status)||[401,403].includes(r.status)&&['session_not_found','session_expired'].includes(r.dados?.error_code||r.dados?.code));}catch{console.error('Falha ao encerrar uma sessão do teste.');process.exitCode=1;}
 if(!process.exitCode)fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261120_administracao_local.json'),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker local',resultado:'aprovado',comando:'node testes/verificar-administracao-local.cjs',migracao:'20261120000100',sha256Migracao:createHash('sha256').update(fs.readFileSync(path.join(raiz,'supabase/migrations/20261120000100_administracao_e_reserva_pedidos.sql'))).digest('hex'),cenarios,chamadasDiretas:chamadas,auditorias,interface:resultadoInterface,dadosAnterioresPreservados:true,sessoesEncerradas:true,limites:['Sem migração/teste online, SMS, CAPTCHA ou pagamento.','Administrador C usa OTP fixo local; MFA/recuperação administrativos exigem etapa antes de produção.','Cancelamento/devolução têm teste próprio; esta execução verifica consulta/confirmação. Demais status e anexos privados continuam pendentes.','Dados já entregues a um administrador autorizado não podem ser apagados remotamente; revogação bloqueia novas operações.']},null,2)+'\n');
});
