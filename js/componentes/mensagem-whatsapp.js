/**
 * Prévia das mensagens manuais de atendimento; não usa API de disparo automático.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { selecionar, escaparHTML, formatarDinheiro, somenteDigitos } = LuaKids.utilitarios;
  const { obterEstado } = LuaKids.armazenamento;
  const { WHATSAPP_LOJA, ROTULOS_STATUS } = LuaKids.configuracao;
  const { montarIcone } = LuaKids.icones;
  let mensagemSugerida = '', destinatario = '';

  /** Usa o andamento registrado, sem deduzir pagamento, prazo ou envio pelos campos preenchidos. */
  function montarAviso(pedido) {
    const dados = LuaKids.despachos.obter(pedido);
    const introducao = `Olá, ${pedido.customer.name}! `;
    const numero = pedido.id;
    const mensagens = {
      aguardando: `Recebemos seu pedido ${numero}! Estamos conferindo a disponibilidade. Vamos combinar o pagamento e a entrega pelo atendimento.`,
      confirmado: `Seu pedido ${numero} foi confirmado! Vamos combinar os próximos passos pelo atendimento.`,
      preparando: `Seu pedido ${numero} está em preparação. Avisaremos quando sair para entrega ou for despachado.`,
      entregue: `Seu pedido ${numero} foi entregue! Obrigada por comprar na Lua Kids! 💕`,
      cancelado: `Seu pedido ${numero} foi cancelado. Para esclarecer os detalhes, fale com a gente.`,
    };
    if (pedido.status !== 'enviado') return introducao + (mensagens[pedido.status] || `Confira o andamento do seu pedido ${numero} com a loja.`);
    const envios = {
      local: `Seu pedido ${numero} saiu para entrega com nossa equipe. A entrega em Caruaru é gratuita.`,
      correios: `Seu pedido ${numero} foi despachado pelos Correios.`,
      transportadora: `Seu pedido ${numero} foi despachado pela ${dados.nome || 'transportadora combinada'}.`,
      loteiro: `Seu pedido ${numero} foi despachado com ${dados.nome || 'o loteiro combinado'}, conforme combinamos.`,
      combinar: `Seu pedido ${numero} foi enviado. As informações do transporte serão combinadas pelo atendimento.`,
    };
    const linhas = [introducao + envios[dados.tipo]];
    if (dados.nome && ['local', 'correios', 'combinar'].includes(dados.tipo)) linhas.push('Responsável ou empresa: ' + dados.nome);
    if (dados.codigo) linhas.push('Código de rastreio: ' + dados.codigo);
    if (dados.link) linhas.push('Acompanhe: ' + dados.link);
    if (dados.orientacoes) linhas.push('Informações para recebimento: ' + dados.orientacoes);
    if (pedido.attachment) linhas.push('O comprovante de despacho está disponível nos detalhes do seu pedido.');
    linhas.push('Qualquer dúvida, fale com a gente! 💕');
    return linhas.join('\n\n');
  }

  /** O link sempre acompanha o texto atual. Preparar/abrir não registra um envio. */
  function atualizarLink() {
    const campo = selecionar('#message-text'), link = selecionar('#message-whatsapp');
    if (!campo || !link) return;
    const vazio = !campo.value.trim();
    if (vazio) link.removeAttribute('href');
    else link.href = `https://wa.me/${destinatario}?text=${encodeURIComponent(campo.value)}`;
    link.setAttribute('aria-disabled', String(vazio));
    link.tabIndex = vazio ? -1 : 0;
  }

  function restaurarMensagem() {
    const campo = selecionar('#message-text');
    if (!campo || !selecionar('#message-dialog').open) return;
    campo.value = mensagemSugerida;
    atualizarLink();
  }

  /**
   * Mostra um aviso de demonstração fora da mensagem administrativa, pronta para aprovação. O
   * WhatsApp só é aberto se a pessoa clicar no link; o acompanhamento ainda é local.
   */
  function mostrarMensagemWhatsApp(id, kind) {
    const order = kind === 'shipping' && LuaKids.administracao?.ativo ? LuaKids.administracao.obterPedido(id) : kind === 'order' && LuaKids.pedidosConta?.ativo
      ? LuaKids.pedidosConta.obterPedido(id) : obterEstado().orders.find(o => o.id === id);
    if (!order) return;
    const admin = kind === 'shipping';
    let text = admin
      ? montarAviso(order)
      : `DEMONSTRAÇÃO LUA KIDS — não é uma compra real\n\nOlá! Quero avaliar o pedido ${order.id}.\nCliente: ${order.customer.name}\n\n${order.items.map((item) => `${item.quantity} grade(s) de ${item.name} — ${LuaKids.utilitarios.formatarUnidadesModelo(item, item.quantity * item.sizes.length)} — ${formatarDinheiro(item.price * item.quantity)}\nTamanhos: ${item.sizes.join(' / ')} · 1 unidade por tamanho${item.tipoUnidade === 'conjunto' ? '\n' + item.pecasPorUnidade + ' peças por conjunto; cada conjunto conta como 1 peça no mínimo.' : ''}${item.fabric ? '\nTecido: ' + item.fabric + (item.premium ? ' · Premium' : '') : ''}${item.colors?.length ? '\nCores do modelo: ' + item.colors.map((cor) => cor.name).join(', ') + '\n' + LuaKids.cores.obterAvisoCores(item) : ''}`).join('\n')}\n\nTotal: ${order.pieces} peças\nSubtotal dos produtos: ${formatarDinheiro(order.total)}\nEntrega: ${order.delivery.fee === 0 ? 'grátis em Caruaru/PE' : 'a combinar, por conta do cliente'}\nDestino: ${order.customer.city}/${order.customer.uf}\n\nPagamento e disponibilidade a confirmar com a loja.`;
    if (order.real) text = text.replace('DEMONSTRAÇÃO LUA KIDS', LuaKids.autenticacao.ambiente === 'online' ? 'TESTE ONLINE LUA KIDS' : 'TESTE LOCAL LUA KIDS')
      .replace('Cliente: ', `Status: ${ROTULOS_STATUS[order.status]}\nCliente: `);
    const telefone = String(order.customer.phone);
    destinatario = admin ? (telefone.trim().startsWith('+') ? '' : '55') + somenteDigitos(telefone) : WHATSAPP_LOJA;
    mensagemSugerida = text;
    selecionar('#message-dialog').innerHTML =
      `<h2 id="message-title">Mensagem pronta, com você no controle.</h2><div class="notice">Esta é uma demonstração. Nenhuma mensagem é enviada automaticamente.${admin ? ' Os clientes de exemplo têm números fictícios. O texto abaixo simula o atendimento real para aprovação.' : ''}</div><label class="visually-hidden" for="message-text">Texto da mensagem</label><textarea id="message-text">${escaparHTML(text)}</textarea><button class="text-link restaurar-mensagem" type="button" data-action="message-restore">Restaurar texto sugerido</button><div class="dialog-actions"><button class="button secondary" data-action="message-close">Voltar</button><a id="message-whatsapp" class="button" target="_blank" rel="noopener noreferrer">Abrir WhatsApp ${montarIcone('arrow')}</a></div><p class="small-print">Edite antes de abrir. O envio é manual no WhatsApp. Nesta prévia, os dados do pedido são consultados somente neste navegador.</p>`;
    atualizarLink();
    selecionar('#message-dialog').showModal();
  }
  LuaKids.whatsapp = { mostrarMensagemWhatsApp, atualizarLink, restaurarMensagem };
})();
