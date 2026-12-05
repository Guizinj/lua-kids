const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Andamento real no Docker: autorização, sequência, concorrência e interface. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const rodada = randomUUID(), marcador = 'Teste andamento ' + rodada;
const modelos = ['a', 'b'].map(letra => 'teste-andamento-' + rodada + '-' + letra), foto = modelos[0] + '/original.jpg';
const sessoes = [], chamadas = [], cenarios = [], pausa = ms => new Promise(resolve => setTimeout(resolve, ms));
const pagar = require('./apoio/pagamento-local.cjs');
const etapas = ['preparando', 'enviado', 'entregue'];
const tabelas = ['public.produtos', 'public.fotos_produtos', 'public.pedidos_clientes', 'public.itens_pedidos_clientes',
  'public.perfis_clientes', 'public.enderecos_clientes', 'public.favoritos_clientes', 'privado.administradores',
  'privado.reservas_pedidos', 'privado.cancelamentos_pedidos', 'privado.andamentos_pedidos'];
let ambiente, operador, antes, resultadoInterface, auditorias, fotoEnviada = false;
const aprovado = texto => { cenarios.push(texto); console.log('OK: ' + texto); };
const consulta = texto => JSON.parse(executarSqlLocal(texto, { somenteLeitura: true })).rows;
const alterar = texto => executarSqlLocal(`do $teste$ begin ${texto} end $teste$;`);
const capturar = () => Object.fromEntries(Object.entries(consulta('select jsonb_build_object(' + tabelas.map(tabela =>
  sql(tabela) + `,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${tabela} r)`).join(',') + ') as dados')[0].dados)
  .map(([tabela, registros]) => [tabela, registros.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
async function pedir(rota, { sessao, metodo = 'GET', corpo, headers = {}, token } = {}) {
  const resposta = await fetch(ambiente.url + rota, { method: metodo, headers: { apikey: ambiente.chave,
    'Content-Type': 'application/json', Prefer: 'return=representation',
    ...(sessao || token ? { Authorization: 'Bearer ' + (token || sessao.access_token) } : {}), ...headers },
    body: corpo === undefined ? undefined : JSON.stringify(comCaptchaLocal(rota, corpo)), signal: AbortSignal.timeout(20000) });
  const texto = await resposta.text(), dados = texto ? JSON.parse(texto) : null;
  if (rota.startsWith('/rest/')) chamadas.push({ rota: rota.split('?')[0], metodo,
    perfil: token ? 'JWT adulterado' : sessao ? 'ABC'[sessoes.indexOf(sessao)] : 'visitante', status: resposta.status, codigo: dados?.code || null });
  return { status: resposta.status, dados };
}
const operar = (funcao, sessao, pedido, extras = {}, administrador = sessao?.user.id) => pedir('/rest/v1/rpc/' + funcao,
  { sessao, metodo: 'POST', corpo: { p_administrador_id: administrador || randomUUID(), p_pedido_id: pedido.pedido_id, ...extras } });
const confirmar = (sessao, pedido) => operar('confirmar_pedido', sessao, pedido);
const cancelar = (sessao, pedido) => operar('cancelar_pedido', sessao, pedido, { p_motivo: 'Cancelamento de teste local' });
const avancar = (sessao, pedido, status, administrador) => operar('avancar_pedido', sessao, pedido, { p_status: status }, administrador);
async function ler(sessao, pedido) {
  const resposta = await pedir('/rest/v1/pedidos_clientes?select=*&id=eq.' + pedido.pedido_id, { sessao });
  assert.equal(resposta.status, 200); return resposta.dados;
}
const estoque = () => consulta(`select estoque_grades from public.produtos where id in (${modelos.map(sql).join(',')}) order by id`).map(r => r.estoque_grades);
const registros = (tabela, pedido) => consulta(`select * from ${tabela} where pedido_id=${sql(pedido.pedido_id)}::uuid order by to_jsonb(${tabela.split('.')[1]})::text`);
const reserva = pedido => registros('privado.reservas_pedidos', pedido);
const trilha = pedido => registros('privado.andamentos_pedidos', pedido);
const historico = pedido => {
  const { status, preparando_em, enviado_em, entregue_em, ...restante } = pedido; return restante;
};
async function registrar(sessao, composicao = [[0, 2]]) {
  const resposta = await pedir('/rest/v1/rpc/registrar_pedido', { sessao, metodo: 'POST', corpo: {
    p_cliente_id: sessao.user.id, p_solicitacao_id: randomUUID(), p_itens: composicao.map(([indice, quantidade]) => ({
      produto_id: modelos[indice], quantidade_grades: quantidade, preco_grade_centavos: 12500,
      tamanhos: ['2', '4', '6', '8', '10'], tipo_unidade: 'peca', pecas_por_unidade: 1 })),
    p_entrega: { cep: '55000001', cidade: 'Caruaru', uf: 'PE', bairro: 'Bairro fictício', logradouro: 'Rua fictícia',
      numero: 'S/N', observacoes: marcador } } });
  assert.equal(resposta.status, 200, JSON.stringify(resposta.dados)); return resposta.dados[0];
}
async function confirmarNovo(sessao) {
  const pedido = await registrar(sessao); assert.equal((await confirmar(sessoes[2], pedido)).status, 200); await pagar(sessoes[2], pedido.pedido_id); return pedido;
}
(async () => {
  ambiente = obterAmbienteLocal({ privilegiado: true });
  operador = createClient(ambiente.url, ambiente.chaveOperador, { auth: { persistSession: false, autoRefreshToken: false } });
  antes = capturar();
  for (const [indice, phone] of ['+12025550101', '+12025550102', '+12025550103'].entries()) {
    let resposta = await pedir('/auth/v1/otp', { metodo: 'POST', corpo: { phone, channel: 'sms' } });
    if (resposta.status === 429 && (resposta.dados?.error_code || resposta.dados?.code) === 'over_sms_send_rate_limit') {
      console.log('Aguardando intervalo local de OTP, sem elevar limites.');
      for (let vez = 0; vez < 7; vez++) await pausa(10000);
      resposta = await pedir('/auth/v1/otp', { metodo: 'POST', corpo: { phone, channel: 'sms' } });
    }
    assert.equal(resposta.status, 200, 'Intervalo/limite local de OTP.');
    resposta = await pedir('/auth/v1/verify', { metodo: 'POST', corpo: { phone, token: ['246810', '135790', '112233'][indice], type: 'sms' } });
    assert.equal(resposta.status, 200); sessoes.push(resposta.dados);
  }
  const [a, b, c] = sessoes;
  alterar(sessoes.slice(0, 2).map((sessao, indice) => `insert into public.perfis_clientes(id,nome)
    values(${sql(sessao.user.id)}::uuid,'Cliente andamento ${indice ? 'B' : 'A'}') on conflict(id) do update set nome=excluded.nome;`).join('') +
    modelos.map(id => `insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
      values(${sql(id)},'Modelo fictício de andamento','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,200,true);`).join(''));
  const upload = await operador.storage.from('fotos-produtos').upload(foto,
    fs.readFileSync(path.join(raiz, 'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg')), { contentType: 'image/jpeg' });
  assert.ifError(upload.error); fotoEnviada = true;
  alterar(`insert into public.fotos_produtos(produto_id,ordem,caminho,texto_alternativo) values(${sql(modelos[0])},0,${sql(foto)},'Foto de teste');`);
  const pendente = await registrar(a), pedido = await confirmarNovo(a), deB = await confirmarNovo(b);
  for (const status of etapas) {
    assert.ok([401, 403].includes((await avancar(undefined, pedido, status, c.user.id)).status));
    for (const sessao of [a, b]) {
      assert.equal((await avancar(sessao, pedido, status)).status, 403);
      assert.equal((await avancar(sessao, deB, status, c.user.id)).status, 403);
    }
    assert.equal((await avancar(c, pedido, status, a.user.id)).status, 403);
    assert.equal((await avancar(c, pendente, status)).status, 400);
  }
  for (const sessao of sessoes) {
    assert.equal((await pedir('/rest/v1/pedidos_clientes?id=eq.' + pedido.pedido_id, { sessao, metodo: 'PATCH',
      corpo: { status: 'entregue', preparando_em: new Date().toISOString(), enviado_em: new Date().toISOString(), entregue_em: new Date().toISOString() } })).status, 403);
    assert.equal((await pedir('/rest/v1/produtos?id=eq.' + modelos[0], { sessao, metodo: 'PATCH', corpo: { estoque_grades: 999 } })).status, 403);
    for (const metodo of ['GET', 'POST', 'PATCH', 'DELETE']) {
      const resposta = await pedir('/rest/v1/andamentos_pedidos?pedido_id=eq.' + pedido.pedido_id, { sessao, metodo,
        headers: { 'Accept-Profile': 'privado', 'Content-Profile': 'privado' },
        corpo: ['POST', 'PATCH'].includes(metodo) ? { administrador_id: sessao.user.id, status: 'entregue' } : undefined });
      assert.ok([404, 406].includes(resposta.status));
    }
  }
  aprovado('Visitante/A/B, dono administrativo forjado e escrita direta negados; nem C edita status/datas/estoque ou trilha privada diretamente.');
  const metadados = a.user.user_metadata || {};
  try {
    assert.equal((await pedir('/auth/v1/user', { sessao: a, metodo: 'PUT', corpo: { data: { administrador: true, role: 'admin' } } })).status, 200);
    const renovacao = await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: a.refresh_token } });
    assert.equal(renovacao.status, 200); Object.assign(a, renovacao.dados);
    assert.equal((await avancar(a, pedido, 'preparando')).status, 403);
    const partes = a.access_token.split('.'), dados = JSON.parse(Buffer.from(partes[1], 'base64url'));
    partes[1] = Buffer.from(JSON.stringify({ ...dados, role: 'service_role' })).toString('base64url');
    assert.equal((await pedir('/rest/v1/rpc/avancar_pedido', { metodo: 'POST', token: partes.join('.'),
      corpo: { p_administrador_id: c.user.id, p_pedido_id: pedido.pedido_id, p_status: 'preparando' } })).status, 401);
  } finally { await pedir('/auth/v1/user', { sessao: a, metodo: 'PUT', corpo: { data: { administrador: metadados.administrador ?? null, role: metadados.role ?? null } } }); }
  aprovado('Metadados em JWT renovado não promovem cliente; assinatura adulterada é recusada.');
  for (const status of [null, '', 'confirmado', 'cancelado', 'aguardando', 'ENVIADO', ' enviado ', 'outro'])
    assert.equal((await avancar(c, pedido, status)).status, 400);
  assert.equal((await avancar(c, { pedido_id: randomUUID() }, 'preparando')).status, 400);
  assert.equal((await avancar(c, pedido, 'enviado')).status, 400);
  assert.equal((await avancar(c, pedido, 'entregue')).status, 400);
  const original = (await ler(a, pedido))[0], itens = registros('public.itens_pedidos_clientes', pedido), reservas = reserva(pedido), quantidade = estoque();
  for (const [indice, status] of etapas.entries()) {
    const respostas = await Promise.all(Array.from({ length: 6 }, () => avancar(c, pedido, status)));
    assert.ok(respostas.every(r => r.status === 200 && r.dados[0].status === status), JSON.stringify(respostas));
    assert.ok(respostas.every(r => r.dados[0].alterado_em === respostas[0].dados[0].alterado_em));
    const atual = (await ler(a, pedido))[0];
    assert.equal(atual.status, status); assert.equal(trilha(pedido).length, indice + 1);
    const evento = trilha(pedido).find(r => r.status === status);
    assert.equal(evento.administrador_id, c.user.id); assert.equal(Date.parse(evento.criado_em), Date.parse(atual[status + '_em']));
    assert.deepEqual(historico(atual), historico(original)); assert.deepEqual(registros('public.itens_pedidos_clientes', pedido), itens);
    assert.deepEqual(reserva(pedido), reservas); assert.deepEqual(estoque(), quantidade);
    for (const anterior of etapas.slice(0, indice)) assert.equal((await avancar(c, pedido, anterior)).status, 400);
  }
  const concluido = (await ler(a, pedido))[0];
  assert.ok(['confirmado_em', 'preparando_em', 'enviado_em', 'entregue_em'].every((campo, indice, campos) =>
    !indice || Date.parse(concluido[campo]) >= Date.parse(concluido[campos[indice - 1]])));
  assert.equal((await cancelar(c, pedido)).status, 400); assert.equal((await confirmar(c, pedido)).status, 400);
  assert.equal((await ler(b, pedido)).length, 0); assert.equal((await ler(a, deB)).length, 0);
  aprovado('Sequência obrigatória; seis chamadas por etapa geram um evento/data. Entregue é final e não cancela. Preços, itens, destino e reserva preservados, sem novo desconto de estoque; A/B isolados.');
  const preparado = await confirmarNovo(a); const antesCancelar = estoque();
  assert.equal((await avancar(c, preparado, 'preparando')).status, 200); assert.equal((await cancelar(c, preparado)).status, 200);
  assert.equal(trilha(preparado).length, 1); assert.equal((await avancar(c, preparado, 'enviado')).status, 400);
  assert.equal((await avancar(c, preparado, 'preparando')).status, 400); assert.equal((await cancelar(c, preparado)).status, 200);
  assert.deepEqual(estoque(), [antesCancelar[0] + 2, antesCancelar[1]]);
  aprovado('Cancelar em preparação mantém o evento histórico e devolve só a reserva, uma vez; pedido cancelado não avança.');
  for (let vez = 0; vez < 6; vez++) {
    const disputa = await confirmarNovo(a); const antesDisputa = estoque();
    if (vez < 4) assert.equal((await avancar(c, disputa, 'preparando')).status, 200);
    const destino = vez < 4 ? 'enviado' : 'preparando';
    const tarefas = [() => avancar(c, disputa, destino), () => cancelar(c, disputa)];
    if (vez % 2) tarefas.reverse(); const respostas = await Promise.all(tarefas.map(tarefa => tarefa()));
    assert.ok(respostas.every(r => [200, 400].includes(r.status)));
    const atual = (await ler(a, disputa))[0]; assert.ok(['cancelado', 'enviado'].includes(atual.status));
    assert.deepEqual(estoque(), [antesDisputa[0] + (atual.status === 'cancelado' ? 2 : 0), antesDisputa[1]]);
    assert.equal(atual.reservado, atual.status === 'enviado');
    assert.equal(trilha(disputa).filter(e => e.status === 'enviado').length, atual.status === 'enviado' ? 1 : 0);
    assert.equal(registros('privado.cancelamentos_pedidos', disputa).length, atual.status === 'cancelado' ? 1 : 0);
  }
  aprovado('Seis disputas avanço/cancelamento serializam o pedido: envio ou devolução, sem cancelamento de enviado, estoque parcial ou evento duplicado.');
  const inconsistente = await confirmarNovo(a), registro = reserva(inconsistente)[0], estoqueAntesErro = estoque();
  const recusar = async () => {
    assert.equal((await avancar(c, inconsistente, 'preparando')).status, 400);
    assert.equal((await ler(a, inconsistente))[0].status, 'confirmado'); assert.equal(trilha(inconsistente).length, 0);
    assert.deepEqual(estoque(), estoqueAntesErro);
  };
  alterar(`delete from privado.reservas_pedidos where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`); await recusar();
  alterar(`insert into privado.reservas_pedidos select * from jsonb_populate_record(null::privado.reservas_pedidos,${sql(JSON.stringify(registro))}::jsonb);`);
  alterar(`update privado.reservas_pedidos set quantidade_grades=1 where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`); await recusar();
  alterar(`update privado.reservas_pedidos set quantidade_grades=2,devolvido_em=clock_timestamp(),devolvido_por=${sql(c.user.id)}::uuid where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`); await recusar();
  alterar(`update privado.reservas_pedidos set devolvido_em=null,devolvido_por=null where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`);
  assert.equal((await avancar(c, inconsistente, 'preparando')).status, 200);
  const evento = trilha(inconsistente)[0];
  alterar(`delete from privado.andamentos_pedidos where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`);
  assert.equal((await avancar(c, inconsistente, 'enviado')).status, 400); assert.equal(trilha(inconsistente).length, 0);
  alterar(`insert into privado.andamentos_pedidos select * from jsonb_populate_record(null::privado.andamentos_pedidos,${sql(JSON.stringify(evento))}::jsonb);
    update privado.andamentos_pedidos set criado_em=criado_em+interval '1 second' where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`);
  assert.equal((await avancar(c, inconsistente, 'enviado')).status, 400);
  alterar(`update privado.andamentos_pedidos set criado_em=${sql(evento.criado_em)}::timestamptz where pedido_id=${sql(inconsistente.pedido_id)}::uuid;`);
  assert.equal((await avancar(c, inconsistente, 'enviado')).status, 200); assert.deepEqual(estoque(), estoqueAntesErro);
  aprovado('Reserva ausente/divergente/devolvida e trilha ausente/divergente recusam avanço sem alterar estoque ou registrar etapa parcial.');
  alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
  assert.equal((await avancar(c, deB, 'preparando')).status, 403); assert.equal((await ler(c, deB)).length, 0);
  alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
  aprovado('Revogação impede leitura/avanço com o mesmo JWT.');
  const pedidosInterface = [];
  for (let indice = 0; indice < 5; indice++) pedidosInterface.push(indice === 4 ? await registrar(a) : await confirmarNovo(indice === 1 ? b : a));
  const estoqueAntesInterface = estoque();
  resultadoInterface = await require('./apoio/andamento-interface.cjs')({ sessoes, pedidos: pedidosInterface, modelo: modelos[0], avancar, cancelar, ler, aprovado });
  assert.deepEqual(estoque(), estoqueAntesInterface); // A última confirmação e seu cancelamento se compensam.
  assert.equal((await ler(a, pedidosInterface[4]))[0].status, 'cancelado');
  assert.equal(registros('privado.cancelamentos_pedidos', pedidosInterface[4]).length, 1);
})().catch(erro => { console.error('Falha no andamento:', erro.message); process.exitCode = 1; }).finally(async () => {
  try {
    if (antes) {
      alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};
        delete from public.produtos where id in (${modelos.map(sql).join(',')});
        ${sessoes.slice(0, 2).map(sessao => `delete from public.perfis_clientes where id=${sql(sessao.user.id)}::uuid;`).join('')}
        ${antes['public.perfis_clientes'].filter(p => sessoes.slice(0, 2).some(s => s.user.id === p.id)).map(p =>
          `insert into public.perfis_clientes select * from jsonb_populate_record(null::public.perfis_clientes,${sql(JSON.stringify(p))}::jsonb);`).join('')}
        ${antes['privado.administradores'].filter(p => sessoes[2]?.user.id === p.usuario_id).map(p =>
          `update privado.administradores set ativo=${p.ativo} where usuario_id=${sql(p.usuario_id)}::uuid;`).join('')}`);
      if (fotoEnviada) { const resposta = await operador.storage.from('fotos-produtos').remove([foto]); assert.ifError(resposta.error); }
      assert.deepEqual(capturar(), antes, 'Preservar dados anteriores, inclusive trilhas privadas.');
      auditorias = Object.fromEntries(['andamento_pedidos', 'cancelamento_pedidos', 'administracao_pedidos', 'pedidos_clientes',
        'favoritos_clientes', 'catalogo', 'perfis_clientes', 'enderecos_clientes'].map(nome => {
        const resultado = consulta(fs.readFileSync(path.join(raiz, 'supabase/verificacoes/' + nome + '.sql'), 'utf8'))[0];
        assert.ok(Object.values(resultado).every(valor => valor === true), 'Auditoria ' + nome); return [nome, resultado];
      }));
      aprovado('Fixtures/foto removidas, dados anteriores preservados e oito auditorias aprovadas.');
    }
  } catch (erro) { console.error('Falha na restauração/auditoria:', erro.message); process.exitCode = 1; }
  for (const sessao of sessoes) try {
    const resposta = await pedir('/auth/v1/logout?scope=local', { sessao, metodo: 'POST', corpo: {} });
    assert.ok([200, 204].includes(resposta.status) || [401, 403].includes(resposta.status) &&
      ['session_not_found', 'session_expired'].includes(resposta.dados?.error_code || resposta.dados?.code));
  } catch { console.error('Falha ao encerrar sessão de teste.'); process.exitCode = 1; }
  if (!process.exitCode) {
    const arquivos = ['supabase/migrations/20261120000300_avancar_andamento_pedidos.sql', 'js/servicos/autenticacao.js',
      'js/servicos/administracao.js', 'js/servicos/pedidos-dados.js', 'js/servicos/pedidos-conta.js', 'js/eventos.js',
      'js/paginas/pedidos.js', 'testes/verificar-andamento-local.cjs', 'testes/apoio/andamento-interface.cjs'];
    fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261120_andamento_local.json'), JSON.stringify({ data: new Date().toISOString(),
      ambiente: 'Docker local', resultado: 'aprovado', comando: 'node testes/verificar-andamento-local.cjs', migracao: '20261120000300',
      sha256: Object.fromEntries(arquivos.map(arquivo => [arquivo, createHash('sha256').update(fs.readFileSync(path.join(raiz, arquivo))).digest('hex')])),
      cenarios, chamadasDiretas: chamadas, auditorias, interface: resultadoInterface, dadosAnterioresPreservados: true, sessoesEncerradas: true,
      migracaoPagamentoFixtures: '20261205000000',
      limites: ['Sem aplicação/teste online, SMS real ou cobrança bancária. Pagamentos fictícios explícitos preparam as fixtures.',
        'Comprovantes e rastreamento possuem testes próprios e não são exercitados nesta suíte.',
        'Esta suíte cobre andamento, recarga/foco e avisos entre abas. O teste de pagamento cobre também Realtime entre navegadores.'] }, null, 2) + '\n');
  }
});
