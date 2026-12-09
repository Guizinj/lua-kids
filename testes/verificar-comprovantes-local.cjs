const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Comprovantes privados: chamadas diretas reais, concorrência, limites e navegador. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const aposLimpeza = process.argv.includes('--apos-limpeza');
const somenteInterface = process.argv.includes('--somente-interface');
const somenteApi = process.argv.includes('--somente-api');
assert.ok(!(somenteInterface && somenteApi), 'Escolha apenas uma camada para isolar.');
const rodada = randomUUID(), marcador = 'Teste comprovantes ' + rodada, modelo = 'teste-comprovante-' + rodada;
const tabelas = ['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes',
  'public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','public.comprovantes_pedidos',
  'privado.administradores','privado.reservas_pedidos','privado.cancelamentos_pedidos','privado.andamentos_pedidos','privado.operacoes_comprovantes'];
const sessoes = [], chamadas = [], cenarios = [], operacoes = [], pedidosCriados = [], bucket = 'comprovantes-despacho';
let ambiente, operador, antes, auditorias, interfaceResultado, cronColeta, sequencia, sequenciaPreservada = false;
const recuperacao=path.join(raiz,'.cache','recuperacao-comprovantes-'+rodada+'.json');
function guardarRecuperacao(){
  // Somente dados fictícios/estado anterior e IDs de sessão; nunca JWT, refresh token ou chave.
  const sessoesCriadas=sessoes.map(s=>({usuario:s.user.id,sessao:JSON.parse(Buffer.from(s.access_token.split('.')[1],'base64url')).session_id}));
  fs.writeFileSync(recuperacao+'.tmp',JSON.stringify({data:new Date().toISOString(),marcador,modelo,antes,cronColeta,sessoesCriadas},null,2));
  fs.renameSync(recuperacao+'.tmp',recuperacao);
}
const consulta = texto => JSON.parse(executarSqlLocal(texto,{somenteLeitura:true})).rows;
const alterar = texto => executarSqlLocal(`do $teste$ begin ${texto} end $teste$;`);
const capturar = () => Object.fromEntries(Object.entries(consulta('select jsonb_build_object(' + tabelas.map(t =>
  sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${t} r)`).join(',')+') as dados')[0].dados)
  .map(([t,rows])=>[t,rows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
const aprovado = texto => { cenarios.push(texto); console.log('OK: '+texto); };
const hash = b => createHash('sha256').update(b).digest('hex');
const foto = fs.readFileSync(path.join(raiz,'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg'));
async function pedir(rota,{sessao,metodo='GET',corpo,tipo='application/json',token,headers={}}={}) {
  const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,
    ...(sessao||token?{Authorization:'Bearer '+(token||sessao.access_token)}:{}), 'Content-Type':tipo,...headers},
    body:corpo===undefined?undefined:tipo==='application/json'?JSON.stringify(comCaptchaLocal(rota, corpo)):corpo,signal:AbortSignal.timeout(40000)});
  const bytes=Buffer.from(await r.arrayBuffer());let dados;try{dados=JSON.parse(bytes.toString());}catch{}
  chamadas.push({rota:rota.split('?')[0],metodo,perfil:token?'JWT adulterado':sessao?'ABC'[sessoes.indexOf(sessao)]:'visitante',status:r.status,codigo:dados?.code||null});
  return {status:r.status,dados,bytes,cache:r.headers.get('cache-control'),tipo:r.headers.get('content-type')};
}
const metadados = async(sessao,pedido)=> {
  const r=await pedir('/rest/v1/comprovantes_pedidos?pedido_id=eq.'+pedido.pedido_id,{sessao}); assert.equal(r.status,200);return r.dados;
};
const envelhecer = () => alterar(`update privado.operacoes_comprovantes set criado_em=clock_timestamp()-interval '2 days' where pedido_id in (select id from public.pedidos_clientes where observacoes=${sql(marcador)});`);
async function arquivo(sessao,pedido,{metodo='POST',id=randomUUID(),base,bytes=foto,tipo='image/jpeg'}={}) {
  if(metodo!=='GET')operacoes.push({id,pedido:pedido.pedido_id});
  return pedir('/functions/v1/comprovantes?'+new URLSearchParams({pedido:pedido.pedido_id,id,...(base?{base}:{})}),
    {sessao,metodo,...(metodo==='POST'?{corpo:bytes,tipo}:{})});
}
async function registrar(sessao) {
  const r=await pedir('/rest/v1/rpc/registrar_pedido',{sessao,metodo:'POST',corpo:{p_cliente_id:sessao.user.id,
    p_solicitacao_id:randomUUID(),p_itens:[{produto_id:modelo,quantidade_grades:2,preco_grade_centavos:12500,
      tamanhos:['2','4','6','8','10'],tipo_unidade:'peca',pecas_por_unidade:1}],
    p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Fictício',logradouro:'Rua teste',numero:'S/N',observacoes:marcador}}});
  assert.equal(r.status,200,JSON.stringify(r.dados));pedidosCriados.push(r.dados[0]);return r.dados[0];
}
async function confirmado(sessao) {
  const p=await registrar(sessao);const r=await pedir('/rest/v1/rpc/confirmar_pedido',{sessao:sessoes[2],metodo:'POST',corpo:{p_administrador_id:sessoes[2].user.id,p_pedido_id:p.pedido_id}});
  assert.equal(r.status,200,JSON.stringify(r.dados));return p;
}
(async()=>{
  ambiente=obterAmbienteLocal({privilegiado:true});operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});
  if(aposLimpeza){cronColeta=consulta("select jobid,active from cron.job where jobname='lua-kids-limpar-comprovantes'")[0];alterar(`perform cron.alter_job(${cronColeta.jobid},active:=false);`);}
  antes=capturar();
  sequencia=consulta('select last_value::text valor,is_called usada from public.pedidos_clientes_numero_seq')[0];
  guardarRecuperacao();
  for(const [i,phone] of ['+12025550101','+12025550102','+12025550103'].entries()) {
    assert.equal((await pedir('/auth/v1/otp',{metodo:'POST',corpo:{phone,channel:'sms'}})).status,200,'Limite local OTP; não elevar.');
    const r=await pedir('/auth/v1/verify',{metodo:'POST',corpo:{phone,token:['246810','135790','112233'][i],type:'sms'}});
    assert.equal(r.status,200);sessoes.push(r.dados);guardarRecuperacao();
  }
  const[a,b,c]=sessoes;
  alterar(sessoes.slice(0,2).map((s,i)=>`insert into public.perfis_clientes(id,nome) values(${sql(s.user.id)}::uuid,'Cliente comprovante ${i}') on conflict(id) do update set nome=excluded.nome;`).join('')+
    `insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado) values(${sql(modelo)},'Modelo teste comprovante','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,100,true);`);
  const p=await confirmado(a),pb=await confirmado(b),pendente=await registrar(a),ui=await confirmado(a);
  if(somenteInterface){
    interfaceResultado=await require('./apoio/comprovantes-interface.cjs')({sessoes,pedido:ui,modelo,foto:path.join(raiz,'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg'),aprovado});
    return;
  }
  let estoqueAntes=consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0];
  let pedidosAntes=consulta(`select * from public.pedidos_clientes where observacoes=${sql(marcador)} order by id`);
  for(const s of [undefined,a,b])assert.ok([401,403].includes((await arquivo(s,p)).status));
  assert.equal((await arquivo(c,pendente)).status,400);
  for(const s of [a,b,c]) {
    for(const metodo of ['POST','PATCH','DELETE'])assert.equal((await pedir('/rest/v1/comprovantes_pedidos?pedido_id=eq.'+p.pedido_id,{sessao:s,metodo,corpo:{pedido_id:p.pedido_id,id:randomUUID()}})).status,403);
    assert.equal((await pedir('/rest/v1/rpc/operar_comprovante',{sessao:s,metodo:'POST',corpo:{p_acao:'anexar',p_administrador_id:c.user.id,p_pedido_id:p.pedido_id,p_operacao_id:randomUUID()}})).status,403);
    assert.equal((await pedir('/rest/v1/rpc/limpar_comprovantes',{sessao:s,metodo:'POST',corpo:{}})).status,403);
    for(const metodo of ['GET','POST','PATCH','DELETE'])assert.ok([404,406].includes((await pedir('/rest/v1/operacoes_comprovantes',
      {sessao:s,metodo,headers:{'Accept-Profile':'privado','Content-Profile':'privado'},...(['POST','PATCH'].includes(metodo)?{corpo:{administrador_id:s.user.id}}:{})})).status));
  }
  const partes=a.access_token.split('.'),payload=JSON.parse(Buffer.from(partes[1],'base64url'));partes[1]=Buffer.from(JSON.stringify({...payload,role:'service_role'})).toString('base64url');
  assert.equal((await pedir('/functions/v1/comprovantes?pedido='+p.pedido_id+'&id='+randomUUID(),{token:partes.join('.'),metodo:'POST',corpo:foto,tipo:'image/jpeg'})).status,401);
  const usermeta=a.user.user_metadata||{};
  try{
    await pedir('/auth/v1/user',{sessao:a,metodo:'PUT',corpo:{data:{administrador:true,role:'admin'}}});
    const r=await pedir('/auth/v1/token?grant_type=refresh_token',{metodo:'POST',corpo:{refresh_token:a.refresh_token}});assert.equal(r.status,200);Object.assign(a,r.dados);
    assert.equal((await arquivo(a,p)).status,403);
  }finally{await pedir('/auth/v1/user',{sessao:a,metodo:'PUT',corpo:{data:{administrador:usermeta.administrador??null,role:usermeta.role??null}}});}
  aprovado('Visitante/A/B, JWT adulterado e metadados administrativos forjados recusados. Nem C escreve metadados, trilha ou chama funções privilegiadas diretamente.');
  envelhecer();
  const op=randomUUID();let r=await arquivo(c,p,{id:op});assert.equal(r.status,200,JSON.stringify(r.dados));
  const meta=(await metadados(a,p))[0];assert.equal(meta.id,op);assert.equal((await metadados(b,p)).length,0);assert.equal((await metadados(a,pb)).length,0);
  for(const s of [a,c]){r=await arquivo(s,p,{metodo:'GET',id:op});assert.equal(r.status,200,JSON.stringify(r.dados));assert.equal(r.tipo,'image/jpeg');assert.match(r.cache,/no-store/);assert.equal(hash(r.bytes),meta.sha256);assert.notEqual(hash(r.bytes),hash(foto));}
  for(const s of [undefined,b])assert.ok([401,404].includes((await arquivo(s,p,{metodo:'GET',id:op})).status));
  const caminho=meta.caminho;
  for(const s of [undefined,a,b,c]) {
    for(const rota of ['/storage/v1/object/public/'+bucket+'/'+caminho,'/storage/v1/object/authenticated/'+bucket+'/'+caminho])assert.notEqual((await pedir(rota,{sessao:s})).status,200);
    assert.notEqual((await pedir('/storage/v1/object/sign/'+bucket+'/'+caminho,{sessao:s,metodo:'POST',corpo:{expiresIn:60}})).status,200);
    const lista=await pedir('/storage/v1/object/list/'+bucket,{sessao:s,metodo:'POST',corpo:{prefix:p.pedido_id}});assert.ok(lista.status!==200||lista.dados.length===0);
    assert.notEqual((await pedir('/storage/v1/object/'+bucket+'/'+p.pedido_id+'/'+randomUUID()+'.jpg',{sessao:s,metodo:'POST',tipo:'image/jpeg',corpo:foto})).status,200);
    assert.notEqual((await pedir('/storage/v1/object/'+bucket+'/'+caminho,{sessao:s,metodo:'PUT',tipo:'image/jpeg',corpo:foto})).status,200);
    await pedir('/storage/v1/object/'+bucket,{sessao:s,metodo:'DELETE',corpo:{prefixes:[caminho]}});
    assert.notEqual((await pedir('/storage/v1/object/move',{sessao:s,metodo:'POST',corpo:{bucketId:bucket,sourceKey:caminho,destinationKey:'outro.jpg'}})).status,200);
  }
  assert.equal((await arquivo(a,p,{metodo:'GET',id:op})).status,200);
  assert.equal((await arquivo(c,p,{id:op})).status,200);assert.equal((await metadados(c,p))[0].id,op);
  assert.equal(consulta(`select count(*)::int n from privado.operacoes_comprovantes where id=${sql(op)}::uuid`)[0].n,1);
  aprovado('A/C leem cópia JPEG regravada e conferida por hash; visitante/B não. URL pública, download direto, listagem, link assinado e upload direto negados inclusive a C. Repetir a operação não duplica.');
  envelhecer();
  const {initializeImageMagick,ImageMagick,MagickFormat}=require('@imagemagick/magick-wasm');await initializeImageMagick(fs.readFileSync(path.join(raiz,'supabase/functions/comprovantes/magick.wasm')));
  for(const [formato,tipo] of [[MagickFormat.Png,'image/png'],[MagickFormat.WebP,'image/webp']]) {
    const bytes=ImageMagick.read(foto,MagickFormat.Jpeg,img=>img.write(formato,b=>Buffer.from(b)));
    const base=(await metadados(c,p))[0].id;r=await arquivo(c,p,{base,bytes,tipo});assert.equal(r.status,200,JSON.stringify(r.dados));
  }
  envelhecer();
  const base=(await metadados(c,p))[0].id;
  const larga=ImageMagick.read(foto,MagickFormat.Jpeg,img=>{img.extent(4097,10);return img.write(MagickFormat.Png,b=>Buffer.from(b));});
  for(const [bytes,tipo,status] of [[Buffer.from('<svg onload="alert(1)"/>'),'image/png',400],[Buffer.from([255,216,255,0,0]),'image/jpeg',400],
    [foto,'image/png',400],[Buffer.alloc(1048577),'image/jpeg',413],[Buffer.alloc(0),'image/jpeg',400],
    [Buffer.from('GIF89a'),'image/gif',400],[larga,'image/png',400]]) {
    // Não deixar cenários de formato esgotarem a cota que já inclui uso prévio do usuário.
    // Só os registros desta rodada têm seu tempo ajustado; limites e dados anteriores são preservados.
    envelhecer();r=await arquivo(c,p,{base,bytes,tipo});assert.equal(r.status,status,JSON.stringify(r.dados));assert.equal((await metadados(c,p))[0].id,base);
  }
  aprovado('JPG/PNG/WebP reais aceitos; SVG disfarçado, bytes corrompidos, MIME divergente, vazio, resolução excessiva e excesso de 1 MB recusados no servidor sem substituir o comprovante.');
  envelhecer();
  const disputa=await Promise.all(Array.from({length:6},()=>arquivo(c,p,{base})));
  assert.equal(disputa.filter(r=>r.status===200).length,1,JSON.stringify(disputa.map(r=>[r.status,r.dados])));assert.ok(disputa.every(r=>[200,400,409].includes(r.status)));
  let atual=(await metadados(c,p))[0];assert.notEqual(atual.id,base);assert.equal((await arquivo(a,p,{metodo:'GET',id:base})).status,404);
  assert.equal((await arquivo(c,p,{metodo:'DELETE',base})).status,400); // Não remover a versão substituída.
  envelhecer();
  const remover=randomUUID();assert.equal((await arquivo(c,p,{metodo:'DELETE',base:atual.id,id:remover})).status,200);
  assert.equal((await arquivo(c,p,{metodo:'DELETE',base:atual.id,id:remover})).status,200);
  assert.equal((await metadados(a,p)).length,0);assert.equal((await arquivo(a,p,{metodo:'GET',id:atual.id})).status,404);
  const trilha=consulta(`select * from privado.operacoes_comprovantes where pedido_id=${sql(p.pedido_id)}::uuid and estado='concluida'`);
  assert.ok(trilha.every(o=>o.administrador_id===c.user.id&&o.concluido_em));
  aprovado('Seis substituições concorrentes publicam uma versão; referência antiga não lê nem remove a nova. Remoção repetida é idempotente; autoria/data registradas.');
  envelhecer();
  // Limite testado com tentativas reais: imagens inválidas também consomem cota.
  const usoAnterior=consulta(`select count(*) filter(where criado_em>clock_timestamp()-interval '1 hour')::int hora,
    count(*) filter(where criado_em>clock_timestamp()-interval '1 day')::int dia from privado.operacoes_comprovantes where administrador_id=${sql(c.user.id)}::uuid`)[0];
  const disponiveis=Math.min(10-usoAnterior.hora,30-usoAnterior.dia);assert.ok(disponiveis>0,'Aguardar cota existente; não alterar uso anterior.');
  for(let i=0;i<disponiveis;i++)assert.equal((await arquivo(c,p,{bytes:Buffer.from('invalida')})).status,400);
  assert.equal((await arquivo(c,p)).status,429);envelhecer();
  const existentesDia=consulta(`select count(*)::int n from privado.operacoes_comprovantes where administrador_id=${sql(c.user.id)}::uuid and criado_em>clock_timestamp()-interval '1 day'`)[0].n;
  alterar(`insert into privado.operacoes_comprovantes(id,pedido_id,administrador_id,tipo,estado,criado_em,concluido_em)
    select extensions.gen_random_uuid(),${sql(p.pedido_id)}::uuid,${sql(c.user.id)}::uuid,'anexar','falhou',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '2 hours' from generate_series(1,${30-existentesDia});`);
  assert.equal((await arquivo(c,p)).status,429);envelhecer();
  aprovado('Banco limita a 10 operações/hora e 30/dia por administrador, contando tentativas inválidas; limites não foram elevados. Cota diária usa fixtures de tempo, não espera de um dia.');
  const nova=await arquivo(c,p);assert.equal(nova.status,200,JSON.stringify(nova.dados));atual=(await metadados(c,p))[0];
  alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
  assert.equal((await arquivo(c,p,{metodo:'GET',id:atual.id})).status,404);assert.equal((await arquivo(c,pb)).status,403);
  alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
  aprovado('Revogar administrador bloqueia leitura de pedido alheio e novos uploads com o mesmo JWT.');
  envelhecer();
  // Contratos internos do servidor: intervenção entre intenção, armazenamento e conclusão.
  const bytes=ImageMagick.read(foto,MagickFormat.Jpeg,img=>{img.strip();return img.write(MagickFormat.Jpeg,b=>Buffer.from(b));});
  const iniciarInterno=async pedido=>{
    const id=randomUUID(),params={p_acao:'anexar',p_administrador_id:c.user.id,p_pedido_id:pedido.pedido_id,p_operacao_id:id,p_versao_base:null};
    assert.ifError((await operador.rpc('operar_comprovante',params)).error);
    assert.ifError((await operador.storage.from(bucket).upload(pedido.pedido_id+'/'+id+'.jpg',bytes,{contentType:'image/jpeg',cacheControl:'0'})).error);
    return params;
  };
  const expirado=await iniciarInterno(pb);
  alterar(`update privado.operacoes_comprovantes set expira_em=clock_timestamp()-interval '1 second' where id=${sql(expirado.p_operacao_id)}::uuid;`);
  const coleta=await operador.rpc('limpar_comprovantes');assert.ifError(coleta.error);assert.ok(coleta.data.some(r=>r.id===expirado.p_operacao_id));
  assert.equal((await operador.rpc('operar_comprovante',{...expirado,p_acao:'concluir',p_tamanho:bytes.length,p_sha256:hash(bytes)})).error.code,'22023');
  assert.equal((await metadados(b,pb)).length,0);
  const cancelado=await iniciarInterno(pb);
  assert.equal((await pedir('/rest/v1/rpc/cancelar_pedido',{sessao:c,metodo:'POST',corpo:{p_administrador_id:c.user.id,p_pedido_id:pb.pedido_id,p_motivo:'Cancelamento da fixture de comprovante para testar publicação interrompida.'}})).status,200);
  assert.equal((await operador.rpc('operar_comprovante',{...cancelado,p_acao:'concluir',p_tamanho:bytes.length,p_sha256:hash(bytes)})).error.code,'22023');
  assert.ifError((await operador.rpc('operar_comprovante',{...cancelado,p_acao:'falhar'})).error);
  assert.equal((await metadados(b,pb)).length,0);
  const interrompido=await iniciarInterno(ui);
  alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
  assert.equal((await operador.rpc('operar_comprovante',{...interrompido,p_acao:'concluir',p_tamanho:bytes.length,p_sha256:hash(bytes)})).error.code,'42501');
  alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
  assert.ifError((await operador.rpc('operar_comprovante',{...interrompido,p_acao:'falhar'})).error);
  assert.equal((await metadados(a,ui)).length,0);
  aprovado('Intenção expirada coletada fica encerrada e não publica depois; cancelamento entre upload e conclusão também bloqueia a publicação. Contratos internos exercitados com operador local.');
  assert.deepEqual(consulta(`select * from public.pedidos_clientes where observacoes=${sql(marcador)} and id<>${sql(pb.pedido_id)}::uuid order by id`),pedidosAntes.filter(r=>r.id!==pb.pedido_id));
  assert.equal(consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0].estoque_grades,estoqueAntes.estoque_grades+2);
  estoqueAntes=consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0];
  pedidosAntes=consulta(`select * from public.pedidos_clientes where observacoes=${sql(marcador)} order by id`);
  envelhecer();
  if(!somenteApi)interfaceResultado=await require('./apoio/comprovantes-interface.cjs')({sessoes,pedido:ui,modelo,foto:path.join(raiz,'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg'),aprovado});
  assert.deepEqual(consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`)[0],estoqueAntes);
  assert.deepEqual(consulta(`select * from public.pedidos_clientes where observacoes=${sql(marcador)} order by id`),pedidosAntes);
  // Encerrar a sessão B; JWT ainda assinado não deve abrir arquivos pela função.
  assert.equal((await pedir('/auth/v1/logout?scope=local',{sessao:b,metodo:'POST',corpo:{}})).status,204);
  assert.equal((await arquivo(b,p,{metodo:'GET',id:atual.id})).status,401);
  aprovado('Comprovantes não alteram status, destino, preços, estoque ou pagamento. Função recusa JWT de sessão encerrada.');
})().catch(e=>{console.error('Falha nos comprovantes:',e.message);process.exitCode=1;}).finally(async()=>{
  try{if(antes){
    // Limpa exclusivamente os caminhos dos pedidos fictícios desta rodada, antes de apagar a trilha.
    const caminhos=consulta(`select pedido_id::text||'/'||id::text||'.jpg' caminho from privado.operacoes_comprovantes where pedido_id in(select id from public.pedidos_clientes where observacoes=${sql(marcador)}) and tipo='anexar'`).map(r=>r.caminho);
    if(caminhos.length)assert.ifError((await operador.storage.from(bucket).remove(caminhos)).error);
    alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};delete from public.produtos where id=${sql(modelo)};
      ${sessoes.slice(0,2).map(s=>`delete from public.perfis_clientes where id=${sql(s.user.id)}::uuid;`).join('')}
      ${antes['public.perfis_clientes'].filter(p=>sessoes.slice(0,2).some(s=>s.user.id===p.id)).map(p=>`insert into public.perfis_clientes select * from jsonb_populate_record(null::public.perfis_clientes,${sql(JSON.stringify(p))}::jsonb);`).join('')}
      ${antes['privado.administradores'].filter(p=>sessoes[2]?.user.id===p.usuario_id).map(p=>`update privado.administradores set ativo=${p.ativo} where usuario_id=${sql(p.usuario_id)}::uuid;`).join('')}`);
    assert.deepEqual(capturar(),antes,'Preservar todos os registros anteriores.');
    if (pedidosCriados.length) {
      const maior=Math.max(...pedidosCriados.map(p=>Number(p.codigo.slice(3))));
      if (Number(consulta('select last_value::text valor from public.pedidos_clientes_numero_seq')[0].valor)===maior) {
        alterar(`lock table public.pedidos_clientes in access exclusive mode;
          if (select last_value from public.pedidos_clientes_numero_seq)=${maior} then
            perform setval('public.pedidos_clientes_numero_seq',${sql(sequencia.valor)}::bigint,${sequencia.usada});
          else raise exception 'A numeração mudou; preserve o contador atual.'; end if;`);
        sequenciaPreservada=true;
      }
    }
    auditorias=Object.fromEntries(['comprovantes_pedidos','andamento_pedidos','cancelamento_pedidos','administracao_pedidos','pedidos_clientes','favoritos_clientes','catalogo','perfis_clientes','enderecos_clientes'].map(nome=>{
      const r=consulta(fs.readFileSync(path.join(raiz,'supabase/verificacoes/'+nome+'.sql'),'utf8'))[0];assert.ok(Object.values(r).every(v=>v===true),'Auditoria '+nome);return[nome,r];}));
    aprovado('Arquivos/fixtures removidos, dados anteriores preservados e nove auditorias aprovadas.');
  }}catch(e){console.error('Falha na restauração:',e.message);process.exitCode=1;}
  for(const s of sessoes)try{await pedir('/auth/v1/logout?scope=local',{sessao:s,metodo:'POST',corpo:{}});}catch{process.exitCode=1;}
  if(cronColeta)try{alterar(`perform cron.alter_job(${cronColeta.jobid},active:=${cronColeta.active});`);}catch{process.exitCode=1;}
  if(!process.exitCode){
    fs.unlinkSync(recuperacao);
    const arquivos=['supabase/migrations/20261121000000_criar_comprovantes_privados.sql','supabase/migrations/20261121000100_serializar_limpeza_comprovantes.sql','supabase/functions/comprovantes/index.js','supabase/functions/comprovantes/magick.wasm',
      'js/servicos/comprovantes-conta.js','js/servicos/autenticacao.js','js/servicos/pedidos-dados.js','js/servicos/administracao.js','js/servicos/pedidos-conta.js','js/paginas/pedidos.js','js/eventos.js','js/aplicacao.js','index.html',
      'testes/verificar-comprovantes-local.cjs','testes/apoio/comprovantes-interface.cjs','supabase/verificacoes/comprovantes_pedidos.sql'];
    if(aposLimpeza)arquivos.push('supabase/migrations/20261121000300_agendar_limpeza_comprovantes.sql','supabase/migrations/20261121000400_restringir_extensoes_da_coleta.sql','supabase/migrations/20261121000500_permitir_disparo_privado_da_coleta.sql','supabase/migrations/20261121000600_permitir_trabalhador_http_da_coleta.sql','supabase/functions/limpeza-comprovantes/index.js');
    fs.writeFileSync(path.join(raiz,'supabase/evidencias/'+(somenteInterface?'20261209_comprovantes_interface_local':somenteApi?'20261209_comprovantes_api_local':'20261121_comprovantes_'+(aposLimpeza?'apos_limpeza':'locais'))+'.json'),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker local',resultado:'aprovado',codigoSaida:0,somenteInterface,somenteApi,
      comando:'node testes/verificar-comprovantes-local.cjs'+(aposLimpeza?' --apos-limpeza':'')+(somenteInterface?' --somente-interface':'')+(somenteApi?' --somente-api':''),migracoes:['20261121000000','20261121000100',...(aposLimpeza?['20261121000300','20261121000400','20261121000500','20261121000600']:[])],sha256:Object.fromEntries(arquivos.map(f=>[f,hash(fs.readFileSync(path.join(raiz,f)))])),
      cenarios,chamadasDiretas:chamadas,auditorias,interface:interfaceResultado,dadosAnterioresPreservados:true,sessoesEncerradas:true,sequenciaPreservada,
      limites:['Sem aplicação/teste online, SMS, CAPTCHA ou pagamentos.',
        ...(somenteInterface?['Somente a interface real e suas chamadas ao serviço local; cenários da bateria direta de API não executados neste modo.']:[]),
        ...(somenteApi?['Somente a bateria direta de API; testes de navegador não executados neste modo e têm evidência separada.']:[]),
        ...(aposLimpeza?['Regressão dos comprovantes após limpeza. Realtime e agendamento/falhas da coleta têm relatórios próprios; Cron pausado nesta bateria para isolar as fixtures.']
          :['Sem Realtime entre aparelhos; recarga/foco consulta o banco.','Coleta de órfãos executada após operações; agendamento e recuperação de falhas prolongadas pendentes antes de produção.']),
        'Arquivo baixado pelo destinatário não pode ser recolhido; sessão/URL em memória são limpas na saída.','MFA/recuperação, HTTPS, restauração de backup e testes de carga/produção pendentes.']},null,2)+'\n');
  }
});
