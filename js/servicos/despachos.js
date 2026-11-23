/** Dados manuais de entrega da prévia. Não grava no Supabase nem consulta transportadoras. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const tipos = Object.freeze({ local: 'Entrega da loja', correios: 'Correios',
    transportadora: 'Transportadora', loteiro: 'Loteiro', combinar: 'A combinar' });
  const limites = { nome: 120, codigo: 120, link: 2048, orientacoes: 1000 };
  const entregaLocal = pedido => LuaKids.entrega.calcularEntrega(pedido.customer).type === 'local';

  /** Links externos são opcionais; nunca aceitar scripts, credenciais ou endereços relativos. */
  function validarLink(valor) {
    const texto = String(valor || '').trim();
    if (!texto) return '';
    try {
      if (texto.length > limites.link || !/^https:\/\//i.test(texto) || /[\u0000-\u0020\u007f\\]/.test(texto)) throw new Error();
      const url = new URL(texto);
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || url.href.length > limites.link) throw new Error();
      return url.href;
    } catch { throw new Error('Informe um link de rastreamento completo começando com https://, sem usuário ou senha.'); }
  }

  /** Históricos sem despacho continuam legíveis. Dados inválidos não viram links clicáveis. */
  function obter(pedido) {
    const salvo = pedido.delivery?.despacho || {};
    const tipo = entregaLocal(pedido) ? 'local' :
      Object.hasOwn(tipos, salvo.tipo) && salvo.tipo !== 'local' ? salvo.tipo : 'combinar';
    const dados = { tipo };
    for (const [campo, limite] of Object.entries(limites))
      dados[campo] = typeof salvo[campo] === 'string' && !(campo === 'link' && salvo[campo].trim().length > limite)
        ? salvo[campo].trim().slice(0, limite) : '';
    try { dados.link = validarLink(dados.link); } catch { dados.link = ''; }
    return dados;
  }

  /** A validação de interface é compartilhada; pedidos reais também são validados no banco. */
  function preparar(pedido, valores) {
    const tipo = entregaLocal(pedido) ? 'local' : String(valores.tipo || 'combinar');
    if (!Object.hasOwn(tipos, tipo) || (!entregaLocal(pedido) && tipo === 'local'))
      throw new Error('Escolha o transporte combinado para este destino.');
    const dados = { tipo };
    for (const [campo, limite] of Object.entries(limites)) {
      dados[campo] = String(valores[campo] || '').trim();
      if (dados[campo].length > limite) throw new Error('O campo de entrega ultrapassa o tamanho permitido.');
    }
    dados.link = validarLink(dados.link);
    return dados;
  }

  function salvar(id, valores) {
    if (LuaKids.pedidosConta?.ativo || LuaKids.administracao?.ativo)
      throw new Error('Os dados de entrega desta etapa são exclusivos da demonstração.');
    LuaKids.armazenamento.alterarEstado(copia => {
      const pedido = copia.orders.find(item => item.id === id);
      if (!pedido || pedido.real) throw new Error('Pedido demonstrativo não encontrado.');
      pedido.delivery.despacho = preparar(pedido, valores);
    });
  }

  LuaKids.despachos = { tipos, obter, preparar, salvar, validarLink };
})();
