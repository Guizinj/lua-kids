/**
 * Confere a recusa de leitura de perfis/endereços por visitante no desenvolvimento online.
 * Usa a chave publicável; não cria sessões, importa registros ou envia SMS.
 * Não substitui os testes autenticados A/B, de escrita, CAPTCHA e limites.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function verificarLeituraVisitante() {
  const contexto = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'configuracao.js'), 'utf8'), contexto);
  const configuracao = contexto.window.LuaKids.configuracao.SUPABASE;
  assert.equal(configuracao.AMBIENTE, 'desenvolvimento');
  const endereco = new URL(configuracao.URL);
  assert.equal(endereco.origin, 'https://emzmtlpibcripzhzgrgx.supabase.co');
  assert.ok(configuracao.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));

  for (const [tabela, identidade] of [['perfis_clientes', 'id'], ['enderecos_clientes', 'cliente_id']]) {
    const consulta = new URL('/rest/v1/' + tabela, endereco);
    consulta.searchParams.set('select', identidade);
    consulta.searchParams.set('limit', '1');
    const resposta = await fetch(consulta, {
      headers: { apikey: configuracao.CHAVE_PUBLICAVEL },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    assert.ok([401, 403].includes(resposta.status),
      `Esperada recusa de acesso por visitante em ${tabela}; recebido HTTP ${resposta.status}. Conteúdo não exibido.`);
    const resultado = await resposta.json();
    assert.equal(resultado.code, '42501', 'Esperada recusa por permissão do banco. Conteúdo não exibido.');
    console.log(`OK: API online recusou GET /rest/v1/${tabela} para visitante: HTTP ${resposta.status}, código 42501.`);
  }
  console.log('Verificado somente acesso anônimo de leitura. Clientes A/B, escrita e proteções de abuso continuam pendentes online.');
}

verificarLeituraVisitante().catch((erro) => {
  console.error('Falha na conferência de leitura anônima online:', erro.message);
  process.exitCode = 1;
});
