/** Libera somente a origem conhecida na função existente; não migra SQL nem muda Auth. */
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict'), { execFileSync } = require('node:child_process');
const raiz = path.resolve(__dirname, '..'), projeto = 'emzmtlpibcripzhzgrgx';
const origemLoja = 'https://guizinj.github.io';
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const publico = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(publico.URL, 'https://' + projeto + '.supabase.co'); assert.equal(publico.AMBIENTE, 'desenvolvimento');
function cli(args) {
  try { return JSON.parse(execFileSync(process.execPath, [path.join(raiz, 'node_modules/supabase/dist/supabase.js'),
    '--output-format', 'json', ...args], { cwd: raiz, encoding: 'utf8', windowsHide: true, timeout: 90000,
    stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' } }));
  } catch (e) {
    let codigo = 'indisponivel';
    try { const c = JSON.parse(String(e.stdout || '')).error?.code; if (/^[A-Za-z]{1,60}Error$/.test(c || '')) codigo = c; } catch {}
    throw new Error('Operação online não concluída (' + codigo + '); credenciais e resposta bruta omitidas.');
  }
}
const consultar = sql => cli(['db', 'query', '--remote=' + projeto, '--read-only', '--', sql]).rows;
async function conferir() {
  const estado = consultar(`select
    (select count(*) from supabase_migrations.schema_migrations) migracoes,
    (select not public and file_size_limit=1048576 and allowed_mime_types=array['image/jpeg']
      from storage.buckets where id='comprovantes-despacho') bucket_privado`)[0];
  assert.equal(estado.migracoes, 16); assert.equal(estado.bucket_privado, true);
  const auditoria = consultar(fs.readFileSync(path.join(raiz, 'supabase/verificacoes/comprovantes_pedidos.sql'), 'utf8'))[0];
  assert.ok(Object.values(auditoria).every(v => v === true));
  const f = cli(['functions', 'list', '--remote=' + projeto]).functions.find(f => f.slug === 'comprovantes');
  assert.ok(f && f.status === 'ACTIVE' && f.verify_jwt === false);
  const respostas = [];
  for (const origin of [origemLoja, 'https://exemplo.invalid', 'http://localhost:5173', 'null']) {
    for (const method of ['OPTIONS', 'GET']) {
      const r = await fetch(publico.URL + '/functions/v1/comprovantes', { method,
        headers: { apikey: publico.CHAVE_PUBLICAVEL, Origin: origin,
          ...(method === 'OPTIONS' ? { 'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'authorization,apikey,content-type' } : {}) }, signal: AbortSignal.timeout(25000) });
      assert.equal(r.status, origin === origemLoja ? method === 'OPTIONS' ? 204 : 401 : 403);
      assert.equal(r.headers.get('access-control-allow-origin'), origin === origemLoja ? origemLoja : null);
      respostas.push({ origem: origin, metodo: method, status: r.status });
    }
  }
  return { estado, auditoria, funcao: { nome: f.slug, versao: f.version, status: f.status }, cors: respostas };
}
if (require.main === module) (async () => {
  const modo = process.argv[2] || 'conferir'; assert.ok(['habilitar', 'conferir'].includes(modo));
  if (modo === 'habilitar') {
    // Valor público e exato. Não lê ou substitui segredos SUPABASE_/Twilio/CAPTCHA.
    cli(['secrets', 'set', '--remote=' + projeto, '--yes', 'ORIGENS_LOJA=' + origemLoja]);
  }
  const r = await conferir();
  fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261204_comprovantes_ativacao.json'), JSON.stringify({
    data: new Date().toISOString(), projeto, modo, origemLoja, ...r,
    alteracao: 'Somente ORIGENS_LOJA na função existente; nenhuma migração, publicação de função ou alteração de Auth.',
    frontendPublicadoPeloAgente: false, smsEnviados: 0,
  }, null, 2) + '\n');
  console.log('Comprovantes online: bucket privado, auditoria aprovada e CORS restrito ao GitHub Pages.');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
module.exports = { raiz, projeto, publico, origemLoja, cli, consultar };
