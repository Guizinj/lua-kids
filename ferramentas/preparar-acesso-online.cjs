/** Política parcial de senha no desenvolvimento conhecido; sem SMS/contas/seeds. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const raiz = path.resolve(__dirname, '..'), projeto = 'emzmtlpibcripzhzgrgx';
const pasta = path.join(raiz, 'supabase/preparacoes/acesso-online');
const arquivo = path.join(raiz, 'supabase/evidencias/20261204_acesso_online.json');
const permitidos = ['auth.minimum_password_length', 'auth.password_requirements'];
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const publico = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(publico.URL, 'https://' + projeto + '.supabase.co'); assert.equal(publico.AMBIENTE, 'desenvolvimento');
function cli(args) {
  try { return JSON.parse(execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'), '--output-format', 'json', ...args], {
    cwd: raiz, encoding: 'utf8', windowsHide: true, timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
  })); } catch { throw new Error('Operação não concluída. Detalhes/credenciais omitidos.'); }
}
function diferencas() {
  const d = cli(['config', 'diff', '--workdir', pasta, '--remote=' + projeto]);
  assert.equal(d.target.project_ref, projeto);
  const declaradas = d.changes.filter(c => c.declared);
  for (const c of declaradas) {
    assert.ok(permitidos.includes(c.path.join('.')), 'Configuração fora dos dois campos autorizados.');
    assert.equal(c.local, c.path.at(-1) === 'minimum_password_length' ? 10 : 'letters_digits');
  }
  const outras = d.changes.filter(c => !c.declared).map(c => ({ path: c.path, remote: c.remote }));
  // Dados sensíveis não entram na evidência, nem por nome de campo/valor.
  const protecoes = createHash('sha256').update(JSON.stringify(outras)).digest('hex');
  return { declaradas: declaradas.map(c => ({ campo: c.path.join('.'), antes: c.remote, depois: c.local })), protecoes };
}
function patrimonio() {
  const r = cli(['db', 'query', '--remote=' + projeto, '--read-only', '--', `select
    (select count(*) from auth.users) as contas,
    (select count(*) from public.perfis_clientes) as perfis,
    (select count(*) from public.pedidos_clientes) as pedidos,
    (select count(*) from public.entregas_pedidos) as entregas,
    (select md5(jsonb_agg(to_jsonb(p) order by id)::text) from public.produtos p) as catalogo,
    (select md5(jsonb_agg(to_jsonb(f) order by produto_id,ordem)::text) from public.fotos_produtos f) as fotos,
    (select md5(jsonb_agg(to_jsonb(o) order by id)::text) from storage.objects o) as objetos`]);
  return r.rows[0];
}
async function conferirApi() {
  const cabecalhos = { apikey: publico.CHAVE_PUBLICAVEL, 'Content-Type': 'application/json' };
  const r = await fetch(publico.URL + '/auth/v1/settings', { headers: cabecalhos, signal: AbortSignal.timeout(15000) });
  assert.equal(r.status, 200); const c = await r.json();
  assert.equal(c.external.phone, true); assert.equal(c.external.email, false); assert.equal(c.phone_autoconfirm, false);
  const recusas = [];
  for (const captcha of ['ausente', 'invalido']) {
    const resposta = await fetch(publico.URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: cabecalhos,
      body: JSON.stringify({ phone: '+12025550199', password: 'Inexistente-' + require('node:crypto').randomUUID(),
        ...(captcha === 'invalido' ? { gotrue_meta_security: { captcha_token: 'token-invalido-de-teste' } } : {}) }), signal: AbortSignal.timeout(15000) });
    const dados = await resposta.json();
    assert.equal(resposta.status, 400); assert.equal(dados.error_code, 'captcha_failed'); assert.ok(!dados.access_token);
    recusas.push({ captcha, status: resposta.status, erro: dados.error_code, sessao: false });
  }
  return { telefone: true, email: false, confirmacaoTelefone: true, recusas };
}
(async () => {
  const modo = process.argv[2] || 'simular'; assert.ok(['simular', 'aplicar', 'conferir'].includes(modo));
  const antes = diferencas(), dadosAntes = patrimonio();
  if (modo === 'aplicar' && antes.declaradas.length) {
    cli(['config', 'push', '--workdir', pasta, '--remote=' + projeto, '--yes']);
  }
  const depois = diferencas();
  assert.equal(depois.protecoes, antes.protecoes, 'Configurações não declaradas devem permanecer iguais.');
  if (modo !== 'simular') assert.equal(depois.declaradas.length, 0);
  const api = await conferirApi(), dadosDepois = patrimonio(); assert.deepEqual(dadosDepois, dadosAntes);
  const evidencia = { data: new Date().toISOString(), projeto, modo, politicaAplicada: depois.declaradas.length === 0,
    alteracoes: antes.declaradas, outrasConfiguracoesPreservadas: true, antes: dadosAntes, depois: dadosDepois, api,
    smsEnviados: 0, contasCriadas: 0, publicacaoFrontend: false,
    limites: ['Configuração conferida por comparação; política ainda sem teste positivo de cadastro/senha hospedado.',
      'CAPTCHA válido/expirado/reutilizado, SMS real, excesso de limites e A/B/admin online permanecem pendentes.',
      'Comparação das configurações que a CLI expõe; segredos não foram lidos/conferidos e não fazem parte da atualização.',
      'Nenhum segredo ou configuração de Auth do Docker foi enviado ao projeto.'] };
  fs.writeFileSync(arquivo, JSON.stringify(evidencia, null, 2) + '\n');
  console.log(modo === 'simular' ? 'Simulação concluída: somente os dois campos de política de senha declarados.' : 'Política de senha online conferida; demais configurações e dados preservados.');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
