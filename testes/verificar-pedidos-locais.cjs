const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Pedidos: criação validada, repetição, histórico e RLS pela API local e interface isolada. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));
const rodada = randomUUID(), marcador = 'Teste pedidos ' + rodada;
const modelos = ['peca', 'conjunto', 'rascunho'].map(tipo => 'teste-pedidos-' + tipo + '-' + rodada);
const sessoes = [], chamadas = [], cenarios = [], criados = new Set(), saidas = [];
const tabelasPreservadas = ['produtos','fotos_produtos','perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','itens_pedidos_clientes'];
let ambiente, operador, antes = {}, resultadoInterface, auditorias;
const copiar = valor => JSON.parse(JSON.stringify(valor));
const aprovado = texto => { cenarios.push(texto); console.log('OK: ' + texto); };
async function linhas(tabela) {
  if(['perfis_clientes','enderecos_clientes'].includes(tabela)) {
    const resultado=JSON.parse(executarSqlLocal(`select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) as dados from public.${tabela} r`,{somenteLeitura:true}));
    return resultado.rows[0].dados.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  const { data, error } = await operador.from(tabela).select('*'); assert.ifError(error);
  return data.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
}
async function requisitar(caminho, { metodo='GET', corpo, sessao, token }={}) {
  const r = await fetch(ambiente.url+caminho,{method:metodo,
    headers:{apikey:ambiente.chave,'Content-Type':'application/json',Prefer:'return=representation',
      ...(token||sessao?{Authorization:'Bearer '+(token||sessao.access_token)}:{})},
    body:corpo===undefined?undefined:JSON.stringify(comCaptchaLocal(caminho, corpo)),redirect:'error',signal:AbortSignal.timeout(20000)});
  const texto=await r.text(), dados=texto?JSON.parse(texto):null;
  if(caminho.startsWith('/rest/v1/')) chamadas.push({rota:caminho.split('?')[0],metodo,status:r.status,codigo:dados?.code||null,
    perfil:sessao?(sessao===sessoes[0]?'A':'B'):token?'JWT adulterado':'visitante'});
  return {status:r.status,dados};
}
const ler = async (sessao,tabela='pedidos_clientes',filtro='') => {
  const r=await requisitar('/rest/v1/'+tabela+'?select=*&'+filtro,{sessao});assert.equal(r.status,200);return r.dados;
};
const negar = r => {assert.ok([401,403].includes(r.status),'Recusa esperada, HTTP '+r.status+': '+JSON.stringify(r.dados));assert.equal(r.dados?.code,'42501');};
function corpo(sessao, conjunto=false) {
  return {p_cliente_id:sessao.user.id,p_solicitacao_id:randomUUID(),
    p_itens:[{produto_id:modelos[conjunto?1:0],quantidade_grades:2,preco_grade_centavos:conjunto?18000:12500,
      tamanhos:conjunto?['2','4','6','8','10','12']:['2','4','6','8','10'],tipo_unidade:conjunto?'conjunto':'peca',pecas_por_unidade:conjunto?2:1}],
    p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Centro fictício',logradouro:'Rua de teste',numero:'S/N',
      complemento:null,preferencia_transporte:'Transportador fictício',observacoes:marcador}};
}
async function registrar(sessao,dados) {
  const r=await requisitar('/rest/v1/rpc/registrar_pedido',{metodo:'POST',sessao,corpo:dados});
  if(r.status===200&&r.dados?.[0]?.pedido_id)criados.add(r.dados[0].pedido_id);
  return r;
}
function auditar(nome) {
  const r=JSON.parse(executarSqlLocal(fs.readFileSync(path.join(raiz,'supabase/verificacoes',nome+'.sql'),'utf8'),{somenteLeitura:true}));
  assert.equal(r.rows.length,1);assert.ok(Object.values(r.rows[0]).every(v=>v===true),'Auditoria '+nome);return r.rows[0];
}

(async()=>{
  ambiente=obterAmbienteLocal({privilegiado:true});
  operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});
  for(const tabela of tabelasPreservadas)antes[tabela]=await linhas(tabela);
  executarSqlLocal(`do $fixtures$ begin
    ${modelos.map((id,i)=>`insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado,tipo_unidade,pecas_por_unidade)
      values(${sql(id)},'Modelo fictício de teste','Vestidos','Tecido de teste',array['Única'],${i===1?"array['2','4','6','8','10','12']":"array['2','4','6','8','10']"},${i===1?3000:2500},10,${i<2},'${i===1?'conjunto':'peca'}',${i===1?2:1});`).join('\n')}
    ${modelos.map(id=>`insert into public.fotos_produtos(produto_id,ordem,caminho,texto_alternativo) values(${sql(id)},0,${sql(id+'/original.jpg')},'Foto fictícia de teste');`).join('\n')}
  end $fixtures$;`);
  for(const tabela of ['pedidos_clientes','itens_pedidos_clientes'])for(const metodo of ['GET','POST','PATCH','DELETE']) {
    const dados = tabela==='pedidos_clientes' ? (metodo==='POST'?{cliente_id:randomUUID()}:{status:'confirmado'})
      : (metodo==='POST'?{pedido_id:randomUUID(),produto_id:modelos[0]}:{quantidade_grades:999});
    const filtro=metodo==='POST'?'':'?'+(tabela==='pedidos_clientes'?'id':'pedido_id')+'=not.is.null';
    negar(await requisitar('/rest/v1/'+tabela+filtro,{metodo,corpo:['POST','PATCH'].includes(metodo)?dados:undefined}));
  }
  negar(await requisitar('/rest/v1/rpc/registrar_pedido',{metodo:'POST',corpo:{p_cliente_id:randomUUID(),p_solicitacao_id:randomUUID(),p_itens:[],p_entrega:{}}}));
  aprovado('Visitante sem leitura/escrita nas duas tabelas e sem execução da operação de registro.');
  for(const [i,telefone] of ['+12025550101','+12025550102'].entries()){
    let envio=await requisitar('/auth/v1/otp',{metodo:'POST',corpo:{phone:telefone,channel:'sms',create_user:true}});
    if(envio.status===429&&envio.dados?.code==='over_sms_send_rate_limit'){
      for(let n=0;n<7;n++){console.log('Aguardando intervalo de OTP local, sem elevar limites.');await pausa(10000);}
      envio=await requisitar('/auth/v1/otp',{metodo:'POST',corpo:{phone:telefone}});
    }
    assert.equal(envio.status,200,'Respeitar o intervalo/limite de OTP local.');
    const r=await requisitar('/auth/v1/verify',{metodo:'POST',corpo:{phone:telefone,token:i?'135790':'246810',type:'sms'}});
    assert.equal(r.status,200);sessoes.push(r.dados);
  }
  executarSqlLocal(`do $nomes$ begin ${sessoes.map((s,i)=>`insert into public.perfis_clientes(id,nome) values(${sql(s.user.id)}::uuid,'Cliente pedido ${i?'B':'A'}') on conflict(id) do update set nome=excluded.nome;`).join('\n')} end $nomes$;`);
  const a=sessoes[0],b=sessoes[1],base=corpo(a);
  const r=await registrar(a,base);assert.equal(r.status,200,JSON.stringify(r.dados));
  const pedido=(await ler(a,'pedidos_clientes','id=eq.'+r.dados[0].pedido_id))[0];
  assert.equal(pedido.subtotal_centavos,25000);assert.equal(pedido.unidades_total,10);assert.equal(pedido.grades_total,2);
  assert.equal(pedido.nome_cliente,'Cliente pedido A');assert.equal(pedido.telefone_cliente,'+12025550101');
  assert.equal(pedido.status,'aguardando');assert.equal(pedido.reservado,false);assert.equal(pedido.frete_centavos,0);
  assert.equal((await linhas('produtos')).find(p=>p.id===modelos[0]).estoque_grades,10);
  const itens=await ler(a,'itens_pedidos_clientes','pedido_id=eq.'+pedido.id);assert.equal(itens.length,1);assert.equal(itens[0].subtotal_centavos,25000);
  assert.equal(itens[0].foto_caminho,modelos[0]+'/original.jpg');
  aprovado('Pedido/itens criados juntos; nome/celular do servidor, R$250/10 unidades, aguardando sem reservar estoque.');
  const repeticoes=await Promise.all(Array.from({length:6},()=>registrar(a,copiar(base))));
  assert.ok(repeticoes.every(x=>x.status===200&&x.dados[0].pedido_id===pedido.id));
  assert.equal((await ler(a,'pedidos_clientes','solicitacao_id=eq.'+base.p_solicitacao_id)).length,1);
  const trocado=copiar(base);trocado.p_entrega.numero='12A';assert.equal((await registrar(a,trocado)).status,400);
  aprovado('Seis repetições concorrentes recuperam o mesmo pedido; mesma referência com conteúdo diferente é recusada.');
  const payloadB=corpo(b,true);payloadB.p_solicitacao_id=base.p_solicitacao_id;payloadB.p_entrega.cidade='Recife';
  const rb=await registrar(b,payloadB);assert.equal(rb.status,200);
  const pedidoB=(await ler(b,'pedidos_clientes','id=eq.'+rb.dados[0].pedido_id))[0];
  assert.equal(pedidoB.subtotal_centavos,36000);assert.equal(pedidoB.unidades_total,12);assert.equal(pedidoB.frete_centavos,null);
  const misto=corpo(a);misto.p_itens[0].quantidade_grades=1;const segundo=corpo(a,true).p_itens[0];segundo.quantidade_grades=1;misto.p_itens.push(segundo);
  const rm=await registrar(a,misto);assert.equal(rm.status,200);
  const pm=(await ler(a,'pedidos_clientes','id=eq.'+rm.dados[0].pedido_id))[0];assert.equal(pm.unidades_total,11);assert.equal(pm.subtotal_centavos,30500);
  aprovado('Conjunto conta uma unidade por tamanho: 12/R$360; sacola mista 11/R$305; frete externo fica desconhecido, sem somar zero.');
  for(const [sessao,alheio] of [[a,pedidoB],[b,pedido]]){
    assert.ok((await ler(sessao)).every(p=>p.cliente_id===sessao.user.id));
    assert.deepEqual(await ler(sessao,'pedidos_clientes','id=eq.'+alheio.id),[]);
    assert.deepEqual(await ler(sessao,'pedidos_clientes','codigo=eq.'+alheio.codigo),[]);
    assert.deepEqual(await ler(sessao,'itens_pedidos_clientes','pedido_id=eq.'+alheio.id),[]);
    for(const tabela of ['pedidos_clientes','itens_pedidos_clientes'])for(const metodo of ['POST','PATCH','DELETE']) {
      const dados=tabela==='pedidos_clientes'?{status:'confirmado',reservado:true,subtotal_centavos:1}:{quantidade_grades:999,preco_grade_centavos:1};
      const filtro=metodo==='POST'?'':'?'+(tabela==='pedidos_clientes'?'id':'pedido_id')+'=not.is.null';
      negar(await requisitar('/rest/v1/'+tabela+filtro,{metodo,sessao,corpo:metodo==='DELETE'?undefined:dados}));
    }
    const forjado=corpo(sessao);forjado.p_cliente_id=alheio.cliente_id;negar(await registrar(sessao,forjado));
  }
  aprovado('A/B não consultam pedido/código/itens alheios, não forjam dono e não escrevem preço/status/reserva diretamente.');
  const casos=[];
  for(const valor of [0,-1,1.5,'2',null,2147483648,11])casos.push(['quantidade '+JSON.stringify(valor),p=>{p.p_itens[0].quantidade_grades=valor;}]);
  for(const valor of [[],null,{},[null]])casos.push(['lista inválida',p=>{p.p_itens=valor;}]);
  casos.push(['mínimo de cinco',p=>{p.p_itens[0].quantidade_grades=1;}],['preço adulterado',p=>{p.p_itens[0].preco_grade_centavos=1;}],
    ['tamanhos adulterados',p=>{p.p_itens[0].tamanhos=['2','4'];}],['composição adulterada',p=>{p.p_itens[0].pecas_por_unidade=99;}],
    ['modelo repetido',p=>{p.p_itens.push(copiar(p.p_itens[0]));}],['rascunho',p=>{p.p_itens[0].produto_id=modelos[2];}],
    ['inexistente',p=>{p.p_itens[0].produto_id='modelo-inexistente';}],['campo de item forjado',p=>{p.p_itens[0].status='confirmado';}],
    ['frete forjado',p=>{p.p_entrega.frete_centavos=0;}],['nome forjado',p=>{p.p_entrega.nome_cliente='Outro';}],
    ['CEP inválido',p=>{p.p_entrega.cep='abc';}],['UF inválida',p=>{p.p_entrega.uf='XX';}],['cidade vazia',p=>{p.p_entrega.cidade='';}],
    ['bairro ausente',p=>{delete p.p_entrega.bairro;}],['número vazio',p=>{p.p_entrega.numero='';}],['observação longa',p=>{p.p_entrega.observacoes='a'.repeat(1001);}],
    ['destino inválido',p=>{p.p_entrega=null;}],['referência ausente',p=>{p.p_solicitacao_id=null;}],
    ['segundo item inválido',p=>{p.p_itens.push({...copiar(p.p_itens[0]),produto_id:'modelo-inexistente'});}]);
  const quantidadeAntes=(await linhas('pedidos_clientes')).length, itensAntes=(await linhas('itens_pedidos_clientes')).length;
  for(const [nome,mudar] of casos){const p=corpo(a);mudar(p);const falha=await registrar(a,p);assert.ok([400,403].includes(falha.status),nome+': '+JSON.stringify(falha));}
  const insuficiente=corpo(a,true);insuficiente.p_itens[0].quantidade_grades=1;assert.equal((await registrar(a,insuficiente)).status,400);
  assert.equal((await linhas('pedidos_clientes')).length,quantidadeAntes);assert.equal((await linhas('itens_pedidos_clientes')).length,itensAntes);
  const extra=corpo(a);extra.p_total_centavos=1;assert.equal((await registrar(a,extra)).status,404);
  aprovado(casos.length+2+' pedidos inválidos/forjados recusados sem cabeçalho ou itens parciais; duas roupas do conjunto não completam o mínimo.');
  const caruaruOutraUF=corpo(a);caruaruOutraUF.p_entrega.uf='SP';const ruf=await registrar(a,caruaruOutraUF);assert.equal(ruf.status,200);
  assert.equal((await ler(a,'pedidos_clientes','id=eq.'+ruf.dados[0].pedido_id))[0].frete_centavos,null);
  const metadados=a.user.user_metadata||{};
  try{
    assert.equal((await requisitar('/auth/v1/user',{metodo:'PUT',sessao:a,corpo:{data:{administrador:true,papel:'administrador'}}})).status,200);
    const renovada=await requisitar('/auth/v1/token?grant_type=refresh_token',{metodo:'POST',corpo:{refresh_token:a.refresh_token}});assert.equal(renovada.status,200);Object.assign(a,renovada.dados);
    assert.deepEqual(await ler(a,'pedidos_clientes','id=eq.'+pedidoB.id),[]);
    negar(await requisitar('/rest/v1/pedidos_clientes?id=eq.'+pedidoB.id,{metodo:'PATCH',sessao:a,corpo:{status:'confirmado'}}));
    const partes=a.access_token.split('.'),claims=JSON.parse(Buffer.from(partes[1],'base64url'));assert.equal(claims.user_metadata.administrador,true);
    partes[1]=Buffer.from(JSON.stringify({...claims,role:'service_role'})).toString('base64url');
    assert.equal((await requisitar('/rest/v1/pedidos_clientes',{token:partes.join('.')})).status,401);
  }finally{await requisitar('/auth/v1/user',{metodo:'PUT',sessao:a,corpo:{data:{administrador:metadados.administrador??null,papel:metadados.papel??null}}});}
  aprovado('Metadados administrativos em JWT renovado não concedem acesso; assinatura adulterada é recusada.');
  const historicoAntes=await ler(a,'pedidos_clientes','id=eq.'+pedido.id),itensHistoricos=await ler(a,'itens_pedidos_clientes','pedido_id=eq.'+pedido.id);
  executarSqlLocal(`do $historico$ begin update public.produtos set nome='Nome posterior',tecido='Outro tecido',cores=array['Azul'],tamanhos=array['P','M'],preco_peca_centavos=9999 where id=${sql(modelos[0])};
    update public.fotos_produtos set caminho=${sql(modelos[0]+'/posterior.jpg')} where produto_id=${sql(modelos[0])};
    update public.perfis_clientes set nome='Nome posterior da conta' where id=${sql(a.user.id)}::uuid;
    delete from public.produtos where id=${sql(modelos[0])}; end $historico$;`);
  assert.deepEqual(await ler(a,'pedidos_clientes','id=eq.'+pedido.id),historicoAntes);assert.deepEqual(await ler(a,'itens_pedidos_clientes','pedido_id=eq.'+pedido.id),itensHistoricos);
  aprovado('Preço, composição, foto, nome/contato e destino históricos não dependem de editar/excluir o catálogo ou editar a conta.');
  executarSqlLocal(`do $antes_interface$ begin delete from public.pedidos_clientes where id in (${[...criados].map(id=>sql(id)+'::uuid').join(',')});
    delete from public.produtos where id in (${modelos.map(sql).join(',')}); end $antes_interface$;`);
  criados.clear();
  if(!process.argv.includes('--somente-banco')) resultadoInterface=await require('./apoio/pedidos-interface.cjs')({ambiente,sessoes,marcador,ler,requisitar,aprovado});
})().catch(e=>{console.error('Falha nos pedidos locais:',e.message);process.exitCode=1;})
  .finally(async()=>{
    try{
      if(operador&&tabelasPreservadas.every(t=>Array.isArray(antes[t]))){
        const ids=sessoes.map(s=>s.user.id);
        executarSqlLocal(`do $limpeza$ begin
          delete from public.pedidos_clientes where ${criados.size?'id in ('+[...criados].map(id=>sql(id)+'::uuid').join(',')+') or ':''}observacoes=${sql(marcador)};
          delete from public.produtos where id in (${modelos.map(sql).join(',')});
          ${ids.length?`delete from public.enderecos_clientes where cliente_id in (${ids.map(id=>sql(id)+'::uuid').join(',')});
          delete from public.perfis_clientes where id in (${ids.map(id=>sql(id)+'::uuid').join(',')});`:''}
          ${['perfis_clientes','enderecos_clientes'].map(t=>antes[t].filter(r=>ids.includes(r.id||r.cliente_id)).map(r=>`insert into public.${t} select * from jsonb_populate_record(null::public.${t},${sql(JSON.stringify(r))}::jsonb);`).join('\n')).join('\n')}
        end $limpeza$;`);
        for(const t of tabelasPreservadas)assert.deepEqual(await linhas(t),antes[t],'Preservar '+t);
        aprovado('Fixtures/pedidos deste teste removidos; catálogo, fotos, contas, endereços, favoritos e pedidos anteriores preservados.');
        auditorias=Object.fromEntries(['pedidos_clientes','favoritos_clientes','catalogo','perfis_clientes','enderecos_clientes'].map(n=>[n,auditar(n)]));
        aprovado('Auditorias 17/15/14/13/13 aprovadas; versão da migração única.');
      }
    }catch(e){console.error('Falha na restauração/auditoria de pedidos:',e.message);process.exitCode=1;}
    for(const sessao of sessoes){try{
      const r=await requisitar('/auth/v1/logout?scope=local',{metodo:'POST',sessao,corpo:{}});
      const codigo=r.dados?.error_code||r.dados?.code||null;
      saidas.push({status:r.status,codigo});
      assert.ok([200,204].includes(r.status)||([401,403].includes(r.status)&&['session_not_found','session_expired'].includes(codigo)),JSON.stringify(saidas.at(-1)));
    }catch(e){console.error('Falha ao encerrar a sessão deste teste:',e.message);process.exitCode=1;}}
    if(!process.exitCode){const arquivo=process.argv.includes('--somente-banco')?'.cache/pedidos-banco.json':'supabase/evidencias/20261120_pedidos_locais.json';
      fs.writeFileSync(path.join(raiz,arquivo),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker local',resultado:'aprovado',
        comando:'node testes/verificar-pedidos-locais.cjs'+(process.argv.includes('--somente-banco')?' --somente-banco':''),migracao:'20261120000000',
        sha256Migracao:createHash('sha256').update(fs.readFileSync(path.join(raiz,'supabase/migrations/20261120000000_criar_pedidos_clientes.sql'))).digest('hex'),
        cenarios,chamadasDiretas:chamadas,auditorias,interface:resultadoInterface||'não executada nesta chamada',dadosAnterioresPreservados:true,sessoesDeTesteEncerradas:true,saidas,
        limites:['Sem aplicação online, SMS real, CAPTCHA, confirmação administrativa, reserva ou pagamento.','A disponibilidade é conferida na criação; pedidos aguardando não disputam/reservam estoque.','Somente a criação e leitura foram liberadas; status/anexos/administração seguem em etapas próprias.']},null,2)+'\n');}
  });
