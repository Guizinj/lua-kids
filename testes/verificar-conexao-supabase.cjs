/**
 * Consulta somente configurações públicas do Auth do projeto de desenvolvimento.
 * Não cria usuários, não envia SMS e não lê ou grava dados de clientes.
 * Execute da raiz: node testes/verificar-conexao-supabase.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function verificarConexao() {
  const contexto = { window: {} };
  const arquivo = path.join(__dirname, '..', 'js', 'configuracao.js');
  vm.runInNewContext(fs.readFileSync(arquivo, 'utf8'), contexto);
  const configuracao = contexto.window.LuaKids.configuracao.SUPABASE;
  assert.equal(configuracao.AMBIENTE, 'desenvolvimento');
  const endereco = new URL(configuracao.URL);
  assert.equal(endereco.protocol, 'https:');
  assert.equal(endereco.hostname, 'emzmtlpibcripzhzgrgx.supabase.co');
  assert.ok(configuracao.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));

  const resposta = await fetch(new URL('/auth/v1/settings', endereco), {
    headers: { apikey: configuracao.CHAVE_PUBLICAVEL },
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(resposta.status, 200, `Consulta pública do Auth retornou HTTP ${resposta.status}.`);
  const dados = await resposta.json();
  assert.equal(typeof dados.external?.phone, 'boolean');
  console.log('OK: chamada direta GET /auth/v1/settings retornou HTTP 200 com a chave publicável.');
  console.log(`Login por telefone habilitado: ${dados.external.phone ? 'sim' : 'não'}.`);
  console.log('Este resultado não verifica login, provedor de SMS, CAPTCHA, RLS ou permissões de clientes.');
}

verificarConexao().catch((erro) => {
  console.error('Falha ao verificar a conexão:', erro.message);
  process.exitCode = 1;
});
