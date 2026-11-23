/** Inicia somente a pilha local sem imprimir as credenciais retornadas pela CLI. */
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
const resultado = spawnSync(process.execPath, [
  path.join(raiz, 'node_modules', 'supabase', 'dist', 'supabase.js'),
  'start', '--runtime', 'docker', '--eager',
], {
  cwd: raiz,
  env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
  windowsHide: true, encoding: 'utf8', timeout: 180000,
  stdio: ['ignore', 'pipe', 'pipe'],
});

// A saída da CLI pode conter chaves privilegiadas. Não gravar nem imprimir,
// inclusive em caso de falha; o iniciador PowerShell já conferiu o Firewall.
if (resultado.error || resultado.status !== 0) {
  console.error('Não foi possível iniciar o Supabase local. Confira o Docker e tente novamente; dados preservados.');
  process.exitCode = 1;
} else {
  console.log('Supabase local Lua Kids iniciado/conferido. API: http://127.0.0.1:54321; Studio: http://127.0.0.1:54323.');
  console.log('Credenciais mantidas fora da saída. Nenhum projeto hospedado foi solicitado.');
  require('./configurar-limpeza-local.cjs').configurar({ preservarPausa: true }).then(r => {
    if (r.preparada) console.log(r.ativa ? 'Limpeza de comprovantes local configurada a cada 15 minutos.' : 'Limpeza local permanece pausada conforme configuração anterior.');
  }).catch(() => {
    console.error('Banco iniciado, mas a limpeza local precisa de conferência: npm.cmd run limpeza:configurar-local.');
    process.exitCode = 1;
  });
}
