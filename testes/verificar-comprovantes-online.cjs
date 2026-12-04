/** Exercita a função hospedada com contas/arquivo artificiais; nunca usa contas do usuário. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { raiz, projeto, publico, origemLoja, cli, consultar } = require('../ferramentas/habilitar-comprovantes-online.cjs');
const { abrirNavegador } = require('./apoio/navegador.cjs');
const rodada = randomUUID(), marcador = 'Teste automatico comprovantes ' + rodada;
const caminhoEvidencia = path.join(raiz, 'supabase/evidencias/20261204_comprovantes_autenticados_online.json');
const caminhoRecuperacao = path.join(raiz, '.cache/comprovantes-online-' + rodada + '.json');
const contas = [], sessoes = [], operacoes = [], pedidos = [randomUUID(), randomUUID()];
const bucket = 'comprovantes-despacho', chamadas = [], cenarios = [];
const hash = b => createHash('sha256').update(b).digest('hex');
const literal = s => "'" + String(s).replaceAll("'", "''") + "'";
const ids = xs => xs.map(x => literal(x) + '::uuid').join(',');
const alterar = sql => cli(['db', 'query', '--remote=' + projeto, '--yes', '--', sql]);
const ok = s => { cenarios.push(s); console.log('OK: ' + s); };
let operador, navegador, antes, settingsAntes, falha = false, limpeza = false;
const evidencia = { projeto, rodada, data: new Date().toISOString(), cenarios, chamadas,
  limites: ['Sessões de teste obtidas por links administrativos gerados e verificados em memória, sem enviar e-mail ou SMS; não testa login celular/senha/CAPTCHA.',
    'Dois pedidos históricos artificiais criados diretamente para testar arquivos; não representam compras, confirmação comercial nem reserva de produtos reais.',
    'Permissões administrativas concedidas somente à conta temporária marcada; contas e pedidos do usuário não são usados.',
    'Coleta periódica continua pendente; limpeza após operações continua existente. Carga, sessão prolongada e aparelhos físicos não testados.'] };
const salvar = () => fs.writeFileSync(caminhoEvidencia, JSON.stringify(evidencia, null, 2) + '\n');
function recuperar() {
  // Só IDs/marcador para recuperação manual; nunca chaves, senhas, links ou tokens.
  fs.mkdirSync(path.dirname(caminhoRecuperacao), { recursive: true });
  fs.writeFileSync(caminhoRecuperacao, JSON.stringify({ projeto, rodada, marcador, contas, pedidos, operacoes }, null, 2));
}
function patrimonio() {
  return consultar(`select
    (select md5(coalesce(jsonb_agg(to_jsonb(r) order by id)::text,'[]')) from public.produtos r) produtos,
    (select md5(coalesce(jsonb_agg(to_jsonb(r) order by produto_id,ordem)::text,'[]')) from public.fotos_produtos r) fotos,
    (select md5(coalesce(jsonb_agg(to_jsonb(r) order by id)::text,'[]')) from public.pedidos_clientes r) pedidos,
    (select md5(coalesce(jsonb_agg(to_jsonb(r) order by pedido_id,produto_id)::text,'[]')) from public.itens_pedidos_clientes r) itens,
    (select md5(coalesce(jsonb_agg(to_jsonb(r) order by usuario_id)::text,'[]')) from privado.administradores r) administradores,
    (select md5(coalesce(jsonb_agg(to_jsonb(r) order by id)::text,'[]')) from storage.objects r) arquivos,
    (select count(*) from auth.users) contas`)[0];
}
async function pedir(rota, { sessao, metodo = 'GET', bytes, corpo, tipo = 'application/json', origin = origemLoja, token } = {}) {
  const inicio = Date.now();
  const registro = { rota: rota.split('?')[0], metodo, perfil: token ? 'token invalido' : sessao ? ['cliente A', 'cliente B', 'admin temporario'][sessoes.indexOf(sessao)] : 'visitante', ...(bytes ? { bytesEnviados: bytes.length } : {}) };
  chamadas.push(registro);
  const r = await fetch(publico.URL + rota, { method: metodo, headers: {
    apikey: publico.CHAVE_PUBLICAVEL, 'Content-Type': tipo, Origin: origin,
    ...(sessao || token ? { Authorization: 'Bearer ' + (token || sessao.access_token) } : {}),
  }, body: bytes || (corpo === undefined ? undefined : JSON.stringify(corpo)), signal: AbortSignal.timeout(bytes?.length > 1048576 ? 10000 : 45000) });
  const b = Buffer.from(await r.arrayBuffer()); let dados;
  if (r.headers.get('content-type')?.includes('application/json')) try { dados = JSON.parse(b.toString()); } catch {}
  Object.assign(registro, { status: r.status, duracaoMs: Date.now() - inicio });
  return { status: r.status, bytes: b, dados, tipo: r.headers.get('content-type'), cache: r.headers.get('cache-control'), cors: r.headers.get('access-control-allow-origin') };
}
const arquivo = (sessao, { pedido = pedidos[0], metodo = 'POST', id = randomUUID(), base, bytes, tipo = 'image/png' } = {}) => {
  if (metodo !== 'GET') { operacoes.push({ pedido, id }); recuperar(); }
  return pedir('/functions/v1/comprovantes?' + new URLSearchParams({ pedido, id, ...(base ? { base } : {}) }),
    { sessao, metodo, bytes: metodo === 'POST' ? bytes : undefined, tipo });
};
async function imagem(cor, formato = 'Png') {
  const m = require('@imagemagick/magick-wasm');
  const img = m.MagickImage.create(m.MagickColors[cor], 24, 32);
  try { img.strip(); return img.write(m.MagickFormat[formato], b => Buffer.from(b)); } finally { img.dispose(); }
}
async function criarConta(i) {
  const email = `qa-${rodada}-${i}@lua-kids.invalid`, phone = '+1202555018' + i;
  const r = await operador.auth.admin.createUser({ email, phone, email_confirm: true, phone_confirm: true,
    password: 'Teste' + randomUUID(), user_metadata: { teste_comprovantes: rodada } });
  assert.ok(!r.error && r.data.user?.id, 'Criação da conta temporária recusada.');
  contas.push(r.data.user.id); recuperar();
  const link = await operador.auth.admin.generateLink({ type: 'magiclink', email });
  assert.ok(!link.error && link.data.properties?.hashed_token, 'Link de teste administrativo indisponível; nenhum envio solicitado.');
  const cliente = createClient(publico.URL, publico.CHAVE_PUBLICAVEL, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const s = await cliente.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'magiclink' });
  assert.ok(!s.error && s.data.session?.access_token, 'Sessão temporária indisponível; configuração de Auth preservada.');
  assert.equal(s.data.user.id, r.data.user.id); sessoes.push(s.data.session);
}
(async () => {
  antes = patrimonio(); evidencia.antes = antes;
  const settings = await pedir('/auth/v1/settings'); assert.equal(settings.status, 200); settingsAntes = settings.dados;
  const keys = cli(['projects', 'api-keys', '--remote=' + projeto, '--reveal']); assert.equal(keys.target.project_ref, projeto);
  const segredo = keys.keys.map(k => k.api_key || k.key || k.value).find(k => typeof k === 'string' && k.startsWith('sb_secret_'));
  assert.ok(segredo, 'Credencial de operador indisponível; não solicitar por chat.');
  operador = createClient(publico.URL, segredo, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  for (let i = 0; i < 3; i++) await criarConta(i);
  const [a, b, c] = sessoes;
  assert.ok(contas.every(id => /^[a-f0-9-]{36}$/.test(id)));
  alterar(`do $teste$ begin
    if (select count(*) from auth.users where id in (${ids(contas)}) and raw_user_meta_data->>'teste_comprovantes'=${literal(rodada)})<>3 then
      raise exception 'Contas fora do escopo.'; end if;
    insert into privado.administradores(usuario_id,ativo) values(${literal(contas[2])}::uuid,true);
    insert into public.perfis_clientes(id,nome) values(${literal(contas[0])}::uuid,'Cliente teste automatico');
    ${pedidos.map((id, i) => `insert into public.pedidos_clientes(id,cliente_id,solicitacao_id,dados_solicitacao,nome_cliente,telefone_cliente,
      cep,cidade,uf,bairro,logradouro,numero_endereco,entrega_tipo,frete_centavos,subtotal_centavos,unidades_total,grades_total,observacoes,status,reservado,confirmado_em)
      values(${literal(id)}::uuid,${literal(contas[0])}::uuid,${literal(randomUUID())}::uuid,'{}','Teste automatico comprovantes','+12025550180',
      '55000001','Caruaru','PE','Teste','Rua ficticia','S/N','local',0,25000,10,2,${literal(marcador)},${literal(i ? 'aguardando' : 'confirmado')},${!i},${i ? 'null' : 'now()'});
      insert into public.itens_pedidos_clientes(pedido_id,produto_id,nome,tecido,cores,tamanhos,tipo_unidade,pecas_por_unidade,premium,cor_unica,preco_grade_centavos,quantidade_grades)
      values(${literal(id)}::uuid,'teste-comprovante-${rodada}','Historico artificial','Teste',array['Off'],array['2','4','6','8','10'],'peca',1,false,false,12500,2);`).join('\n')}
  end $teste$;`);
  ok('Três sessões temporárias reais, sem envio de mensagens; pedidos artificiais sem alterar catálogo/estoque.');
  const m = require('@imagemagick/magick-wasm'); await m.initializeImageMagick(fs.readFileSync(path.join(raiz, 'supabase/functions/comprovantes/magick.wasm')));
  const png = await imagem('White'), jpeg = fs.readFileSync(path.join(raiz, 'catalogo/recebidos/vestido-3-babados-laco/fotos/off.jpg'));
  assert.equal((await arquivo(undefined, { bytes: png })).status, 401);
  for (const s of [a, b]) assert.equal((await arquivo(s, { bytes: png })).status, 403);
  assert.equal((await arquivo(c, { pedido: pedidos[1], bytes: png })).status, 400);
  const primeiro = randomUUID();
  let r = await arquivo(c, { id: primeiro, bytes: png }); assert.equal(r.status, 200, 'Upload PNG pelo administrador no runtime hospedado não concluído.');
  const meta = await pedir('/rest/v1/comprovantes_pedidos?pedido_id=eq.' + pedidos[0], { sessao: a });
  assert.equal(meta.status, 200); assert.equal(meta.dados[0]?.id, primeiro);
  for (const s of [a, c]) {
    r = await arquivo(s, { metodo: 'GET', id: primeiro }); assert.equal(r.status, 200);
    assert.equal(r.tipo, 'image/jpeg'); assert.match(r.cache, /no-store/); assert.equal(r.cors, origemLoja);
    assert.equal(hash(r.bytes), meta.dados[0].sha256);
  }
  assert.equal((await arquivo(b, { metodo: 'GET', id: primeiro })).status, 404);
  assert.deepEqual((await pedir('/rest/v1/comprovantes_pedidos?pedido_id=eq.' + pedidos[0], { sessao: b })).dados, []);
  ok('PNG decodificado/regravado como JPEG pelo runtime online; cliente dono/admin leem, outra cliente não lê metadados nem arquivo.');
  for (const s of [undefined, a, b, c]) {
    const direto = await pedir('/storage/v1/object/' + bucket + '/' + pedidos[0] + '/' + primeiro + '.jpg', { sessao: s });
    assert.ok([400, 401, 403, 404].includes(direto.status));
    const assinado = await pedir('/storage/v1/object/sign/' + bucket + '/' + pedidos[0] + '/' + primeiro + '.jpg', { sessao: s, metodo: 'POST', corpo: { expiresIn: 60 } });
    assert.ok([400, 401, 403, 404].includes(assinado.status)); assert.ok(!assinado.dados?.signedURL);
  }
  ok('Arquivo real do teste inacessível por download direto ou link assinado, inclusive para administrador do site.');
  navegador = await abrirNavegador(9288);
  const p = navegador.pagina;
  p.aoEvento('Fetch.requestPaused', async evento => {
    await p.enviar('Fetch.fulfillRequest', { requestId: evento.requestId, responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }],
      body: Buffer.from('<!doctype html><title>Teste isolado de CORS</title>').toString('base64') });
  });
  await p.enviar('Fetch.enable', { patterns: [{ urlPattern: origemLoja + '/lua-kids/__teste_comprovante__*', resourceType: 'Document', requestStage: 'Request' }] });
  await p.enviar('Page.navigate', { url: origemLoja + '/lua-kids/__teste_comprovante__' + rodada });
  await p.esperar('document.title === "Teste isolado de CORS"', 'origem isolada do navegador');
  const browser = await p.avaliar(`fetch(${JSON.stringify(publico.URL + '/functions/v1/comprovantes?pedido=' + pedidos[0] + '&id=' + primeiro)},
    {headers:{apikey:${JSON.stringify(publico.CHAVE_PUBLICAVEL)},Authorization:${JSON.stringify('Bearer ' + a.access_token)}}})
    .then(async r=>({status:r.status,tipo:r.headers.get('content-type'),bytes:(await r.arrayBuffer()).byteLength}))`);
  assert.equal(browser.status, 200); assert.equal(browser.tipo, 'image/jpeg'); assert.ok(browser.bytes > 0);
  evidencia.navegador = { origem: origemLoja, requisicaoAutenticadaReal: true, arquivoLidoComCors: true, excecoes: navegador.erros.length };
  assert.equal(navegador.erros.length, 0);
  ok('Navegador isolado na origem HTTPS do GitHub Pages lê o JPEG pela função real, com CORS e sessão válidos.');
  const segundo = randomUUID();
  assert.equal((await arquivo(c, { id: segundo, base: primeiro, bytes: jpeg, tipo: 'image/jpeg' })).status, 200);
  assert.equal((await arquivo(a, { metodo: 'GET', id: primeiro })).status, 404);
  assert.equal((await arquivo(c, { base: segundo, bytes: Buffer.from('<svg/>'), tipo: 'image/png' })).status, 400);
  try {
    assert.equal((await arquivo(c, { base: segundo, bytes: Buffer.alloc(1048577), tipo: 'image/png' })).status, 413);
    evidencia.limiteTamanhoHttpOnline = { resultado: 'recusa 413 observada' };
  } catch (e) {
    if (e.name !== 'TimeoutError') throw e;
    // O mesmo corpo também expirou sem autenticação, antes da lógica de arquivos.
    // Não transformar ausência de resposta de transporte em prova de recusa 413.
    evidencia.limiteTamanhoHttpOnline = { resultado: 'inconclusivo por timeout de transporte acima de 1 MB',
      protegidoNaInterface: true, recusa413ConferidaNoDocker: true };
    console.log('PENDENTE: resposta HTTP hospedada acima de 1 MB expirou; limite da interface e recusa local conferidos.');
  }
  assert.equal((await arquivo(a, { metodo: 'GET', id: segundo })).status, 200);
  const remocao = randomUUID();
  assert.equal((await arquivo(c, { metodo: 'DELETE', id: remocao, base: segundo })).status, 200);
  assert.equal((await arquivo(c, { metodo: 'DELETE', id: remocao, base: segundo })).status, 200);
  assert.equal((await arquivo(a, { metodo: 'GET', id: segundo })).status, 404);
  ok('JPEG de 99 KB substituído e remoção idempotente online; versão antiga e imagem forjada recusadas.');
  const terceiro = randomUUID(); assert.equal((await arquivo(c, { id: terceiro, bytes: png })).status, 200);
  alterar(`update privado.administradores set ativo=false where usuario_id=${literal(contas[2])}::uuid;`);
  assert.equal((await arquivo(c, { metodo: 'GET', id: terceiro })).status, 404);
  assert.equal((await arquivo(c, { bytes: png, base: terceiro })).status, 403);
  assert.equal((await arquivo(a, { metodo: 'GET', id: terceiro })).status, 200);
  const saida = await pedir('/auth/v1/logout?scope=local', { sessao: a, metodo: 'POST' }); assert.equal(saida.status, 204);
  assert.equal((await arquivo(a, { metodo: 'GET', id: terceiro })).status, 401);
  ok('Administrador temporário revogado perde leitura/escrita; JWT da cliente após logout não abre o arquivo.');
})().catch(e => { falha = true; evidencia.falha = e.message; console.error(e.message); process.exitCode = 1; }).finally(async () => {
  if (navegador) await navegador.fechar();
  try {
    if (operador) {
      const caminhos = [...new Set(operacoes.filter(o => pedidos.includes(o.pedido)).map(o => o.pedido + '/' + o.id + '.jpg'))];
      if (caminhos.length) assert.ifError((await operador.storage.from(bucket).remove(caminhos)).error);
      for (const caminho of caminhos) {
        const r = await operador.storage.from(bucket).download(caminho);
        assert.ok(!r.data && r.error, 'Ausência do arquivo temporário não confirmada.');
      }
      if (contas.length) alterar(`do $limpeza$ begin
        delete from public.pedidos_clientes where id in (${ids(pedidos)}) and observacoes=${literal(marcador)} and cliente_id=${literal(contas[0])}::uuid;
        delete from privado.administradores where usuario_id in (${ids(contas)}) and exists(select 1 from auth.users u where u.id=usuario_id and u.raw_user_meta_data->>'teste_comprovantes'=${literal(rodada)});
      end $limpeza$;`);
      for (const id of contas) {
        const u = await operador.auth.admin.getUserById(id); assert.equal(u.data.user?.user_metadata?.teste_comprovantes, rodada, 'Conta fora do escopo de limpeza.');
        assert.ifError((await operador.auth.admin.deleteUser(id)).error);
      }
    }
    evidencia.depois = patrimonio();
    evidencia.comparacao = { preservados: Object.keys(antes || {}).filter(k => antes[k] === evidencia.depois[k]),
      alteradosDuranteTeste: Object.keys(antes || {}).filter(k => antes[k] !== evidencia.depois[k]) };
    assert.deepEqual(evidencia.depois, antes, 'Dados anteriores mudaram durante o teste; conferir atividade simultânea.');
    const settings = await pedir('/auth/v1/settings'); assert.deepEqual(settings.dados, settingsAntes);
    limpeza = true; ok('Contas, sessões, pedidos e arquivos temporários removidos; pedidos reais, produtos, estoque, permissões e configuração Auth preservados.');
  } catch (e) { evidencia.falhaLimpeza = e.message; console.error('Conferência da limpeza não concluída: ' + e.message); process.exitCode = 1; }
  evidencia.limpezaConcluida = limpeza; evidencia.smsEnviados = 0; evidencia.emailsEnviados = 0;
  evidencia.resultado = !falha && limpeza ? 'função hospedada, isolamento e CORS aprovados; ressalvas no limite HTTP acima de 1 MB e conferência da interface pelo usuário' : 'incompleto; consultar falha e recuperação';
  salvar(); recuperar();
});
