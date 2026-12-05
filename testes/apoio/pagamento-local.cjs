/** Preparação de fixtures antigas: recebimento explícito, somente no Docker local. */
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { obterAmbienteLocal } = require('../../ferramentas/apoio/supabase-local.cjs');
module.exports = async (sessao, pedidoId) => {
  const ambiente = obterAmbienteLocal();
  const headers = { apikey: ambiente.chave, Authorization: 'Bearer ' + sessao.access_token, 'Content-Type': 'application/json' };
  const leitura = await fetch(ambiente.url + '/rest/v1/pedidos_clientes?select=pagamento_status,pagamento_versao&id=eq.' + pedidoId,
    { headers, signal: AbortSignal.timeout(15000) });
  assert.equal(leitura.status, 200);
  const [pedido] = await leitura.json(); assert.ok(pedido);
  if (pedido.pagamento_status === 'pago') return;
  const resposta = await fetch(ambiente.url + '/rest/v1/rpc/registrar_pagamento_pedido', {
    method: 'POST', headers, body: JSON.stringify({ p_administrador_id: sessao.user.id, p_pedido_id: pedidoId,
      p_operacao_id: randomUUID(), p_versao_base: pedido.pagamento_versao, p_acao: 'receber' }), signal: AbortSignal.timeout(15000),
  });
  assert.equal(resposta.status, 200, 'Registrar pagamento fictício antes do andamento.');
};
