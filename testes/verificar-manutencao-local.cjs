/** SQLs de manutencao testados somente no Docker da Lua Kids, sempre com ROLLBACK. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomUUID, createHash } = require('node:crypto');
const { obterAmbienteLocal, executarSqlLocal, literalSql } = require('../ferramentas/apoio/supabase-local.cjs');
const raiz = path.resolve(__dirname, '..');
const ler = n => fs.readFileSync(path.join(raiz, n), 'utf8');
const pasta = 'supabase/manutencao/';
const nomes = ['00_conferir_dados_de_teste.sql', '01_apagar_pedidos_de_teste.sql',
  '02_apagar_contas_de_teste.sql', '03_definir_administrador.sql'];
const scripts = nomes.map(n => ler(pasta + n));
const opcoesDocker = { cwd: raiz, windowsHide: true, encoding: 'utf8', timeout: 30000,
  stdio: ['pipe', 'pipe', 'pipe'] };
let bancoDocker;
// Apenas os limites da transacao externa sao substituidos. Blocos DO permanecem iguais.
function corpo(sql) {
  assert.equal((sql.match(/^begin;\s*$/gm) || []).length, 1);
  assert.equal((sql.match(/^commit;\s*$/gm) || []).length, 1);
  return sql.replace(/^(?:begin|commit);\s*$/gm, '');
}
function consultar(sql) { return JSON.parse(executarSqlLocal(sql, { somenteLeitura: true })).rows; }
function capturar() {
  const tabelas = consultar("select schemaname||'.'||tablename as nome from pg_tables where schemaname in ('public','privado') order by 1").map(r => r.nome);
  tabelas.push('auth.users', 'auth.sessions', 'auth.identities', 'storage.objects', 'storage.buckets');
  assert.ok(tabelas.every(n => /^[a-z_]+\.[a-z_]+$/.test(n)));
  return {
    dados: consultar('select ' + tabelas.map((t, i) => `(select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) from ${t} r) t${i}`).join(','))[0],
    sequencia: consultar('select last_value::text,is_called from public.pedidos_clientes_numero_seq')[0],
  };
}
function psql(sql, mensagemEsperada) {
  try {
    const saida = execFileSync('docker.exe', ['exec', '-i', bancoDocker, 'psql',
      '-U', 'postgres', '-d', 'postgres', '-X', '-v', 'ON_ERROR_STOP=1', '-At'], {
      ...opcoesDocker, input: sql,
    });
    assert.ok(!mensagemEsperada, 'SQL deveria ter sido bloqueado.');
    assert.ok(saida.includes('LUA_KIDS_MANUTENCAO_OK'), 'Confirmacao da simulacao ausente.');
  } catch (erro) {
    if (mensagemEsperada && String(erro.stderr || '').includes(mensagemEsperada)) return;
    // Nunca imprimir resultados com dados de contas, mesmo sendo o Docker local.
    throw new Error('Simulacao local nao concluida: ' + (String(erro.stderr || '').split('\n').find(l => l.startsWith('ERROR:')) || erro.message).slice(0, 400));
  }
}
obterAmbienteLocal();
assert.match(ler('supabase/config.toml'), /^project_id = "lua-kids-local"$/m);
const candidatos = execFileSync('docker.exe', ['ps', '--filter',
  'name=^/supabase-lua-kids-database-[a-f0-9]+$', '--format', '{{.ID}}'], opcoesDocker).trim().split(/\r?\n/);
assert.equal(candidatos.length, 1, 'Banco Docker da Lua Kids ambiguo.');
assert.match(candidatos[0], /^[a-f0-9]{12,64}$/);
bancoDocker = candidatos[0];
const etiquetas = JSON.parse(execFileSync('docker.exe', ['inspect', '--format', '{{json .Config.Labels}}', bancoDocker], opcoesDocker));
assert.equal(etiquetas['com.supabase.service'], 'database');
assert.match(etiquetas['com.docker.compose.project'], /^supabase-lua-kids-[a-f0-9]+$/);
// Confere a mesma instancia por dois transportes antes de qualquer escrita.
const identidadeSql = "select md5(extract(epoch from pg_postmaster_start_time())::text||':'||(select oid::text from pg_database where datname=current_database())) as identidade";
const identidadeCli = consultar(identidadeSql)[0].identidade;
const identidadeDocker = execFileSync('docker.exe', ['exec', '-i', bancoDocker, 'psql', '-U', 'postgres',
  '-d', 'postgres', '-X', '-v', 'ON_ERROR_STOP=1', '-At'], { ...opcoesDocker, input: identidadeSql + ';' }).trim();
assert.equal(identidadeDocker, identidadeCli, 'Docker difere do destino validado pela CLI local.');
const antes = capturar();
const cliente = randomUUID(), admin = randomUUID(), produto = 'teste-limpeza-' + randomUUID().replaceAll('-', '');
const uuidCliente = literalSql(cliente), uuidAdmin = literalSql(admin), idProduto = literalSql(produto);
const fim = "select 'LUA_KIDS_MANUTENCAO_OK'; rollback;";
const permissao = (id, ativo) => corpo(scripts[3])
  .replaceAll('COLE_O_ID_DA_CONTA_AQUI', id)
  .replace('v_tornar_administrador boolean := true;', `v_tornar_administrador boolean := ${ativo};`);
const contas = `
insert into auth.users(id,phone,created_at,updated_at) values
(${uuidCliente}::uuid,'1999${cliente.replaceAll('-', '').replace(/[a-f]/g, '1').slice(0, 10)}',now(),now()),
(${uuidAdmin}::uuid,'1998${admin.replaceAll('-', '').replace(/[a-f]/g, '2').slice(0, 10)}',now(),now());
insert into public.perfis_clientes(id,nome) values (${uuidCliente}::uuid,'Fixture manutencao'),(${uuidAdmin}::uuid,'Fixture manutencao ADM');
insert into auth.sessions(id,user_id,created_at,updated_at) values(gen_random_uuid(),${uuidCliente}::uuid,now(),now());
`;
const fixture = `
insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades)
values(${idProduto},'Fixture manutencao','Teste','Teste',array['Teste'],array['1','2','3','4','5','6','7','8','9','10'],1000,20);
insert into public.favoritos_clientes(cliente_id,produto_id) values(${uuidCliente}::uuid,${idProduto});
insert into public.enderecos_clientes(cliente_id,cep,cidade,uf,bairro,logradouro,numero)
values(${uuidCliente}::uuid,'50000000','Recife','PE','Teste','Rua Teste','1');
do $fixture$
declare
  v_status text; v_id uuid; v_arquivo uuid; v_numero bigint; v_quantidade integer;
  v_data timestamptz := clock_timestamp();
begin
  select least(-1,coalesce(min(numero),0)-10) into v_numero from public.pedidos_clientes;
  foreach v_status in array array['aguardando','confirmado','entregue','cancelado'] loop
    v_id := gen_random_uuid(); v_numero := v_numero - 1;
    v_quantidade := case v_status when 'entregue' then 2 when 'cancelado' then 4 else 1 end;
    insert into public.pedidos_clientes(id,numero,cliente_id,solicitacao_id,dados_solicitacao,nome_cliente,telefone_cliente,
      cep,cidade,uf,bairro,logradouro,numero_endereco,entrega_tipo,frete_centavos,subtotal_centavos,unidades_total,grades_total,
      status,reservado,confirmado_em,cancelado_em,preparando_em,enviado_em,entregue_em)
    overriding system value values(v_id,v_numero,${uuidCliente}::uuid,gen_random_uuid(),'{}','Fixture manutencao','+12025550199',
      '50000000','Recife','PE','Teste','Rua Teste','1','local',0,10000*v_quantidade,10*v_quantidade,v_quantidade,
      v_status,v_status in ('confirmado','entregue'),case when v_status <> 'aguardando' then v_data end,
      case when v_status = 'cancelado' then v_data end,case when v_status = 'entregue' then v_data end,
      case when v_status = 'entregue' then v_data end,case when v_status = 'entregue' then v_data end);
    insert into public.itens_pedidos_clientes(pedido_id,produto_id,nome,tecido,cores,tamanhos,tipo_unidade,pecas_por_unidade,
      premium,cor_unica,preco_grade_centavos,quantidade_grades)
    select v_id,id,nome,tecido,cores,tamanhos,tipo_unidade,pecas_por_unidade,premium,cor_unica,preco_grade_centavos,v_quantidade
      from public.produtos where id=${idProduto};
    if v_status <> 'aguardando' then
      insert into privado.reservas_pedidos(pedido_id,produto_id,quantidade_grades,administrador_id,criado_em,devolvido_em,devolvido_por)
      values(v_id,${idProduto},v_quantidade,${uuidAdmin}::uuid,v_data,
        case when v_status='cancelado' then v_data end,case when v_status='cancelado' then ${uuidAdmin}::uuid end);
    end if;
    if v_status = 'cancelado' then
      insert into privado.cancelamentos_pedidos values(v_id,${uuidAdmin}::uuid,v_data,true);
    end if;
    if v_status = 'entregue' then
      insert into privado.andamentos_pedidos values(v_id,'confirmado','preparando',${uuidAdmin}::uuid,v_data);
      insert into public.entregas_pedidos(pedido_id,tipo_transporte,versao,alterado_em) values(v_id,'local',gen_random_uuid(),v_data);
      insert into privado.alteracoes_entregas_pedidos values(gen_random_uuid(),v_id,${uuidAdmin}::uuid,null,'{}',v_data);
      insert into privado.alteracoes_pagamentos_pedidos values(v_id,gen_random_uuid(),${uuidAdmin}::uuid,'receber','',gen_random_uuid(),gen_random_uuid(),v_data,v_data);
      v_arquivo := gen_random_uuid();
      insert into public.comprovantes_pedidos values(v_id,v_arquivo,v_id::text||'/'||v_arquivo::text||'.jpg',10,repeat('0',64),v_data);
      insert into privado.operacoes_comprovantes(id,pedido_id,administrador_id,tipo,estado,concluido_em)
        values(v_arquivo,v_id,${uuidAdmin}::uuid,'anexar','concluida',v_data);
    end if;
  end loop;
end $fixture$;
select set_config('lua_kids.teste_sequencia',(select sequencia::text from public.atualizacoes_contas where usuario_id=${uuidCliente}::uuid),true);
`;
const conferirPedidos = `do $pedidos$
begin
  if (select estoque_grades from public.produtos where id=${idProduto}) <> 23 then raise exception 'Estoque devolvido incorretamente'; end if;
  if exists(select 1 from public.pedidos_clientes) or exists(select 1 from public.itens_pedidos_clientes)
    or exists(select 1 from privado.reservas_pedidos) or exists(select 1 from privado.cancelamentos_pedidos)
    or exists(select 1 from privado.andamentos_pedidos) or exists(select 1 from public.entregas_pedidos)
    or exists(select 1 from privado.alteracoes_entregas_pedidos) or exists(select 1 from privado.alteracoes_pagamentos_pedidos)
    or exists(select 1 from public.comprovantes_pedidos) or exists(select 1 from privado.operacoes_comprovantes)
    then raise exception 'Historico relacionado nao removido'; end if;
  if not exists(select 1 from public.atualizacoes_contas where usuario_id=${uuidCliente}::uuid
    and sequencia>current_setting('lua_kids.teste_sequencia')::bigint) then raise exception 'Aviso foi apagado ou zerado'; end if;
  if not exists(select 1 from public.pedidos_clientes_numero_seq where last_value=1 and not is_called) then raise exception 'Numeracao nao reiniciada'; end if;
end $pedidos$;`;
try {
  psql('begin read only;\n' + scripts[0] + '\n' + fim);
  psql("begin; insert into storage.objects(bucket_id,name) values('comprovantes-despacho','fixture-manutencao-" + randomUUID() + ".jpg');\n" + corpo(scripts[1]) + '\n' + fim, 'Primeiro apague as imagens');
  psql('begin;\n' + contas + permissao(admin, true) + permissao(cliente, true) + permissao(cliente, false) + `
    do $adm$ begin
      if not exists(select 1 from privado.administradores where usuario_id=${uuidAdmin}::uuid and ativo)
        or exists(select 1 from privado.administradores where usuario_id=${uuidCliente}::uuid and ativo)
        then raise exception 'Concessao/revogacao de ADM incorreta'; end if;
    end $adm$;\n` + fixture + corpo(scripts[1]) + conferirPedidos + corpo(scripts[1]) + conferirPedidos + corpo(scripts[2]) + `
    do $contas$ begin
      if exists(select 1 from auth.users) or exists(select 1 from auth.sessions) or exists(select 1 from auth.identities)
        or exists(select 1 from privado.administradores) or exists(select 1 from public.perfis_clientes)
        or exists(select 1 from public.enderecos_clientes) or exists(select 1 from public.favoritos_clientes)
        or exists(select 1 from public.atualizacoes_contas) then raise exception 'Contas ou dependencias restantes'; end if;
      if not exists(select 1 from public.produtos where id=${idProduto} and estoque_grades=23) then raise exception 'Produto removido'; end if;
    end $contas$;\n` + fim);
  psql('begin;\n' + contas + fixture + corpo(scripts[2]) + '\n' + fim, 'Apague primeiro os pedidos de teste');
  psql('begin;\n' + contas + `insert into storage.objects(bucket_id,name,owner_id) values('fotos-produtos','fixture-manutencao-${randomUUID()}.jpg',${uuidCliente});\n` + corpo(scripts[1]) + corpo(scripts[2]) + '\n' + fim, 'Uma conta ainda possui arquivos no Storage');
} finally {
  assert.deepEqual(capturar(), antes, 'O banco ou a sequencia local mudou apos os ROLLBACKs.');
}
const evidencia = {
  data: new Date().toISOString(), resultado: 'aprovado', ambiente: 'Docker local Lua Kids',
  transacoesRevertidas: true, dadosESequenciaAnterioresPreservados: true, acessoOnline: false,
  cenarios: ['Consulta somente leitura', 'Bloqueio enquanto existem imagens de comprovantes',
    'Concessao/revogacao de ADM apenas para a conta escolhida', 'Pedidos aguardando, confirmado, entregue e cancelado',
    'Devolucao do estoque sem repetir a devolucao de cancelamentos nem de segunda execucao',
    'Exclusao em cascata dos dez registros/tabelas de pedidos e historicos relacionados',
    'Avisos preservados/avancados e proximo pedido LK-1', 'Exclusao de contas, perfis, enderecos, favoritos, permissoes, sessoes e avisos',
    'Bloqueio da exclusao de contas enquanto existem pedidos ou arquivos de sua propriedade'],
  sha256: Object.fromEntries(nomes.map((n, i) => [pasta + n, createHash('sha256').update(scripts[i]).digest('hex')])),
  limites: ['Nao executa limpeza online, nao testa o painel do provedor e nao envia SMS.',
    'Fixtures de Storage sao somente metadados ficticios dentro da transacao revertida; nenhum arquivo real e apagado.',
    'Envios concorrentes e formatos de imagem nao sao testados nesta verificacao de manutencao.'],
};
fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261209_manutencao_teste_local.json'), JSON.stringify(evidencia, null, 2) + '\n');
console.log('OK: consulta, estoque, historicos, contas, ADM e bloqueios conferidos somente no Docker.');
console.log('OK: transacoes revertidas; dados anteriores e numeracao local preservados. Nenhum acesso online.');
