/** Estrutura de pedidos no desenvolvimento online. Não importa dados nem configura login. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const raiz = path.resolve(__dirname, '..');
const projeto = 'emzmtlpibcripzhzgrgx';
const origem = 'https://' + projeto + '.supabase.co';
const pasta = path.join(raiz, '.cache/pedidos-online');
const arquivoEvidencia = path.join(raiz, 'supabase/evidencias/20261121_pedidos_online.json');
const versoes = ['20261119000000', '20261119000100', '20261119000200', '20261119000300', '20261119000400',
  '20261119000500', '20261120000000', '20261120000100', '20261120000200', '20261120000300'];
const relatoriosLocais = ['20261119_favoritos_locais.json', '20261120_pedidos_locais.json',
  '20261120_administracao_local.json', '20261120_cancelamento_local.json', '20261120_andamento_local.json'];
const auditorias = ['perfis_clientes', 'enderecos_clientes', 'catalogo', 'favoritos_clientes',
  'pedidos_clientes', 'administracao_pedidos', 'cancelamento_pedidos', 'andamento_pedidos'];
const hash = valor => createHash('sha256').update(valor).digest('hex');
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const configuracao = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(configuracao.AMBIENTE, 'desenvolvimento');
assert.equal(configuracao.URL.replace(/\/$/, ''), origem);
assert.ok(configuracao.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));
let evidencia = fs.existsSync(arquivoEvidencia) ? JSON.parse(fs.readFileSync(arquivoEvidencia, 'utf8')) : {
  projeto, ambiente: 'Supabase online de desenvolvimento', resultado: 'em preparação', simulacoes: [], chamadasDiretas: [],
  limites: ['Sem contas, favoritos ou pedidos fictícios; nenhum administrador concedido.',
    'Verificações online de metadados e visitante; A/B/administrador autenticados, concorrência e regras comerciais online pendentes.',
    'Não altera frontend, sacola, Auth, SMS/CAPTCHA, pagamento ou dados do Docker.',
    'Comprovantes, Realtime e coleta periódica continuam somente locais.'],
};
assert.equal(evidencia.projeto, projeto);
function salvar() {
  evidencia.atualizadoEm = new Date().toISOString();
  fs.writeFileSync(arquivoEvidencia + '.tmp', JSON.stringify(evidencia, null, 2) + '\n');
  fs.renameSync(arquivoEvidencia + '.tmp', arquivoEvidencia);
}
function cli(argumentos) {
  try {
    return JSON.parse(execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
      '--output-format', 'json', ...argumentos], { cwd: raiz, encoding: 'utf8', windowsHide: true,
      timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' } }));
  } catch (erro) {
    let codigo = 'indisponivel';
    try {
      const recebido = JSON.parse(String(erro.stdout || '')).error?.code;
      if (/^[A-Za-z]{1,60}Error$/.test(recebido || '')) codigo = recebido;
    } catch { /* Não imprimir saída bruta, pois pode conter detalhes de conexão. */ }
    evidencia.ultimaFalhaCli = { data: new Date().toISOString(), codigo }; salvar();
    throw new Error('Operação da CLI não concluída (' + codigo + '). Detalhes de conexão omitidos.');
  }
}
const consultar = comando => cli(['db', 'query', '--remote=' + projeto, '--read-only', '--', comando]).rows;
function estado() {
  return consultar(`select
    (select jsonb_agg(version order by version) from supabase_migrations.schema_migrations) as versoes,
    (select jsonb_agg(tablename order by tablename) from pg_tables where schemaname='public') as tabelas_publicas,
    (select coalesce(jsonb_agg(tablename order by tablename),'[]') from pg_tables where schemaname='privado') as tabelas_privadas,
    (select count(*) from public.perfis_clientes) as perfis,
    (select count(*) from public.enderecos_clientes) as enderecos,
    (select count(*) from auth.users) as contas,
    (select count(*) from public.produtos) as produtos,
    (select count(*) from public.fotos_produtos) as fotos`)[0];
}
function conferirEscopo(atual) {
  assert.ok(atual.versoes.length >= 5 && atual.versoes.length <= 10, 'Histórico fora desta etapa.');
  assert.deepEqual(atual.versoes, versoes.slice(0, atual.versoes.length), 'Migrações inesperadas no destino.');
  for (const campo of ['perfis', 'enderecos', 'contas']) assert.equal(atual[campo], 0, 'Há contas/dados online; revisar antes de migrar.');
  assert.equal(atual.produtos, 3); assert.equal(atual.fotos, 6);
  const publicas = ['enderecos_clientes', 'fotos_produtos', 'perfis_clientes', 'produtos'];
  const privadas = [];
  if (atual.versoes.length >= 6) publicas.push('favoritos_clientes');
  if (atual.versoes.length >= 7) publicas.push('pedidos_clientes', 'itens_pedidos_clientes');
  if (atual.versoes.length >= 8) privadas.push('administradores', 'reservas_pedidos');
  if (atual.versoes.length >= 9) privadas.push('cancelamentos_pedidos');
  if (atual.versoes.length >= 10) privadas.push('andamentos_pedidos');
  assert.deepEqual(atual.tabelas_publicas, publicas.sort());
  assert.deepEqual(atual.tabelas_privadas, privadas.sort());
}
function patrimonio() {
  return consultar(`select
    (select md5(coalesce(jsonb_agg(to_jsonb(p) order by id),'[]')::text) from public.produtos p) as produtos,
    (select md5(coalesce(jsonb_agg(to_jsonb(f) order by produto_id,ordem),'[]')::text) from public.fotos_produtos f) as fotos,
    (select md5(coalesce(jsonb_agg(to_jsonb(b) order by id),'[]')::text) from storage.buckets b) as buckets,
    (select md5(coalesce(jsonb_agg(to_jsonb(o) order by id),'[]')::text) from storage.objects o) as objetos,
    (select count(*) from storage.objects where bucket_id='fotos-produtos') as arquivos_catalogo`)[0];
}
function conferirTabelasVazias(atual) {
  const tabelas = [...atual.tabelas_publicas.filter(t => ['favoritos_clientes', 'pedidos_clientes', 'itens_pedidos_clientes'].includes(t))
    .map(t => 'public.' + t), ...atual.tabelas_privadas.map(t => 'privado.' + t)];
  if (!tabelas.length) return {};
  const contagens = consultar('select ' + tabelas.map(t => `(select count(*) from ${t}) as ${t.replace('.', '_')}`).join(','))[0];
  assert.ok(Object.values(contagens).every(n => n === 0), 'Há dados novos; interromper e revisar.');
  return contagens;
}
function preparar() {
  const nomes = fs.readdirSync(path.join(raiz, 'supabase/migrations')).filter(f => versoes.includes(f.slice(0,14)) && f.endsWith('.sql')).sort();
  assert.equal(nomes.length, 10);
  const destino = path.join(pasta, 'supabase/migrations'); fs.mkdirSync(destino, { recursive: true });
  assert.ok(fs.readdirSync(destino).every(f => nomes.includes(f)), 'Pasta preparada contém SQL estranho.');
  const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, 'supabase/evidencias/20261121_catalogo_online.json'), 'utf8'));
  evidencia.migracoes = nomes.map((nome, i) => {
    const dados = fs.readFileSync(path.join(raiz, 'supabase/migrations', nome)); const sha256 = hash(dados);
    const anterior = i < 5 ? catalogo.migracoes.find(m => m.nome === nome)?.sha256 : (() => {
      const r = JSON.parse(fs.readFileSync(path.join(raiz, 'supabase/evidencias', relatoriosLocais[i - 5]), 'utf8'));
      assert.equal(r.resultado, 'aprovado'); return r.sha256Migracao || r.sha256?.['supabase/migrations/' + nome];
    })();
    assert.equal(sha256, anterior, 'SQL não coincide com a evidência aprovada: ' + nome);
    fs.writeFileSync(path.join(destino, nome), dados);
    assert.equal(hash(fs.readFileSync(path.join(destino, nome))), sha256);
    return { nome, sha256 };
  });
  // Configuração mínima. Auth com números fixos, funções e jobs locais ficam de fora.
  fs.writeFileSync(path.join(pasta, 'supabase/config.toml'), 'project_id = "lua-kids-pedidos-online"\n\n[db.seed]\nenabled = false\nsql_paths = []\n');
}
function simular() {
  preparar(); const atual = estado(); conferirEscopo(atual); conferirTabelasVazias(atual);
  if (!evidencia.antes) {
    // A cópia contém somente o catálogo público já existente; contas/perfis/endereço estão vazios.
    const copia = consultar(`select
      (select jsonb_agg(to_jsonb(p) order by id) from public.produtos p) as produtos,
      (select jsonb_agg(to_jsonb(f) order by produto_id,ordem) from public.fotos_produtos f) as fotos`)[0];
    fs.writeFileSync(path.join(pasta, 'catalogo-anterior.json'), JSON.stringify(copia, null, 2) + '\n');
    evidencia.antes = atual; evidencia.patrimonioAntes = patrimonio();
    assert.equal(evidencia.patrimonioAntes.arquivos_catalogo, 6);
    evidencia.recuperacao = { copiaCatalogoPublico: '.cache/pedidos-online/catalogo-anterior.json',
      estrategia: 'Migrações aditivas pela CLI. Se falhar, interromper, conferir histórico e comparar cópia/hash; não resetar, apagar tabelas ou reparar histórico automaticamente.' };
    salvar();
  }
  assert.deepEqual(patrimonio(), evidencia.patrimonioAntes, 'Catálogo/Storage mudou desde o início; revisar.');
  const s = cli(['db','push','--workdir',pasta,'--remote=' + projeto,'--skip-vault','--dry-run']);
  assert.equal(s.target.project_ref, projeto);
  assert.deepEqual(s.migrations || [], evidencia.migracoes.slice(atual.versoes.length).map(m => m.nome));
  assert.deepEqual(s.seeds || [], []); assert.deepEqual(s.roles || [], []);
  evidencia.simulacoes.push({ data: new Date().toISOString(), migracoes: s.migrations || [],
    upToDate: s.upToDate, semSeedsSemPapeisSemVault: true }); salvar();
  return s;
}
function auditar() {
  evidencia.auditorias = {};
  for (const nome of auditorias) {
    const r = consultar(fs.readFileSync(path.join(raiz, 'supabase/verificacoes', nome + '.sql'), 'utf8'));
    assert.equal(r.length, 1);
    assert.ok(Object.values(r[0]).every(v => v === true), 'Auditoria incompleta: ' + nome);
    evidencia.auditorias[nome] = r[0]; salvar();
  }
}
async function requisitar(caminho, { metodo = 'GET', corpo, cabecalhos = {} } = {}) {
  const r = await fetch(origem + caminho, { method: metodo, redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { apikey: configuracao.CHAVE_PUBLICAVEL, 'Content-Type': 'application/json', ...cabecalhos },
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const dados = await r.json();
  evidencia.chamadasDiretas.push({ data: new Date().toISOString(), metodo, caminho, status: r.status,
    codigo: dados?.code || null, schemaSolicitado: cabecalhos['Accept-Profile'], registros: Array.isArray(dados) ? dados.length : undefined });
  salvar(); return { status: r.status, dados };
}
async function conferir() {
  const atual = estado(); conferirEscopo(atual); assert.deepEqual(atual.versoes, versoes);
  assert.ok(evidencia.antes, 'Execute a simulação antes de conferir.');
  const inicioChamadas = evidencia.chamadasDiretas.length;
  auditar();
  const id = '00000000-0000-4000-8000-000000000001';
  for (const tabela of ['favoritos_clientes','pedidos_clientes','itens_pedidos_clientes']) {
    for (const metodo of ['GET','POST','PATCH','DELETE']) {
      const filtro = metodo === 'POST' || metodo === 'GET' ? '' : '?' + (tabela === 'favoritos_clientes' ? 'cliente_id' : tabela === 'pedidos_clientes' ? 'id' : 'pedido_id') + '=eq.' + id;
      const r = await requisitar('/rest/v1/' + tabela + filtro, { metodo,
        corpo: ['POST','PATCH'].includes(metodo) ? (tabela === 'favoritos_clientes' ? { cliente_id: id, produto_id: 'vestido-3-babados-laco' }
          : tabela === 'pedidos_clientes' ? { cliente_id: id, status: 'confirmado', reservado: true } : { pedido_id: id, produto_id: 'vestido-3-babados-laco', quantidade_grades: 1 }) : undefined });
      assert.ok([401,403].includes(r.status)); assert.equal(r.dados.code, '42501');
    }
  }
  const operacoes = [
    ['registrar_pedido', { p_cliente_id: id, p_solicitacao_id: id, p_itens: [], p_entrega: {} }],
    ['consultar_acesso_administrativo', {}],
    ['confirmar_pedido', { p_administrador_id: id, p_pedido_id: id }],
    ['cancelar_pedido', { p_administrador_id: id, p_pedido_id: id }],
    ['avancar_pedido', { p_administrador_id: id, p_pedido_id: id, p_status: 'enviado' }],
  ];
  for (const [nome, corpo] of operacoes) {
    const r = await requisitar('/rest/v1/rpc/' + nome, { metodo: 'POST', corpo });
    assert.ok([401,403].includes(r.status)); assert.equal(r.dados.code, '42501');
  }
  for (const tabela of ['administradores','reservas_pedidos','cancelamentos_pedidos','andamentos_pedidos']) {
    const r = await requisitar('/rest/v1/' + tabela + '?select=*&limit=1');
    assert.equal(r.status, 404); assert.equal(r.dados.code, 'PGRST205');
  }
  const privado = await requisitar('/rest/v1/administradores?select=*&limit=1', { cabecalhos: { 'Accept-Profile': 'privado' } });
  assert.equal(privado.status, 406); assert.equal(privado.dados.code, 'PGRST106');
  const catalogo = await requisitar('/rest/v1/produtos?select=id,estoque_grades,preco_grade_centavos&order=id');
  assert.equal(catalogo.status, 200); assert.equal(catalogo.dados.length, 3);
  for (const tabela of ['perfis_clientes','enderecos_clientes']) {
    const r = await requisitar('/rest/v1/' + tabela + '?select=*&limit=1');
    assert.ok([401,403].includes(r.status)); assert.equal(r.dados.code, '42501');
  }
  const auth = await requisitar('/auth/v1/settings'); assert.equal(auth.status, 200); assert.equal(auth.dados.external.phone, false);
  // A consulta administrativa e as transições são testadas acima pela API.
  // O operador de leitura da CLI não recebe EXECUTE nessas funções e não simula clientes.
  evidencia.tabelasNovasVazias = conferirTabelasVazias(atual);
  evidencia.patrimonioDepois = patrimonio(); assert.deepEqual(evidencia.patrimonioDepois, evidencia.patrimonioAntes);
  evidencia.depois = estado(); conferirEscopo(evidencia.depois);
  evidencia.fontes = ['ferramentas/pedidos-online.cjs', ...auditorias.map(a => 'supabase/verificacoes/' + a + '.sql')]
    .map(nome => ({ nome, sha256: hash(fs.readFileSync(path.join(raiz, nome))) }));
  simular();
  evidencia.conferenciaFinal = { data: new Date().toISOString(), inicioChamadas,
    chamadasDiretas: evidencia.chamadasDiretas.length - inicioChamadas };
  evidencia.resultado = 'aprovado para estrutura/metadados e recusas de visitante; testes autenticados online pendentes'; salvar();
  console.log('Estrutura e recusas da API conferidas; catálogo/Storage preservados e tabelas novas vazias.');
}
(async () => {
  const modo = process.argv[2]; assert.ok(['simular','migrar','conferir'].includes(modo), 'Use simular, migrar ou conferir.');
  if (modo === 'simular') { const s = simular(); console.log('Simulação conferida:', (s.migrations || []).length, 'migrações pendentes.'); }
  if (modo === 'migrar') {
    const s = simular();
    if ((s.migrations || []).length) {
      const r = cli(['db','push','--workdir',pasta,'--remote=' + projeto,'--skip-vault','--yes']);
      assert.equal(r.target.project_ref, projeto);
      evidencia.aplicacaoCLI = { data: new Date().toISOString(), migracoes: s.migrations }; salvar();
    }
    const atual = estado(); conferirEscopo(atual); assert.deepEqual(atual.versoes, versoes);
    assert.deepEqual(patrimonio(), evidencia.patrimonioAntes); evidencia.contagensAposMigrar = conferirTabelasVazias(atual); salvar();
    console.log('Cinco migrações desta etapa aplicadas; dez registradas online. Catálogo preservado, sem contas/pedidos importados.');
  }
  if (modo === 'conferir') await conferir();
})().catch(erro => {
  evidencia.ultimaFalha = { data: new Date().toISOString(), modo: process.argv[2] }; salvar();
  console.error('Etapa interrompida:', erro.message); process.exitCode = 1;
});
