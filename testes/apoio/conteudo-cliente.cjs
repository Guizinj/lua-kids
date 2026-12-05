/** Verifica a apresentação comercial renderizada; não confunde fixtures com avisos do sistema. */
const assert = require('node:assert/strict');
module.exports = async pagina => {
  const texto = await pagina.avaliar(`document.body.innerText + '\\n' + [...document.querySelectorAll('dialog[open] textarea')].map(c=>c.value).join('\\n')`);
  const indevido = /prévia para avaliação|prévia com conteúdo ilustrativo|pedidos? de teste|estoque demonstrativo|conta de teste|use (?:apenas |somente )?dados fictícios|teste local|ambiente local|banco local|simular outro cliente|aqui ficará o relato|exemplo de apresentação|reiniciar demonstração|quero avaliar o pedido|(?:teste online|teste local|demonstração) lua kids|dados do pedido são consultados somente neste navegador/i;
  assert.ok(!indevido.test(texto), 'Nenhum aviso de avaliação/demonstração no fluxo real: ' + (texto.match(indevido)?.[0] || ''));
  assert.ok(await pagina.avaliar('!document.querySelector(".demo-bar, .depoimentos, [data-action=reset]")'), 'Sem faixa de avaliação, relatos fictícios ou botão de reiniciar.');
};
