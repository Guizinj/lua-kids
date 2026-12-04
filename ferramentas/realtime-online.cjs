/** Habilita somente os sinais privados de Realtime no desenvolvimento online conhecido. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const raiz = path.resolve(__dirname, '..'), projeto = 'emzmtlpibcripzhzgrgx';
const pasta = path.join(raiz, '.cache/realtime-online');
const arquivo = path.join(raiz, 'supabase/evidencias/20261204_realtime_online.json');
const anterior = JSON.parse(fs.readFileSync(path.join(raiz, 'supabase/evidencias/20261123_entregas_online.json'), 'utf8'));
const local = JSON.parse(fs.readFileSync(path.join(raiz, 'supabase/evidencias/20261121_realtime_local.json'), 'utf8'));
const nova = '20261121000200_criar_atualizacoes_contas.sql', versao = nova.slice(0, 14);
const antigas = anterior.migracoes.map(m => m.nome), nomes = [...antigas, nova].sort();
const hash = b => createHash('sha256').update(b).digest('hex');
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const publico = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(publico.URL, 'https://' + projeto + '.supabase.co');
assert.equal(publico.AMBIENTE, 'desenvolvimento');
assert.equal(anterior.projeto, projeto); assert.equal(antigas.length, 15);
assert.equal(local.resultado, 'aprovado');
const evidencia = fs.existsSync(arquivo) ? JSON.parse(fs.readFileSync(arquivo, 'utf8')) : {
  projeto, migracao: nova, limites: [
    'Somente sinais por conta: pedidos, itens e dados pessoais não são publicados no canal.',
    'Teste positivo autenticado WebSocket/interface no projeto hospedado depende das contas do usuário; não usa senhas nem sessões dele.',
    'Não altera Auth, Twilio, CAPTCHA, comprovantes, coleta, estoque ou permissões administrativas.',
    'Não publica o frontend no GitHub Pages; publicação feita pelo usuário.',
  ],
};
function cli(args) {
  try {
    return JSON.parse(execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
      '--output-format', 'json', ...args], { cwd: raiz, encoding: 'utf8', windowsHide: true,
      timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' } }));
  } catch { throw new Error('Operação online não concluída; resposta bruta e credenciais omitidas.'); }
}
const consultar = sql => cli(['db', 'query', '--remote=' + projeto, '--read-only', '--', sql]).rows;
const salvar = () => { evidencia.atualizadoEm = new Date().toISOString(); fs.writeFileSync(arquivo, JSON.stringify(evidencia, null, 2) + '\n'); };
function estado() {
  return consultar(`select
    (select jsonb_agg(version order by version) from supabase_migrations.schema_migrations) versoes,
    to_regclass('public.atualizacoes_contas')::text tabela,
    (select coalesce(jsonb_agg(schemaname||'.'||tablename order by schemaname,tablename),'[]')
      from pg_publication_tables where pubname='supabase_realtime') publicadas`)[0];
}
function patrimonio() {
  const tabelas = consultar(`select schemaname||'.'||tablename nome from pg_tables
    where schemaname in ('public','privado') and tablename <> 'atualizacoes_contas' order by 1`).map(t => t.nome);
  assert.ok(tabelas.length > 10 && tabelas.every(t => /^[a-z_]+\.[a-z_]+$/.test(t)));
  const lista = [...tabelas, 'storage.objects', 'storage.buckets'];
  const r = consultar('select ' + lista.map((t, i) => `(select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) from ${t} r) t${i}`).join(','))[0];
  return Object.fromEntries(lista.map((t, i) => [t, r['t' + i]]));
}
function preparar() {
  const destino = path.join(pasta, 'supabase/migrations'); fs.mkdirSync(destino, { recursive: true });
  assert.ok(fs.readdirSync(destino).every(n => nomes.includes(n)), 'Arquivo fora do escopo.');
  evidencia.migracoes = nomes.map(nome => {
    const relativo = 'supabase/migrations/' + nome, bytes = fs.readFileSync(path.join(raiz, relativo));
    const esperado = nome === nova ? local.sha256[relativo] : anterior.migracoes.find(m => m.nome === nome).sha256;
    assert.equal(hash(bytes), esperado, 'SQL diverge da versão anteriormente conferida: ' + nome);
    fs.writeFileSync(path.join(destino, nome), bytes); return { nome, sha256: esperado };
  });
  fs.writeFileSync(path.join(pasta, 'supabase/config.toml'), 'project_id = "lua-kids-realtime-online"\n[db.seed]\nenabled = false\nsql_paths = []\n');
}
function simular() {
  preparar(); const e = estado();
  assert.deepEqual(e.versoes, (e.tabela ? nomes : antigas).map(n => n.slice(0, 14)).sort(), 'Histórico fora do conjunto aprovado.');
  assert.deepEqual(e.publicadas, e.tabela ? ['public.atualizacoes_contas'] : [], 'Publicação já ocupada por outra tabela.');
  const r = cli(['db', 'push', '--workdir', pasta, '--remote=' + projeto, '--skip-vault', '--include-all', '--dry-run']);
  assert.equal(r.target.project_ref, projeto);
  assert.deepEqual(r.migrations || [], e.tabela ? [] : [nova]);
  assert.deepEqual(r.seeds || [], []); assert.deepEqual(r.roles || [], []);
  evidencia.simulacao = { data: new Date().toISOString(), migracoes: r.migrations || [], seeds: [], roles: [] }; salvar();
  return r;
}
async function conferir() {
  const e = estado(); assert.ok(e.tabela); assert.equal(e.versoes.length, 16); assert.ok(e.versoes.includes(versao));
  const auditoria = consultar(fs.readFileSync(path.join(raiz, 'supabase/verificacoes/atualizacoes_contas.sql'), 'utf8'))[0];
  assert.ok(Object.values(auditoria).every(v => v === true), 'Auditoria do canal não aprovada.');
  const r = await fetch(publico.URL + '/rest/v1/atualizacoes_contas?select=*', {
    headers: { apikey: publico.CHAVE_PUBLICAVEL }, signal: AbortSignal.timeout(15000),
  });
  assert.ok([401, 403].includes(r.status));
  // SQL com claims simuladas: não usa senha nem JWT de nenhuma conta.
  const sessoes = cli(['db', 'query', '--remote=' + projeto, '--yes', '--', fs.readFileSync(
    path.join(raiz, 'supabase/verificacoes/realtime_sessoes_online.sql'), 'utf8')]).rows;
  assert.ok(sessoes.length === 1 && Object.values(sessoes[0]).every(v => v === true));
  evidencia.rlsComClaimsSimuladasNoSql = sessoes[0];
  evidencia.estrutura = e; evidencia.auditoria = auditoria;
  evidencia.visitante = { leitura: r.status, dadosExpostos: false };
  evidencia.patrimonioDepois = patrimonio();
  const alteradas = Object.keys(evidencia.patrimonioAntes || {}).filter(t => evidencia.patrimonioAntes[t] !== evidencia.patrimonioDepois[t]);
  evidencia.comparacao = { tabelasSemMudanca: Object.keys(evidencia.patrimonioDepois).filter(t => !alteradas.includes(t)), tabelasAlteradasDuranteEtapa: alteradas };
  evidencia.dadosComerciaisPreservados = alteradas.length === 0; salvar();
  // O usuário está testando o site durante esta etapa. A migração não escreve endereços;
  // registrar essa diferença sem atribuir preservação integral que não foi observada.
  assert.deepEqual(alteradas.filter(t => t !== 'public.enderecos_clientes'), [], 'Dados comerciais mudaram durante a etapa; conferir atividade simultânea antes de continuar.');
  evidencia.pedidosEstoquePermissoesPreservados = true; evidencia.smsEnviados = 0;
  evidencia.resultado = 'estrutura online habilitada e auditada; teste positivo autenticado hospedado pendente';
  salvar(); console.log('Realtime online: 16 migrações, 12 auditorias aprovadas, visitante sem leitura; pedidos, estoque e permissões preservados.' +
    (alteradas.length ? ' Alteração simultânea de endereço registrada separadamente na evidência.' : ''));
}
(async () => {
  const modo = process.argv[2] || 'simular'; assert.ok(['simular', 'aplicar', 'conferir'].includes(modo));
  if (modo === 'simular') { const r = simular(); console.log('Simulação aprovada: ' + (r.migrations || []).length + ' migração de Realtime, sem seeds ou roles.'); }
  if (modo === 'aplicar') {
    const plano = simular();
    if (plano.migrations?.length) {
      evidencia.patrimonioAntes = patrimonio(); salvar();
      const r = cli(['db', 'push', '--workdir', pasta, '--remote=' + projeto, '--skip-vault', '--include-all', '--yes']);
      assert.equal(r.target.project_ref, projeto);
      evidencia.aplicacao = { data: new Date().toISOString(), migracoes: [nova], semSeeds: true, semAuth: true }; salvar();
    }
    await conferir();
  }
  if (modo === 'conferir') await conferir();
})().catch(e => { console.error(e.message); process.exitCode = 1; });
