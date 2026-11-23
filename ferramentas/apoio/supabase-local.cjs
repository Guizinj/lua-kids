/** Ferramentas de operador: destino local obrigatório e saídas sensíveis só em memória. */
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const raiz = path.resolve(__dirname, '../..');
const cli = path.join(raiz, 'node_modules/supabase/dist/supabase.js');
function executarCli(argumentos) {
  try {
    return execFileSync(process.execPath, [cli, ...argumentos], {
      cwd: raiz, encoding: 'utf8', windowsHide: true, timeout: 30000,
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch { throw new Error('Operação local não concluída. Confira o ambiente e os arquivos; detalhes sensíveis não são impressos.'); }
}
function obterAmbienteLocal({ privilegiado = false } = {}) {
  const resultado = JSON.parse(executarCli(['status', '--output-format', 'json']));
  const estado = resultado.env || resultado.data?.env || resultado.result?.env || resultado;
  const banco = new URL(estado.DB_URL);
  if (new URL(estado.API_URL).origin !== 'http://127.0.0.1:54321' ||
      banco.hostname !== '127.0.0.1' || banco.port !== '54322')
    throw new Error('Destino recusado: esta ferramenta aceita somente o Docker local da Lua Kids.');
  const chave = estado.PUBLISHABLE_KEY || estado.ANON_KEY;
  if (!chave) throw new Error('Chave pública local indisponível.');
  const configuracao = { url: estado.API_URL, chave };
  if (privilegiado) {
    configuracao.chaveOperador = estado.SERVICE_ROLE_KEY || estado.SECRET_KEY;
    if (!configuracao.chaveOperador) throw new Error('Credencial de operador local indisponível.');
  }
  return configuracao;
}
function executarSqlLocal(sql, { somenteLeitura = false } = {}) {
  // Confere o destino a cada chamada. A CLI fixada usa local por padrão;
  // argumentos remotos não são aceitos por esta função.
  obterAmbienteLocal();
  // O separador permite SQL iniciado por comentário "--" sem interpretá-lo como flag.
  return executarCli(['db', 'query', ...(somenteLeitura ? ['--read-only'] : []), '--', sql]);
}
const literalSql = texto => "'" + String(texto).replace(/'/g, "''") + "'";
module.exports = { raiz, obterAmbienteLocal, executarSqlLocal, literalSql };
