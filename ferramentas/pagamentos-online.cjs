/** Promove apenas pagamento/motivos ao projeto conhecido. Padrão: simulação sem escrita remota. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { executarSqlLocal } = require('./apoio/supabase-local.cjs');
const raiz = path.resolve(__dirname, '..'), projeto = 'emzmtlpibcripzhzgrgx';
const pasta = path.join(raiz, '.cache/pagamentos-online');
const arquivo = path.join(raiz, 'supabase/evidencias/20261205_pagamentos_online.json');
const ler = nome => fs.readFileSync(path.join(raiz, nome), 'utf8');
const hash = dados => createHash('sha256').update(dados).digest('hex');
const anterior = JSON.parse(ler('supabase/evidencias/20261204_realtime_online.json'));
const local = JSON.parse(ler('supabase/evidencias/20261205_motivos_local.json'));
const novas = ['20261205000000_registrar_pagamento_pedidos.sql', '20261205000100_motivos_visiveis_pedidos.sql'];
const antigas = anterior.migracoes.map(m => m.nome).sort(), nomes = [...antigas, ...novas].sort();
const contexto = { window: {} };
vm.runInNewContext(ler('js/configuracao.js'), contexto);
const publico = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(publico.URL, 'https://' + projeto + '.supabase.co');
assert.equal(publico.AMBIENTE, 'desenvolvimento');
assert.equal(anterior.projeto, projeto); assert.equal(antigas.length, 16);
assert.equal(local.resultado, 'aprovado'); assert.equal(local.dadosAnterioresPreservados, true);
const evidencia = fs.existsSync(arquivo) ? JSON.parse(ler(path.relative(raiz, arquivo))) : {
  projeto, limites: [
    'Migra estrutura e regras, sem copiar pedidos, contas, senhas ou configurações do Docker.',
    'Não publica no GitHub Pages; a publicação do frontend é feita pelo usuário.',
    'Não altera Twilio, CAPTCHA, Auth, armazenamento, coleta ou permissões administrativas.',
    'Testes SQL usam claims simuladas e transações revertidas; não equivalem a teste autenticado no navegador hospedado.',
  ],
};
function cli(args, { json = true } = {}) {
  try {
    const saida = execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
      '--output-format', 'json', ...args], { cwd: raiz, encoding: 'utf8', windowsHide: true,
      timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' } });
    return json ? JSON.parse(saida) : saida;
  } catch { throw new Error('Operação online não concluída; conexão, credenciais e resposta bruta omitidas.'); }
}
const consultar = sql => cli(['db', 'query', '--remote=' + projeto, '--read-only', '--', sql]).rows;
const salvar = () => { evidencia.atualizadoEm = new Date().toISOString(); fs.writeFileSync(arquivo, JSON.stringify(evidencia, null, 2) + '\n'); };
function estado() {
  return consultar(`select
    (select jsonb_agg(version order by version) from supabase_migrations.schema_migrations) versoes,
    (select coalesce(jsonb_agg(schemaname||'.'||tablename order by schemaname,tablename),'[]')
      from pg_publication_tables where pubname='supabase_realtime') publicadas,
    (select count(*) from auth.users) contas,
    (select count(*) from privado.administradores where ativo) administradores,
    (select count(*) from public.pedidos_clientes) pedidos,
    to_regprocedure('public.cancelar_pedido(uuid,uuid)') is not null cancelamento_antigo,
    to_regprocedure('public.cancelar_pedido(uuid,uuid,text)') is not null cancelamento_com_motivo,
    to_regprocedure('public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text)') is not null pagamento`)[0];
}
function patrimonio() {
  const tabelas = consultar(`select schemaname||'.'||tablename nome from pg_tables
    where schemaname in ('public','privado') and tablename not in ('atualizacoes_contas','alteracoes_pagamentos_pedidos') order by 1`).map(t => t.nome);
  assert.ok(tabelas.length > 10 && tabelas.every(t => /^[a-z_]+\.[a-z_]+$/.test(t)));
  const lista = [...tabelas, 'storage.objects', 'storage.buckets'];
  // Compara colunas anteriores: as novas colunas recebem defaults, sem mudar dados comerciais.
  const registro = t => t === 'public.pedidos_clientes' ? `to_jsonb(r)-array['pagamento_status','pagamento_recebido_em','pagamento_versao','pagamento_correcao_motivo','pagamento_corrigido_em','cancelamento_motivo']`
    : t === 'privado.cancelamentos_pedidos' ? "to_jsonb(r)-'motivo'" : 'to_jsonb(r)';
  const hashes = consultar('select ' + lista.map((t, i) => `(select md5(coalesce(jsonb_agg(${registro(t)} order by (${registro(t)})::text)::text,'[]')) from ${t} r) t${i}`).join(','))[0];
  const auth = consultar(`select
    (select md5(coalesce(jsonb_agg(id::text order by id)::text,'[]')) from auth.users) contas,
    (select md5(coalesce(jsonb_agg(to_jsonb(a) order by usuario_id)::text,'[]')) from privado.administradores a) administradores,
    (select jsonb_build_object('valor',last_value::text,'usada',is_called) from public.pedidos_clientes_numero_seq) sequencia`)[0];
  return { tabelas: Object.fromEntries(lista.map((t, i) => [t, hashes['t' + i]])), ...auth };
}
function preparar() {
  const destino = path.join(pasta, 'supabase/migrations'); fs.mkdirSync(destino, { recursive: true });
  assert.ok(fs.readdirSync(destino).every(n => nomes.includes(n)), 'Migração fora do escopo.');
  evidencia.migracoes = nomes.map(nome => {
    const relativo = 'supabase/migrations/' + nome, bytes = fs.readFileSync(path.join(raiz, relativo));
    const esperado = novas.includes(nome) ? local.sha256[relativo] : anterior.migracoes.find(m => m.nome === nome).sha256;
    assert.equal(hash(bytes), esperado, 'SQL diverge do que foi conferido: ' + nome);
    fs.writeFileSync(path.join(destino, nome), bytes); return { nome, sha256: esperado };
  });
  // Nunca usar o config.toml local: contém OTPs e segredo público de CAPTCHA de testes.
  fs.writeFileSync(path.join(pasta, 'supabase/config.toml'), 'project_id = "lua-kids-pagamentos-online"\n[db.seed]\nenabled = false\nsql_paths = []\n');
}
function conferirLocal() {
  for (const nome of ['pagamentos_pedidos', 'motivos_pedidos']) {
    const r = JSON.parse(executarSqlLocal(ler('supabase/verificacoes/' + nome + '.sql'), { somenteLeitura: true })).rows;
    assert.equal(r.length, 1); assert.ok(Object.values(r[0]).every(v => v === true), 'Auditoria local recusada: ' + nome);
  }
  // As funções de autorização herdadas precisam ser as mesmas que foram testadas localmente.
  const sql = `select p.oid::regprocedure::text assinatura,md5(pg_get_functiondef(p.oid)) definicao
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
    and p.proname in ('consultar_sessao_comprovante','consultar_acesso_administrativo','confirmar_pedido','registrar_pedido') order by 1`;
  const remoto = consultar(sql), docker = JSON.parse(executarSqlLocal(sql, { somenteLeitura: true })).rows;
  assert.ok(remoto.length >= 3); assert.deepEqual(remoto, docker, 'Dependências de autorização divergem entre local e online.');
  evidencia.auditoriaLocal = true; evidencia.dependenciasIguais = remoto;
}
function simular() {
  preparar(); conferirLocal(); const e = estado();
  const esperadas = (e.pagamento ? nomes : antigas).map(n => n.slice(0, 14)).sort();
  assert.deepEqual(e.versoes, esperadas, 'Histórico remoto fora do conjunto conferido.');
  assert.deepEqual(e.publicadas, ['public.atualizacoes_contas']);
  assert.equal(e.cancelamento_antigo, !e.pagamento); assert.equal(e.cancelamento_com_motivo, e.pagamento);
  const r = cli(['db', 'push', '--workdir', pasta, '--remote=' + projeto, '--skip-vault', '--include-all', '--dry-run']);
  assert.equal(r.target.project_ref, projeto);
  assert.deepEqual(r.migrations || [], e.pagamento ? [] : novas);
  assert.deepEqual(r.seeds || [], []); assert.deepEqual(r.roles || [], []);
  evidencia.estado = e; evidencia.simulacao = { data: new Date().toISOString(), migracoes: r.migrations || [], seeds: [], roles: [] };
  evidencia.patrimonioConferido = patrimonio(); salvar(); return r;
}
async function conferirPublicacao() {
  const base = 'https://guizinj.github.io/lua-kids/';
  const testeContrato = JSON.parse(ler('supabase/evidencias/20261205_contrato_transicao_online.json'));
  assert.equal(testeContrato.resultado, 'aprovado');
  for (const [nome, esperado] of Object.entries(testeContrato.sha256))
    assert.equal(hash(fs.readFileSync(path.join(raiz, nome))), esperado, 'Interface alterada após testar o contrato: ' + nome);
  const html = ler('index.html');
  const nomesPublicos = ['index.html', ...new Set([...html.matchAll(/(?:src|href)="([^"#]+)"/g)]
    .map(m => m[1].split(/[?#]/,1)[0]).filter(n => /^(?:js|estilos)\/[a-zA-Z0-9_./-]+\.(?:js|css)$/.test(n)))];
  assert.ok(nomesPublicos.includes('js/configuracao-autenticacao.js') && nomesPublicos.includes('js/servicos/autenticacao.js'));
  const normalizar = bytes => String(bytes).replace(/\r\n/g,'\n');
  const publicadas = [], divergentes = [], versaoConsulta = randomUUID();
  let proxima = 0;
  async function trabalhador() {
    while (proxima < nomesPublicos.length) {
      const nome = nomesPublicos[proxima++];
      try {
        const r = await fetch(base + nome + '?conferencia=' + versaoConsulta, {
          cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000) });
        if (r.status !== 200) { divergentes.push({ arquivo: nome, status: r.status }); continue; }
        const esperado = hash(normalizar(ler(nome))), recebido = hash(normalizar(await r.text()));
        if (recebido !== esperado) { divergentes.push({ arquivo: nome, conteudo: 'versão diferente' }); continue; }
        publicadas.push({ arquivo: nome, sha256: esperado });
      } catch { divergentes.push({ arquivo: nome, conteudo: 'leitura não concluída' }); }
    }
  }
  await Promise.all(Array.from({ length: 4 }, trabalhador));
  if (divergentes.length) {
    evidencia.publicacaoPendente = { data: new Date().toISOString(), arquivos: divergentes.sort((a,b)=>a.arquivo.localeCompare(b.arquivo)) };
    salvar(); throw new Error('Publique a interface de transição antes de migrar o banco: ' + divergentes.length + ' arquivos ainda não conferidos.');
  }
  delete evidencia.publicacaoPendente;
  evidencia.publicacaoConferida = { data: new Date().toISOString(), origem: base, arquivos: publicadas.sort((a,b)=>a.arquivo.localeCompare(b.arquivo)),
    normalizacao: 'Somente CRLF/LF; conteúdo deve coincidir.' }; salvar();
}
async function conferir() {
  const e = estado(); assert.equal(e.pagamento, true); assert.equal(e.cancelamento_antigo, false);
  assert.deepEqual(e.versoes, nomes.map(n => n.slice(0, 14)).sort());
  assert.deepEqual(e.publicadas, ['public.atualizacoes_contas']);
  evidencia.estado = e; evidencia.bancoOnlineAlterado = Boolean(evidencia.aplicacao);
  evidencia.resultado = 'migrações aplicadas; conferência final em andamento'; salvar();
  const sqlFuncoes = `select p.oid::regprocedure::text assinatura,md5(pg_get_functiondef(p.oid)) definicao
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
    and p.proname in ('registrar_pagamento_pedido','cancelar_pedido','avancar_pedido') order by 1`;
  const funcoesRemotas = consultar(sqlFuncoes);
  assert.deepEqual(funcoesRemotas, JSON.parse(executarSqlLocal(sqlFuncoes, { somenteLeitura: true })).rows,
    'As funções online devem coincidir com as testadas no Docker.');
  evidencia.funcoesConferidas = funcoesRemotas;
  evidencia.auditorias = {};
  for (const nome of ['pagamentos_pedidos', 'motivos_pedidos', 'atualizacoes_contas', 'pedidos_clientes', 'administracao_pedidos', 'cancelamento_pedidos', 'andamento_pedidos', 'entregas_pedidos', 'comprovantes_pedidos']) {
    const r = consultar(ler('supabase/verificacoes/' + nome + '.sql'));
    assert.equal(r.length, 1);
    assert.ok(Object.values(r[0]).every(v => v === true), 'Auditoria online recusada: ' + nome);
    evidencia.auditorias[nome] = r[0];
  }
  salvar();
  const recusas = [];
  for (const tabela of ['pedidos_clientes', 'itens_pedidos_clientes', 'atualizacoes_contas', 'entregas_pedidos', 'comprovantes_pedidos']) {
    const r = await fetch(publico.URL + '/rest/v1/' + tabela + '?select=*&limit=1', {
      headers: { apikey: publico.CHAVE_PUBLICAVEL }, signal: AbortSignal.timeout(15000) });
    assert.ok([401,403].includes(r.status), 'Visitante não pode consultar: ' + tabela);
    recusas.push({ tabela, status: r.status });
  }
  evidencia.visitante = recusas;
  const headers = { apikey: publico.CHAVE_PUBLICAVEL, 'Content-Type': 'application/json' };
  const settings = await fetch(publico.URL + '/auth/v1/settings', { headers, signal: AbortSignal.timeout(15000) });
  assert.equal(settings.status, 200); const auth = await settings.json();
  assert.equal(auth.external.phone, true); assert.equal(auth.external.email, false); assert.equal(auth.phone_autoconfirm, false);
  evidencia.autenticacao = { telefone: true, email: false, confirmacaoTelefone: true, recusasCaptcha: [] };
  for (const captcha of ['ausente','invalido']) {
    const r = await fetch(publico.URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers,
      body: JSON.stringify({ phone: '+12025550199', password: 'ContaInexistente-' + randomUUID(),
        ...(captcha === 'invalido' ? { gotrue_meta_security: { captcha_token: 'captcha-invalido-de-verificacao' } } : {}) }),
      signal: AbortSignal.timeout(15000) });
    const d = await r.json(); assert.equal(r.status, 400); assert.equal(d.error_code, 'captcha_failed'); assert.ok(!d.access_token);
    evidencia.autenticacao.recusasCaptcha.push({ captcha, status: r.status, sessao: false });
  }
  const teste = ler('supabase/verificacoes/pagamentos_sessoes.sql');
  const aprovado = JSON.parse(ler('supabase/evidencias/20261205_pagamento_sessoes_local.json'));
  assert.equal(aprovado.resultado, 'aprovado'); assert.equal(hash(teste), aprovado.sha256);
  const antesTeste = patrimonio();
  const contasAntes = consultar('select (select count(*) from auth.users) contas,(select count(*) from auth.sessions) sessoes')[0];
  const saidaTeste = cli(['db','query','--remote=' + projeto,'--yes','--',teste], { json: false }).trim();
  // A CLI local imprime DO; o gateway remoto retorna JSON com rows vazio.
  // Erros SQL continuam recusados pelo exit code da CLI, sem interpretar avisos como instruções.
  if (saidaTeste !== 'DO') {
    const respostaTeste = JSON.parse(saidaTeste);
    assert.ok(Array.isArray(respostaTeste.rows) && !respostaTeste.error, 'Resposta inesperada do teste SQL.');
    assert.deepEqual(respostaTeste.rows, []);
  }
  assert.deepEqual(patrimonio(), antesTeste, 'Teste SQL deve reverter todos os registros e preservar sequência.');
  assert.deepEqual(consultar('select (select count(*) from auth.users) contas,(select count(*) from auth.sessions) sessoes')[0], contasAntes);
  evidencia.testeTransacional = { aprovado: true, sha256: hash(teste), claimsSimuladas: true, fixturesRevertidas: true,
    contasSessoesPreservadas: true, sequenciaPreservada: true, smsEnviados: 0 };
  evidencia.patrimonioDepois = patrimonio();
  if (evidencia.patrimonioAntes) assert.deepEqual(evidencia.patrimonioDepois, evidencia.patrimonioAntes, 'Atividade simultânea ou divergência: conferir antes de continuar.');
  evidencia.estado = e; evidencia.dadosComerciaisPreservados = Boolean(evidencia.patrimonioAntes);
  evidencia.smsEnviados = 0; evidencia.publicacaoFrontend = Boolean(evidencia.publicacaoConferida);
  evidencia.publicacaoPeloUsuario = Boolean(evidencia.publicacaoConferida);
  evidencia.bancoOnlineAlterado = Boolean(evidencia.aplicacao);
  evidencia.resultado = 'banco online migrado e auditado; interface publicada e conferida; teste autenticado hospedado pendente'; salvar();
}
async function executar(modo) {
  assert.ok(['simular','aplicar','conferir','conferir-publicacao'].includes(modo), 'Use simular, aplicar, conferir ou conferir-publicacao.');
  if (modo === 'simular') { const r = simular(); console.log('Simulação aprovada: ' + r.migrations.length + ' migrações, sem seed, roles ou configuração de Auth.'); }
  if (modo === 'aplicar') {
    // Ordem obrigatória: versão de transição publicada e conferida, depois alteração de contrato SQL.
    // A primeira tentativa foi bloqueada pela revisão automática por incompatibilidade com o site antigo.
    await conferirPublicacao();
    const plano = simular();
    if (plano.migrations.length) {
      evidencia.patrimonioAntes = patrimonio();
      // Backup privado de dados comerciais anteriores, sem auth.users, sessões ou credenciais.
      const backup = path.join(pasta, 'backup-' + randomUUID() + '.json');
      const tabelas = Object.keys(evidencia.patrimonioAntes.tabelas);
      const dados = consultar('select ' + tabelas.map((t, i) => `(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from ${t} r) t${i}`).join(','))[0];
      fs.writeFileSync(backup, JSON.stringify({ projeto, data: new Date().toISOString(), dados: Object.fromEntries(tabelas.map((t,i) => [t,dados['t'+i]])) }));
      evidencia.backup = { arquivo: path.relative(raiz, backup).replaceAll('\\','/'), sha256: hash(fs.readFileSync(backup)) }; salvar();
      assert.deepEqual(patrimonio(), evidencia.patrimonioAntes, 'Dados mudaram durante a preparação.');
      const r = cli(['db', 'push', '--workdir', pasta, '--remote=' + projeto, '--skip-vault', '--include-all', '--yes']);
      assert.equal(r.target.project_ref, projeto);
      evidencia.aplicacao = { data: new Date().toISOString(), migracoes: novas, semSeeds: true, semAuth: true }; salvar();
    }
    await conferir(); console.log('Banco online: pagamento/motivos auditados e dados anteriores preservados. Interface publicada e conferida; falta a conferência autenticada no navegador.');
  }
  if (modo === 'conferir-publicacao') { await conferirPublicacao(); console.log('Interface de transição publicada e conferida.'); }
  if (modo === 'conferir') { await conferir(); console.log('Banco online conferido.'); }
}
if (require.main === module) executar(process.argv[2] || 'simular').catch(e => { console.error(e.message); process.exitCode = 1; });
module.exports = { executar };
