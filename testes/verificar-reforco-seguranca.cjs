/** API real no Docker: tokens após saída, isolamento e quotas concorrentes. Nunca aceita destino online. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { obterAmbienteLocal, executarSqlLocal, literalSql: lit, raiz } = require('../ferramentas/apoio/supabase-local.cjs');
const { tokenCaptchaLocal } = require('./apoio/captcha-local.cjs');
const rodada = randomUUID(), modelo = 'teste-reforco-' + rodada;
const contas = [], aceitos = new Set(), cenarios = [];
const tabelas = ['produtos','fotos_produtos','perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','itens_pedidos_clientes','entregas_pedidos','comprovantes_pedidos'];
let ambiente, operador, antes, sinaisAntes, sequenciaAntes, preservado = false;
const sql = texto => executarSqlLocal(/^\s*select\b/i.test(texto) ? texto : 'do $reforco$ begin\n'+texto+'\nend; $reforco$;');
const ler = texto => JSON.parse(executarSqlLocal(texto, { somenteLeitura: true })).rows;
const ok = texto => { cenarios.push(texto); console.log('OK: ' + texto); };
const patrimonio = () => ler('select ' + tabelas.map((t,i) => `(select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) from public.${t} r) t${i}`).join(','))[0];
async function api(rota, conta, metodo = 'GET', corpo) {
  const r = await fetch(ambiente.url + rota, { method: metodo,
    headers: { apikey: ambiente.chave, 'Content-Type': 'application/json', Prefer: 'return=representation',
      ...(conta ? { Authorization: 'Bearer ' + conta.token } : {}) },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }), redirect: 'error', signal: AbortSignal.timeout(20000) });
  return { status: r.status, dados: await r.json() };
}
function pedido(conta) {
  return { p_cliente_id: conta.id, p_solicitacao_id: randomUUID(),
    p_itens: [{ produto_id: modelo, quantidade_grades: 2, preco_grade_centavos: 12500,
      tamanhos: ['2','4','6','8','10'], tipo_unidade: 'peca', pecas_por_unidade: 1 }],
    p_entrega: { cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Teste',logradouro:'Teste',numero:'S/N' } };
}
async function registrar(conta, corpo = pedido(conta)) {
  const r = await api('/rest/v1/rpc/registrar_pedido', conta, 'POST', corpo);
  if (r.status === 200) aceitos.add(r.dados[0].pedido_id);
  return r;
}
const negar = r => { assert.equal(r.status, 403); assert.equal(r.dados.code, '42501'); };
async function criarConta(indice) {
  const senha = 'Fixture-' + randomUUID() + '-123';
  const phone = '+120255501' + String(70 + indice);
  const criada = await operador.auth.admin.createUser({ phone, password: senha, phone_confirm: true });
  assert.ok(!criada.error, 'Número fictício exclusivo deve estar livre; nunca remover conta preexistente.');
  const conta = { id: criada.data.user.id };
  contas.push(conta);
  conta.cliente = createClient(ambiente.url, ambiente.chave, { auth:{persistSession:false,autoRefreshToken:false} });
  const entrada = await conta.cliente.auth.signInWithPassword({ phone, password: senha, options:{captchaToken:tokenCaptchaLocal} });
  assert.ok(!entrada.error, 'Login fictício local com CAPTCHA de teste.');
  conta.token = entrada.data.session.access_token;
  conta.sessao = JSON.parse(Buffer.from(conta.token.split('.')[1], 'base64url')).session_id;
  const perfil = await api('/rest/v1/perfis_clientes', conta, 'POST', {id:conta.id,nome:'Fixture de segurança'});
  assert.equal(perfil.status,201);
  return conta;
}
function semear(conta, quantidade, cancelado) {
  sql(`insert into public.pedidos_clientes(id,numero,cliente_id,solicitacao_id,dados_solicitacao,nome_cliente,telefone_cliente,
    cep,cidade,uf,bairro,logradouro,numero_endereco,entrega_tipo,frete_centavos,subtotal_centavos,unidades_total,grades_total,
    status,cancelado_em,criado_em) overriding system value
    select gen_random_uuid(),(select coalesce(max(numero),0)+1000000 from public.pedidos_clientes)+n,
    ${lit(conta.id)}::uuid,gen_random_uuid(),'{}','Fixture','+12025550170','55000001','Caruaru','PE','Teste','Teste','S/N','local',0,25000,10,2,
    '${cancelado?'cancelado':'aguardando'}',${cancelado?'now()':'null'},now()-interval '${cancelado?'1 hour':'2 days'}'
    from generate_series(1,${quantidade}) n;`);
}
(async () => {
  ambiente = obterAmbienteLocal({privilegiado:true});
  operador = createClient(ambiente.url, ambiente.chaveOperador, {auth:{persistSession:false,autoRefreshToken:false}});
  antes = patrimonio();
  sinaisAntes = ler('select usuario_id,sequencia::text,atualizado_em from public.atualizacoes_contas');
  sequenciaAntes = ler('select last_value::text,is_called from public.pedidos_clientes_numero_seq')[0];
  sql(`insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
    values(${lit(modelo)},'Fixture de segurança','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,100,true);`);
  const a = await criarConta(0), b = await criarConta(1), admin = await criarConta(2);
  sql(`insert into privado.administradores(usuario_id) values(${lit(admin.id)}::uuid);`);
  assert.equal((await api('/rest/v1/enderecos_clientes',a,'POST', {cliente_id:a.id,cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Teste',logradouro:'Teste',numero:'S/N'})).status,201);
  assert.equal((await api('/rest/v1/favoritos_clientes',a,'POST',{cliente_id:a.id,produto_id:modelo})).status,201);
  const original = pedido(a), primeira = await registrar(a, original), outro = await registrar(b);
  assert.equal(primeira.status,200); assert.equal(outro.status,200);
  const id = primeira.dados[0].pedido_id;
  assert.deepEqual((await api('/rest/v1/pedidos_clientes?id=eq.'+outro.dados[0].pedido_id,a)).dados,[]);
  assert.equal((await api('/rest/v1/rpc/confirmar_pedido',admin,'POST',{p_administrador_id:admin.id,p_pedido_id:id})).status,200);
  ok('Sessões válidas criam pedidos, endereço e favorito; cliente A não lê B e administrador confirma/reserva.');
  await admin.cliente.auth.signOut({scope:'local'});
  assert.equal((await api('/rest/v1/rpc/consultar_acesso_administrativo',admin,'POST',{})).dados,false);
  assert.deepEqual((await api('/rest/v1/pedidos_clientes',admin)).dados,[]);
  for (const [nome, corpo] of [
    ['confirmar_pedido',{p_administrador_id:admin.id,p_pedido_id:id}],
    ['avancar_pedido',{p_administrador_id:admin.id,p_pedido_id:id,p_status:'preparando'}],
    ['cancelar_pedido',{p_administrador_id:admin.id,p_pedido_id:id,p_motivo:'Teste'}],
    ['registrar_pagamento_pedido',{p_administrador_id:admin.id,p_pedido_id:id,p_operacao_id:randomUUID(),p_versao_base:randomUUID(),p_acao:'receber'}],
    ['salvar_entrega_pedido',{p_administrador_id:admin.id,p_pedido_id:id,p_dados:{},p_versao_base:null}],
  ]) negar(await api('/rest/v1/rpc/'+nome,admin,'POST',corpo));
  const intacto = ler(`select status,reservado from public.pedidos_clientes where id=${lit(id)}::uuid`)[0];
  assert.deepEqual(intacto,{status:'confirmado',reservado:true});
  ok('Token real copiado antes da saída não mantém leitura administrativa nem confirmação, pagamento, avanço, cancelamento ou edição de entrega.');
  sql(`update auth.sessions set not_after=now()-interval '1 second' where id=${lit(a.sessao)}::uuid;`);
  assert.deepEqual((await api('/rest/v1/perfis_clientes',a)).dados,[]);
  negar(await registrar(a));
  sql(`update auth.sessions set not_after=now()+interval '1 hour' where id=${lit(a.sessao)}::uuid;
    update auth.users set banned_until=now()+interval '1 hour' where id=${lit(a.id)}::uuid;`);
  assert.deepEqual((await api('/rest/v1/pedidos_clientes',a)).dados,[]);
  negar(await registrar(a));
  sql(`update auth.users set banned_until=null where id=${lit(a.id)}::uuid;`);
  ok('Sessão durável expirada e conta bloqueada recusam o mesmo JWT ainda assinado.');
  assert.equal((await registrar(a)).status,200); assert.equal((await registrar(a)).status,200);
  const concorrentes = await Promise.all(Array.from({length:4},()=>registrar(a)));
  assert.equal(concorrentes.filter(r=>r.status===200).length,2);
  assert.equal(concorrentes.filter(r=>r.status===429 && r.dados.code==='PT429').length,2);
  assert.equal((await registrar(a,original)).dados[0].pedido_id,id);
  ok('Quatro pedidos simultâneos disputam as duas vagas restantes: dois aceitos e dois barrados; repetir pedido aceito funciona na quota cheia.');
  const numeroAntes = ler('select last_value::text from public.pedidos_clientes_numero_seq')[0];
  assert.equal((await registrar(a)).status,429);
  assert.deepEqual(ler('select last_value::text from public.pedidos_clientes_numero_seq')[0],numeroAntes);
  sql(`update public.pedidos_clientes set criado_em=now()-interval '2 days' where cliente_id=${lit(a.id)}::uuid;`);
  semear(a,20,true);
  assert.equal((await registrar(a)).status,429);
  assert.equal((await registrar(a,original)).status,200);
  sql(`update public.pedidos_clientes set criado_em=now()-interval '2 days' where cliente_id=${lit(a.id)}::uuid;`);
  assert.equal((await registrar(a)).status,200);
  semear(a,5,false);
  assert.equal((await registrar(a)).status,429);
  ok('Limites de 24 horas e de 10 pedidos aguardando funcionam isoladamente; janela vencida libera novo envio e recusas não consomem numeração.');
  await a.cliente.auth.signOut({scope:'local'});
  for (const tabela of ['perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','itens_pedidos_clientes','entregas_pedidos','comprovantes_pedidos','atualizacoes_contas']) {
    const r = await api('/rest/v1/'+tabela,a);
    assert.equal(r.status,200); assert.deepEqual(r.dados,[]);
  }
  negar(await registrar(a,original));
  assert.deepEqual((await api('/rest/v1/perfis_clientes?id=eq.'+a.id,a,'PATCH',{nome:'Mudança indevida'})).dados,[]);
  negar(await api('/rest/v1/favoritos_clientes',a,'POST',{cliente_id:a.id,produto_id:modelo}));
  ok('Token real do cliente após saída perde oito leituras privadas, atualização do perfil, favorito e criação/repetição de pedido.');
})().catch(erro => { console.error(erro.message); process.exitCode=1; }).finally(async () => {
  if (!ambiente) return;
  try {
    for (const c of contas) if(c.cliente) await c.cliente.auth.signOut({scope:'local'});
    if(contas.length) {
      const ids = contas.map(c=>lit(c.id)+'::uuid').join(',');
      sql(`delete from public.pedidos_clientes where cliente_id in(${ids});
        delete from privado.administradores where usuario_id in(${ids});
        delete from public.atualizacoes_contas where usuario_id in(${ids});`);
      for(const c of contas) assert.ok(!(await operador.auth.admin.deleteUser(c.id)).error,'Remover apenas conta da rodada.');
    }
    sql(`delete from public.produtos where id=${lit(modelo)};`);
    assert.deepEqual(patrimonio(),antes,'Preservar todos os dados comerciais anteriores.');
    if(sinaisAntes.length) sql(`update public.atualizacoes_contas a set sequencia=r.sequencia::bigint,atualizado_em=r.atualizado_em
      from jsonb_to_recordset(${lit(JSON.stringify(sinaisAntes))}::jsonb) r(usuario_id uuid,sequencia text,atualizado_em timestamptz)
      where a.usuario_id=r.usuario_id;`);
    const atual = ler('select last_value::text,is_called from public.pedidos_clientes_numero_seq')[0];
    const esperado = BigInt(sequenciaAntes.last_value)+BigInt(aceitos.size)-(sequenciaAntes.is_called?0n:1n);
    assert.ok(aceitos.size===0 || BigInt(atual.last_value)===esperado,'Atividade simultânea: não restaurar sequência sem conferência.');
    if(aceitos.size) sql(`select setval('public.pedidos_clientes_numero_seq',${sequenciaAntes.last_value},${sequenciaAntes.is_called});`);
    preservado=true; ok('Fixtures removidas; contas, dados comerciais, sinais anteriores e sequência preservados.');
  } catch(erro) { console.error(erro.message); process.exitCode=1; }
  const migracao='supabase/migrations/20261209000000_reforcar_sessoes_e_limitar_pedidos.sql';
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261209_reforco_seguranca_local.json'),JSON.stringify({
    data:new Date().toISOString(),resultado:process.exitCode?'falhou':'aprovado',ambiente:'Docker local com JWTs reais de contas fictícias',
    cenarios,dadosAnterioresPreservados:preservado,escritasOnline:0,smsEnviados:0,
    sha256:{[migracao]:createHash('sha256').update(fs.readFileSync(path.join(raiz,migracao))).digest('hex')},
  },null,2)+'\n');
});
