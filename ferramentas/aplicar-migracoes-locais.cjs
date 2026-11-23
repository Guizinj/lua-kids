/** Aplica migrações somente ao ambiente local, sem redefinir ou semear o banco. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
const caminhoCli = path.join(raiz, 'node_modules', 'supabase', 'dist', 'supabase.js');
const ambiente = { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' };

try {
  // O estado contém segredos locais: capturar somente em memória, sem imprimir.
  const resultado = JSON.parse(execFileSync(process.execPath,
    [caminhoCli, 'status', '--output-format', 'json'], {
      cwd: raiz, env: ambiente, encoding: 'utf8', windowsHide: true,
      timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'],
    }));
  const estado = resultado.env || resultado.data?.env || resultado.result?.env || resultado;
  assert.equal(new URL(estado.API_URL).origin, 'http://127.0.0.1:54321');
  const banco = new URL(estado.DB_URL);
  assert.ok(['postgres:', 'postgresql:'].includes(banco.protocol));
  assert.equal(banco.hostname, '127.0.0.1');
  assert.equal(banco.port, '54322');

  // A CLI 3.2.0 fixada usa o banco local por padrão. Nunca passar --remote aqui.
  const saida = execFileSync(process.execPath,
    [caminhoCli, 'db', 'push', '--skip-vault', '--yes'], {
      cwd: raiz, env: ambiente, encoding: 'utf8', windowsHide: true,
      timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'],
    });
  // Não exibe saída/erros da CLI para evitar imprimir conexões ou credenciais.
  assert.equal(typeof saida, 'string');
  console.log('Migrações aplicadas/conferidas no banco local 127.0.0.1:54322. Dados preservados; sem seed.');
} catch {
  console.error('Falha ao conferir/aplicar migrações locais. Confira o ambiente iniciado e os arquivos SQL; nenhuma conexão hospedada foi solicitada.');
  process.exitCode = 1;
}
