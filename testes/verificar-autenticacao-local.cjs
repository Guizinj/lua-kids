const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/**
 * Testa o Supabase Auth real, exclusivamente no ambiente Docker local.
 * Usa dois números fictícios e os códigos fixos de supabase/config.toml.
 * Não usa a configuração hospedada, não envia SMS e não imprime credenciais.
 * Execute com o ambiente iniciado: node testes/verificar-autenticacao-local.cjs
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
const clientes = [
  { nome: 'A', telefone: '+12025550101', codigo: '246810' },
  { nome: 'B', telefone: '+12025550102', codigo: '135790' },
];

/** Lê o estado da CLI somente em memória, sem salvar ou exibir chaves secretas. */
function obterConfiguracaoLocal() {
  let estado;
  try {
    const saida = execFileSync(process.execPath, [
      path.join(raiz, 'node_modules', 'supabase', 'dist', 'supabase.js'),
      'status', '--output-format', 'json',
    ], {
      cwd: raiz,
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
      encoding: 'utf8',
      timeout: 20000,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const resultado = JSON.parse(saida);
    estado = resultado.env || resultado.data?.env || resultado.result?.env || resultado;
  } catch {
    throw new Error('Não foi possível ler o Supabase local. Inicie-o com npm.cmd run banco:iniciar.');
  }
  const endereco = new URL(estado.API_URL);
  assert.equal(endereco.protocol, 'http:');
  assert.equal(endereco.hostname, '127.0.0.1');
  assert.equal(endereco.port, '54321');
  const chave = estado.PUBLISHABLE_KEY || estado.ANON_KEY;
  assert.equal(typeof chave, 'string', 'A CLI não retornou a chave pública local.');
  return { endereco, chave };
}

async function verificarAutenticacao() {
  const { endereco, chave } = obterConfiguracaoLocal();
  const identificadores = new Set();

  /** Faz chamadas somente ao Auth da URL local validada acima. */
  async function consultar(caminho, corpo, token) {
    const resposta = await fetch(new URL('/auth/v1/' + caminho, endereco), {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: {
        apikey: chave,
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(comCaptchaLocal(caminho, corpo)),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    const texto = await resposta.text();
    return { status: resposta.status, dados: texto ? JSON.parse(texto) : null };
  }

  const configuracoes = await consultar('settings');
  assert.equal(configuracoes.status, 200);
  assert.equal(configuracoes.dados.external.phone, true);
  assert.equal(configuracoes.dados.external.email, false);
  console.log('OK: GET /auth/v1/settings confirma telefone ativo e e-mail desativado no ambiente local.');

  for (const cliente of clientes) {
    let tokenAtivo;
    try {
      const envio = await consultar('otp', {
        phone: cliente.telefone, channel: 'sms', create_user: true,
      });
      assert.equal(envio.status, 200,
        `Solicitação do cliente ${cliente.nome}: HTTP ${envio.status}. Se repetiu o teste, aguarde 60 segundos.`);

      const incorreto = await consultar('verify', {
        phone: cliente.telefone, token: '000000', type: 'sms',
      });
      assert.ok([400, 403].includes(incorreto.status), 'Código incorreto deve ser rejeitado.');

      const confirmacao = await consultar('verify', {
        phone: cliente.telefone, token: cliente.codigo, type: 'sms',
      });
      assert.equal(confirmacao.status, 200, 'O código fixo de teste deve confirmar o acesso.');
      tokenAtivo = confirmacao.dados.access_token;
      assert.equal(typeof tokenAtivo, 'string');
      assert.ok(confirmacao.dados.user.phone_confirmed_at);
      assert.equal(confirmacao.dados.user.phone, cliente.telefone.replace('+', ''));
      assert.ok(!identificadores.has(confirmacao.dados.user.id), 'Clientes A e B devem ter identidades diferentes.');
      identificadores.add(confirmacao.dados.user.id);

      const usuario = await consultar('user', undefined, tokenAtivo);
      assert.equal(usuario.status, 200);
      assert.equal(usuario.dados.id, confirmacao.dados.user.id);

      const renovacao = await consultar('token?grant_type=refresh_token', {
        refresh_token: confirmacao.dados.refresh_token,
      });
      assert.equal(renovacao.status, 200, 'A sessão deve permitir renovação.');
      tokenAtivo = renovacao.dados.access_token;
      assert.equal(renovacao.dados.user.id, confirmacao.dados.user.id);

      const saida = await consultar('logout?scope=local', {}, tokenAtivo);
      assert.ok([200, 204].includes(saida.status), 'O encerramento da sessão deve funcionar.');
      tokenAtivo = null;

      const aposSaida = await consultar('token?grant_type=refresh_token', {
        refresh_token: renovacao.dados.refresh_token,
      });
      assert.ok([400, 401, 403].includes(aposSaida.status), 'A sessão encerrada não deve renovar.');
      assert.match(aposSaida.dados.error_code || aposSaida.dados.error || '', /refresh|session|invalid_grant/);
      console.log(`OK: cliente ${cliente.nome}: solicitar, rejeitar código incorreto, confirmar, consultar usuário, renovar e sair; renovação após saída rejeitada.`);
    } finally {
      if (tokenAtivo) await consultar('logout?scope=local', {}, tokenAtivo);
    }
  }
  console.log('Limites: códigos fixos não testam entrega/expiração de SMS. CAPTCHA, RLS, administração e interface ainda estão pendentes.');
  console.log('A saída bloqueia renovação; um token de acesso já emitido pode continuar válido até expirar.');
}

verificarAutenticacao().catch((erro) => {
  console.error('Falha na verificação local:', erro.message);
  process.exitCode = 1;
});
