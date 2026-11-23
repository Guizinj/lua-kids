/** Catálogo no projeto online de desenvolvimento autorizado. Não publica a loja nem configura Auth. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');

const raiz = path.resolve(__dirname, '..');
const projeto = 'emzmtlpibcripzhzgrgx';
const origem = 'https://' + projeto + '.supabase.co';
const pastaPreparada = path.join(raiz, '.cache/catalogo-online');
const arquivoEvidencia = path.join(raiz, 'supabase/evidencias/20261121_catalogo_online.json');
const ids = ['vestido-3-babados-laco', 'conjunto-basico', 'conjunto-cereja'];
const versoes = ['20261119000000', '20261119000100', '20261119000200', '20261119000300', '20261119000400'];
const campos = ['id', 'nome', 'categoria', 'tecido', 'tema', 'descricao', 'cores', 'tamanhos',
  'preco_peca_centavos', 'estoque_grades', 'publicado', 'tipo_unidade', 'pecas_por_unidade', 'premium', 'cor_unica'];
const hash = valor => createHash('sha256').update(valor).digest('hex');
const sql = valor => "'" + String(valor).replace(/'/g, "''") + "'";
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const configuracao = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(configuracao.AMBIENTE, 'desenvolvimento');
assert.equal(configuracao.URL.replace(/\/$/, ''), origem);
assert.ok(configuracao.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));
let evidencia = fs.existsSync(arquivoEvidencia) ? JSON.parse(fs.readFileSync(arquivoEvidencia, 'utf8')) : {
  ambiente: 'Supabase online de desenvolvimento', projeto, resultado: 'em preparação', chamadasDiretas: [],
  limites: ['Não publica nem altera o frontend; a prévia continua no Docker.',
    'Sem usuários/pedidos fictícios, OTP, SMS, CAPTCHA ou migrações posteriores ao catálogo.',
    'Testes autenticados A/B online, produção e estoque para vendas continuam pendentes.',
    'Fotos de divulgação são públicas por URL; não são comprovantes privados.'],
};
assert.equal(evidencia.projeto, projeto);
function salvar() {
  evidencia.atualizadoEm = new Date().toISOString();
  fs.writeFileSync(arquivoEvidencia + '.tmp', JSON.stringify(evidencia, null, 2) + '\n');
  fs.renameSync(arquivoEvidencia + '.tmp', arquivoEvidencia);
}
function cli(argumentos) {
  // Saída integral fica somente em memória: api-keys pode conter credenciais.
  try {
    return JSON.parse(execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
      '--output-format', 'json', ...argumentos], { cwd: raiz, encoding: 'utf8', windowsHide: true,
      timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' } }));
  } catch { throw new Error('CLI online não concluiu a operação. Saída sensível não foi exibida nem gravada.'); }
}
function consultar(comando, somenteLeitura = true) {
  return cli(['db', 'query', '--remote=' + projeto, ...(somenteLeitura ? ['--read-only'] : ['--yes']), '--', comando]);
}
function linha(comando) { return consultar(comando).rows[0]; }
function estado() {
  return linha(`select
    (select jsonb_agg(version order by version) from supabase_migrations.schema_migrations) as versoes,
    (select jsonb_agg(tablename order by tablename) from pg_tables where schemaname='public') as tabelas,
    (select count(*) from public.perfis_clientes) as perfis,
    (select count(*) from public.enderecos_clientes) as enderecos,
    to_regclass('public.produtos') is not null as catalogo_existe,
    exists(select 1 from storage.buckets where id='fotos-produtos') as bucket_existe`);
}
function conferirEscopo(atual) {
  assert.ok(atual.versoes.length >= 2 && atual.versoes.length <= 5);
  assert.deepEqual(atual.versoes, versoes.slice(0, atual.versoes.length), 'Histórico online inesperado.');
  const tabelas = atual.catalogo_existe ? ['enderecos_clientes', 'fotos_produtos', 'perfis_clientes', 'produtos']
    : ['enderecos_clientes', 'perfis_clientes'];
  assert.deepEqual(atual.tabelas, tabelas, 'Revisar tabelas online antes de continuar.');
  // O preflight autorizado encontrou ambas vazias. Não avançar se alguém começar a usá-las.
  assert.equal(atual.perfis, 0, 'Há perfis online; revisar o escopo antes de continuar.');
  assert.equal(atual.enderecos, 0, 'Há endereços online; revisar o escopo antes de continuar.');
}
function preparar() {
  const nomes = fs.readdirSync(path.join(raiz, 'supabase/migrations')).filter(f =>
    versoes.includes(f.slice(0, 14)) && f.endsWith('.sql')).sort();
  assert.equal(nomes.length, 5);
  const destino = path.join(pastaPreparada, 'supabase/migrations');
  fs.mkdirSync(destino, { recursive: true });
  assert.ok(fs.readdirSync(destino).every(f => nomes.includes(f)), 'Migração estranha na pasta preparada.');
  const relatorios = ['20261119_catalogo_local.json', '20261119_conjunto_basico_local.json', '20261119_conjunto_cereja_local.json'];
  evidencia.migracoes = nomes.map((nome, i) => {
    const conteudo = fs.readFileSync(path.join(raiz, 'supabase/migrations', nome));
    const sha256 = hash(conteudo);
    if (i >= 2) assert.equal(sha256, JSON.parse(fs.readFileSync(path.join(raiz,
      'supabase/evidencias', relatorios[i - 2]), 'utf8')).sha256Migracao, 'SQL difere da versão testada.');
    fs.writeFileSync(path.join(destino, nome), conteudo);
    assert.equal(hash(fs.readFileSync(path.join(destino, nome))), sha256);
    return { nome, sha256 };
  });
  // Não copiar o config.toml local com números fixos, funções, jobs ou segredos.
  fs.writeFileSync(path.join(pastaPreparada, 'supabase/config.toml'),
    'project_id = "lua-kids-catalogo-online"\n\n[db.seed]\nenabled = false\nsql_paths = []\n');
}
function simular() {
  preparar();
  const atual = estado(); conferirEscopo(atual);
  evidencia.antes ??= atual;
  const simulacao = cli(['db', 'push', '--workdir', pastaPreparada, '--remote=' + projeto, '--skip-vault', '--dry-run']);
  assert.equal(simulacao.target.project_ref, projeto);
  assert.equal(simulacao.dryRun, true);
  const esperadas = evidencia.migracoes.slice(atual.versoes.length).map(m => m.nome);
  assert.deepEqual(simulacao.migrations || [], esperadas);
  assert.deepEqual(simulacao.seeds || [], []); assert.deepEqual(simulacao.roles || [], []);
  evidencia.simulacao = { data: new Date().toISOString(), migraçõesPendentes: esperadas,
    configLocalNaoCopiada: true, semSeedsSemPapeisSemVault: true };
  salvar();
  return simulacao;
}
function auditar() {
  const auditorias = {};
  for (const nome of ['catalogo', 'perfis_clientes', 'enderecos_clientes']) {
    const resultado = consultar(fs.readFileSync(path.join(raiz, 'supabase/verificacoes', nome + '.sql'), 'utf8')).rows[0];
    assert.ok(Object.values(resultado).every(v => v === true), 'Auditoria incompleta: ' + nome);
    auditorias[nome] = resultado;
  }
  const adicionais = linha(`select
    (select count(*)=2 from information_schema.columns where table_schema='public' and table_name='produtos'
      and column_name in ('tipo_unidade','pecas_por_unidade')) as composicao_existente,
    (select count(*)=2 from information_schema.columns where table_schema='public' and table_name='produtos'
      and column_name in ('premium','cor_unica')) as classificacao_existente,
    (select count(*)=2 from pg_constraint where conrelid='public.produtos'::regclass
      and conname in ('produtos_composicao_unidade_valida','produtos_cor_unica_valida')) as restricoes_existentes`);
  assert.ok(Object.values(adicionais).every(v => v === true));
  evidencia.auditorias = { ...auditorias, adicionais }; salvar();
}
async function requisitar(caminho, { metodo = 'GET', corpo, binario, cabecalhos = {} } = {}) {
  const resposta = await fetch(origem + caminho, { method: metodo, redirect: 'error',
    signal: AbortSignal.timeout(20000), headers: { apikey: configuracao.CHAVE_PUBLICAVEL,
      'Content-Type': 'application/json', ...cabecalhos },
    body: binario || (corpo === undefined ? undefined : JSON.stringify(corpo)) });
  const texto = await resposta.text(); let dados;
  try { dados = texto ? JSON.parse(texto) : null; } catch { throw new Error('API retornou conteúdo inesperado.'); }
  evidencia.chamadasDiretas.push({ data: new Date().toISOString(), metodo, caminho, status: resposta.status,
    codigo: dados?.code || dados?.error || null, registros: Array.isArray(dados) ? dados.length : undefined });
  salvar(); return { status: resposta.status, dados };
}
function carregarProdutos() {
  return ids.map(id => {
    const pasta = fs.realpathSync(path.join(raiz, 'catalogo/recebidos', id)) + path.sep;
    const p = JSON.parse(fs.readFileSync(path.join(pasta, 'produto.json'), 'utf8'));
    assert.equal(p.id, id); assert.ok(p.confirmado_pelo_usuario);
    Object.assign(p, { tipo_unidade: p.tipo_unidade ?? 'peca', pecas_por_unidade: p.pecas_por_unidade ?? 1,
      premium: p.premium ?? false, cor_unica: p.cor_unica ?? false });
    assert.equal(p.publicado, true); assert.equal(p.estoque_grades, 10);
    const dados = Object.fromEntries(campos.map(campo => [campo, p[campo] ?? null]));
    const fotos = p.fotos.map(f => {
      const arquivo = fs.realpathSync(path.resolve(pasta, f.arquivo));
      assert.ok(arquivo.startsWith(pasta), 'Foto fora do cadastro recebido.');
      const bytes = fs.readFileSync(arquivo), nome = path.basename(arquivo);
      const png = nome.endsWith('.png') && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
      const jpeg = /\.jpe?g$/.test(nome) && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
      assert.ok(bytes.length <= 5242880 && (png || jpeg));
      return { produto_id: id, ordem: f.ordem, caminho: id + '/' + nome,
        texto_alternativo: f.texto_alternativo, bytes, sha256: hash(bytes), tipo: png ? 'image/png' : 'image/jpeg' };
    });
    return { dados, fotos };
  });
}
function cadastroSalvo() {
  return linha(`select (select coalesce(jsonb_agg(to_jsonb(p) order by id),'[]') from public.produtos p) as produtos,
    (select coalesce(jsonb_agg(to_jsonb(f) order by produto_id,ordem),'[]') from public.fotos_produtos f) as fotos`);
}
function conferirCadastro(salvo, produtos) {
  assert.deepEqual(salvo.produtos.map(p => p.id).sort(), [...ids].sort(), 'Há produtos inesperados.');
  for (const { dados, fotos } of produtos) {
    const p = salvo.produtos.find(p => p.id === dados.id);
    for (const campo of campos.filter(c => c !== 'publicado')) assert.deepEqual(p[campo], dados[campo], 'Cadastro diverge: ' + dados.id + '/' + campo);
    assert.equal(p.pecas_por_grade, dados.tamanhos.length);
    assert.equal(p.preco_grade_centavos, dados.preco_peca_centavos * dados.tamanhos.length);
    assert.deepEqual(salvo.fotos.filter(f => f.produto_id === dados.id), fotos.map(f => ({
      produto_id: f.produto_id, ordem: f.ordem, caminho: f.caminho, texto_alternativo: f.texto_alternativo })), 'Fotos divergentes.');
  }
}
async function conferirFoto(foto) {
  const caminho = '/storage/v1/object/public/fotos-produtos/' + foto.caminho;
  const r = await fetch(origem + caminho, { redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!r.ok) return { status: r.status, dados: await r.json() };
  assert.ok(r.headers.get('content-type')?.startsWith(foto.tipo));
  assert.equal(hash(Buffer.from(await r.arrayBuffer())), foto.sha256, 'Foto existente diverge; não sobrescrever.');
  evidencia.chamadasDiretas.push({ data: new Date().toISOString(), metodo: 'GET', caminho, status: r.status,
    sha256: foto.sha256, bytes: foto.bytes.length }); salvar(); return { status: 200 };
}
async function cadastrar() {
  const atual = estado(); conferirEscopo(atual); assert.deepEqual(atual.versoes, versoes); auditar();
  const produtos = carregarProdutos(); const salvo = cadastroSalvo();
  if (salvo.produtos.length) conferirCadastro(salvo, produtos);
  else assert.deepEqual(salvo.fotos, []);
  // Chave de servidor somente em memória, recuperada pela sessão já autenticada da CLI.
  const resposta = cli(['projects', 'api-keys', '--remote=' + projeto, '--reveal']);
  assert.equal(resposta.target.project_ref, projeto);
  const chaves = resposta.keys;
  assert.ok(Array.isArray(chaves));
  const segredo = chaves.map(k => k.api_key || k.key || k.value).find(k => typeof k === 'string' && k.startsWith('sb_secret_'));
  assert.ok(segredo, 'Credencial de operador indisponível; não enviar segredo ao chat.');
  const cliente = createClient(origem, segredo, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  for (const foto of produtos.flatMap(p => p.fotos)) {
    const anterior = await conferirFoto(foto);
    if (anterior.status !== 200) {
      assert.ok([400, 404].includes(anterior.status) &&
        (String(anterior.dados?.statusCode) === '404' || anterior.dados?.error === 'not_found'), 'Storage indisponível; upload interrompido.');
      evidencia.uploadEmAndamento = foto.caminho; salvar();
      const { error } = await cliente.storage.from('fotos-produtos').upload(foto.caminho, foto.bytes,
        { contentType: foto.tipo, cacheControl: '3600', upsert: false });
      assert.ok(!error, 'Upload não concluído; nenhuma foto foi sobrescrita.');
      assert.equal((await conferirFoto(foto)).status, 200);
      delete evidencia.uploadEmAndamento; salvar();
    }
  }
  if (!salvo.produtos.length) {
    const produtosJson = produtos.map(p => ({ ...p.dados, publicado: false }));
    const fotosJson = produtos.flatMap(p => p.fotos.map(({ produto_id, ordem, caminho, texto_alternativo }) =>
      ({ produto_id, ordem, caminho, texto_alternativo })));
    consultar(`do $cadastro$ begin
      if exists(select 1 from public.produtos) or exists(select 1 from public.fotos_produtos)
        then raise exception 'Catálogo deixou de estar vazio; revisar antes de cadastrar'; end if;
      insert into public.produtos (${campos.join(',')})
        select ${campos.join(',')} from jsonb_populate_recordset(null::public.produtos, ${sql(JSON.stringify(produtosJson))}::jsonb);
      insert into public.fotos_produtos select * from jsonb_populate_recordset(null::public.fotos_produtos, ${sql(JSON.stringify(fotosJson))}::jsonb);
    end $cadastro$;`, false);
  }
  const antesDePublicar = cadastroSalvo(); conferirCadastro(antesDePublicar, produtos);
  if (antesDePublicar.produtos.every(p => !p.publicado)) {
    for (const tabela of ['produtos', 'fotos_produtos']) {
      const r = await requisitar('/rest/v1/' + tabela + '?select=*');
      assert.equal(r.status, 200); assert.deepEqual(r.dados, []);
    }
    evidencia.rascunhosReaisOcultosPelaAPI = { produtos: 3, fotos: 6, semFixtures: true, verificado: true }; salvar();
    consultar(`update public.produtos set publicado=true where id in (${ids.map(sql).join(',')}) and not publicado`, false);
  } else assert.ok(antesDePublicar.produtos.every(p => p.publicado), 'Publicação parcial inesperada.');
  evidencia.cadastro = { data: new Date().toISOString(), ids, fotos: produtos.flatMap(p => p.fotos).map(f =>
    ({ caminho: f.caminho, sha256: f.sha256, bytes: f.bytes.length })), estoqueGradesPorModelo: 10,
    estoqueSomenteDesenvolvimento: true, semImportarClientesPedidosOuAuth: true };
  salvar(); console.log('Três produtos reais e seis fotos cadastrados no desenvolvimento online.');
}
async function conferir() {
  const atual = estado(); conferirEscopo(atual); assert.deepEqual(atual.versoes, versoes); auditar();
  const produtos = carregarProdutos(), antes = cadastroSalvo(); conferirCadastro(antes, produtos);
  assert.ok(antes.produtos.every(p => p.publicado));
  let r = await requisitar('/rest/v1/produtos?select=*,fotos_produtos(*)&order=id');
  assert.equal(r.status, 200); assert.equal(r.dados.length, 3);
  for (const p of produtos) for (const [campo, valor] of Object.entries(p.dados))
    assert.deepEqual(r.dados.find(s => s.id === p.dados.id)[campo], valor);
  r = await requisitar('/rest/v1/fotos_produtos?select=*&order=produto_id,ordem');
  assert.equal(r.status, 200); assert.deepEqual(r.dados, antes.fotos);
  for (const foto of produtos.flatMap(p => p.fotos)) assert.equal((await conferirFoto(foto)).status, 200);
  for (const tabela of ['produtos', 'fotos_produtos']) {
    const dado = tabela === 'produtos' ? produtos[0].dados : antes.fotos.find(f => f.produto_id === ids[0] && f.ordem === 0);
    const filtro = tabela === 'produtos' ? '?id=eq.' + ids[0] : '?produto_id=eq.' + ids[0] + '&ordem=eq.0';
    // POST usa chave já existente; PATCH envia o mesmo valor; DELETE usa ID ausente.
    // Mesmo se houver falha de permissões, as sondagens não apagam dados reais.
    for (const [metodo, corpo, consulta] of [['POST', dado, ''], ['PATCH', tabela === 'produtos'
      ? { preco_peca_centavos: dado.preco_peca_centavos, estoque_grades: dado.estoque_grades }
      : { texto_alternativo: dado.texto_alternativo }, filtro], ['DELETE', undefined,
      '?' + (tabela === 'produtos' ? 'id' : 'produto_id') + '=eq.conferencia-online-inexistente']]) {
      r = await requisitar('/rest/v1/' + tabela + consulta, { metodo, corpo });
      assert.ok([401, 403].includes(r.status), 'Escrita anônima não recusada.'); assert.equal(r.dados.code, '42501');
    }
  }
  const foto = produtos[0].fotos[0];
  for (const metodo of ['POST', 'PUT']) {
    r = await requisitar('/storage/v1/object/fotos-produtos/' + foto.caminho, { metodo, binario: foto.bytes,
      cabecalhos: { 'Content-Type': foto.tipo, 'x-upsert': 'false' } });
    assert.ok([400, 401, 403].includes(r.status));
    assert.match(String(r.dados?.message || r.dados?.error || ''), /unauthorized|not authorized|row.level.security|permission|jwt|authorization|access denied/i,
      'Recusa precisa ser de autorização, não duplicidade ou formato.');
  }
  r = await requisitar('/storage/v1/object/list/fotos-produtos', { metodo: 'POST', corpo: { prefix: ids[0], limit: 100 } });
  if (r.status === 200) assert.deepEqual(r.dados, []);
  else assert.ok([401, 403].includes(r.status));
  for (const tabela of ['perfis_clientes', 'enderecos_clientes']) {
    r = await requisitar('/rest/v1/' + tabela + '?select=*&limit=1');
    assert.ok([401, 403].includes(r.status)); assert.equal(r.dados.code, '42501');
  }
  r = await requisitar('/rest/v1/rpc/lista_catalogo_valida', { metodo: 'POST', corpo: { itens: ['2'], maximo: 30, tamanho_maximo: 20 } });
  assert.equal(r.status, 404);
  r = await requisitar('/auth/v1/settings'); assert.equal(r.status, 200); assert.equal(r.dados.external.phone, false);
  assert.deepEqual(cadastroSalvo(), antes, 'Dados mudaram durante as sondagens da API.');
  assert.equal((await conferirFoto(foto)).status, 200);
  evidencia.depois = estado(); conferirEscopo(evidencia.depois);
  evidencia.resultado = 'aprovado no escopo de catálogo/visitante online';
  evidencia.dadosPreservados = true; evidencia.semClientesPedidosFicticios = true;
  evidencia.fontes = ['ferramentas/catalogo-online.cjs', 'supabase/verificacoes/catalogo.sql',
    ...ids.map(id => 'catalogo/recebidos/' + id + '/produto.json')].map(nome =>
    ({ nome, sha256: hash(fs.readFileSync(path.join(raiz, nome))) }));
  salvar(); console.log('API e auditorias aprovadas: catálogo público, escrita recusada, fotos íntegras e dados anteriores preservados.');
}
(async () => {
  const modo = process.argv[2];
  assert.ok(['simular', 'migrar', 'cadastrar', 'conferir'].includes(modo), 'Use simular, migrar, cadastrar ou conferir.');
  if (modo === 'simular') { const s = simular(); console.log('Simulação conferida:', (s.migrations || []).length, 'migrações pendentes.'); }
  if (modo === 'migrar') {
    const s = simular();
    if ((s.migrations || []).length) {
      const aplicado = cli(['db', 'push', '--workdir', pastaPreparada, '--remote=' + projeto, '--skip-vault', '--yes']);
      assert.equal(aplicado.target.project_ref, projeto);
      evidencia.aplicacaoCLI = { data: new Date().toISOString(), migracoes: s.migrations }; salvar();
    }
    const atual = estado(); conferirEscopo(atual); assert.deepEqual(atual.versoes, versoes); auditar();
    console.log('Cinco migrações registradas online: duas anteriores e três do catálogo.');
  }
  if (modo === 'cadastrar') await cadastrar();
  if (modo === 'conferir') await conferir();
})().catch(erro => {
  evidencia.ultimaFalha = { data: new Date().toISOString(), modo: process.argv[2] };
  salvar(); console.error('Etapa interrompida:', erro.message); process.exitCode = 1;
});
