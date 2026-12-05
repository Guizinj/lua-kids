/** Próximo passo do pedido autenticado: contato iniciado pela cliente, sem registrar envio. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML, formatarDinheiro } = LuaKids.utilitarios;
  const { montarIcone } = LuaKids.icones;
  const telefone = LuaKids.configuracao.WHATSAPP_LOJA;
  let proximo = null, aberto = null;
  const habilitado = () => LuaKids.autenticacao.pagamentosHabilitados && LuaKids.pedidosConta?.ativo;
  const combinarPagamento = pedido => ['aguardando', 'confirmado'].includes(pedido.status) && pedido.payment?.status === 'pendente';

  /** Consulta exclusivamente o histórico da conta atual, nunca o cache administrativo. */
  function obterPedido(id) {
    if (!habilitado()) return null;
    const conta = LuaKids.autenticacao.obterConta();
    if (!conta.id || !LuaKids.pedidosConta.obterSituacao().pronto) return null;
    const pedido = LuaKids.pedidosConta.obterPedido(id);
    return pedido?.real && pedido.customer.id === LuaKids.autenticacao.chavePerfil(conta.id) ? pedido : null;
  }

  function montarMensagem(pedido) {
    const pagamento = combinarPagamento(pedido);
    const linhas = [pagamento
      ? `Olá, Lua Kids! Registrei o pedido ${pedido.id} no site e quero combinar o pagamento.`
      : `Olá, Lua Kids! Gostaria de falar sobre meu pedido ${pedido.id}.`,
    `Cliente: ${pedido.customer.name}`, ''];
    for (const item of pedido.items) linhas.push(
      `${item.quantity} grade(s) de ${item.name} — ${formatarDinheiro(item.price)} por grade — ${formatarDinheiro(item.price * item.quantity)}`,
      `Tamanhos: ${item.sizes.join(' / ')} · 1 unidade por tamanho`,
      ...(item.tipoUnidade === 'conjunto' ? [`${item.pecasPorUnidade} peças por conjunto; cada conjunto conta como 1 peça no mínimo.`] : []),
    );
    linhas.push('', `Total: ${pedido.pieces} peças`, `Subtotal dos produtos: ${formatarDinheiro(pedido.total)}`,
      `Destino: ${pedido.customer.city}/${pedido.customer.uf}`,
      pedido.delivery.type === 'local' ? 'Entrega gratuita em Caruaru/PE.'
        : 'Transporte fora de Caruaru cobrado à parte, com valor a combinar; não incluído no subtotal dos produtos.');
    if (pagamento) linhas.push('', pedido.status === 'aguardando'
      ? 'A disponibilidade ainda aguarda confirmação da loja. Podemos conferir e combinar o pagamento depois da confirmação?'
      : 'O pedido já foi confirmado pela loja. Podemos combinar o pagamento?');
    return linhas.join('\n');
  }

  function montarBotao(pedido, dialogo = false) {
    return `<button type="button" class="button full contato-pedido-whatsapp" data-action="contato-pedido-abrir" data-id="${escaparHTML(pedido.id)}"${dialogo ? ' autofocus' : ''}>${montarIcone('chat')}${combinarPagamento(pedido) ? 'Combinar pagamento no WhatsApp' : 'Falar com a loja no WhatsApp'}${montarIcone('arrow')}</button>`;
  }

  function montarLembrete(pedido) {
    if (!obterPedido(pedido.id) || !combinarPagamento(pedido)) return '';
    return `<section class="contato-pedido-lembrete" aria-labelledby="contato-lembrete-titulo">
      <div><span class="eyebrow">Próximo passo</span><h2 id="contato-lembrete-titulo">Combine o pagamento com a loja</h2>
      <p>${pedido.status === 'aguardando' ? 'Chame a Lua Kids para conferir a disponibilidade e combinar o pagamento após a confirmação.' : 'Seu pedido foi confirmado. Chame a Lua Kids para combinar o pagamento.'}</p></div>
      ${montarBotao(pedido)}</section>`;
  }

  function montarContato(pedido) {
    return `${montarBotao(pedido)}<p class="small-print">Abre uma mensagem com o resumo do pedido para o WhatsApp da Lua Kids. Você confere e envia por lá.</p>`;
  }

  function fechar() {
    document.querySelector('#contato-pedido-dialog')?.close();
    aberto = null;
  }

  /** Marca apenas uma apresentação de interface após um registro confirmado pelo banco. */
  function aposRegistro(id) {
    if (habilitado()) proximo = { id, conta: LuaKids.autenticacao.obterConta().id };
  }

  function sincronizar(aposNavegacao = false) {
    const rota = LuaKids.navegacao.lerRota().parts;
    const conta = LuaKids.autenticacao.obterConta().id;
    if (aberto) {
      const pedido = obterPedido(aberto.id);
      if (rota[0] !== 'pedido' || rota[1] !== aberto.id || conta !== aberto.conta ||
          !pedido || montarMensagem(pedido) !== aberto.mensagem) fechar();
    }
    if (!proximo) return;
    const alvo = proximo;
    if (conta !== alvo.conta || rota[0] !== 'pedido' || rota[1] !== alvo.id) { proximo = null; return; }
    // Realtime pode renderizar entre a mudança do hash e seu evento. Só abrir depois
    // de o roteador fechar os diálogos da tela anterior; consultas posteriores podem concluir a leitura.
    if (aposNavegacao) alvo.navegacaoConcluida = true;
    if (!alvo.navegacaoConcluida) return;
    const pedido = obterPedido(alvo.id);
    if (!pedido) return; // Uma consulta pendente pode terminar na próxima renderização.
    proximo = null;
    if (!combinarPagamento(pedido)) return;
    const dialogo = document.querySelector('#contato-pedido-dialog');
    const mensagem = montarMensagem(pedido);
    aberto = { ...alvo, mensagem };
    dialogo.innerHTML = `<div class="contato-pedido-selo" aria-hidden="true">${montarIcone('check')}</div>
      <span class="eyebrow">Pedido ${escaparHTML(pedido.id)} registrado</span>
      <h2 id="contato-pedido-titulo">Agora, fale com a Lua Kids</h2>
      <p id="contato-pedido-descricao">${pedido.status === 'aguardando' ? 'Seu pedido está salvo! O próximo passo é chamar a loja no WhatsApp para conferir a disponibilidade e combinar o pagamento.' : 'Seu pedido já foi confirmado! Chame a loja no WhatsApp para combinar o pagamento.'}</p>
      <div class="contato-pedido-valor"><span>Subtotal dos produtos</span><strong>${formatarDinheiro(pedido.total)}</strong>
      <small>${pedido.delivery.type === 'local' ? 'Entrega gratuita em Caruaru/PE.' : 'Transporte cobrado à parte, com valor a combinar.'}</small></div>
      ${montarBotao(pedido, true)}<p class="contato-pedido-instrucao">O resumo já vai pronto. Confira a mensagem e toque em enviar no WhatsApp.</p>
      <details class="contato-pedido-previa"><summary>Ver mensagem para a loja</summary><pre>${escaparHTML(mensagem)}</pre></details>
      <button type="button" class="text-link contato-pedido-continuar" data-action="contato-pedido-fechar">Continuar no site</button>`;
    dialogo.showModal();
  }

  /** Revalida conta, rota e pedido no clique. Nenhuma gravação acompanha a abertura. */
  function abrirWhatsApp(id) {
    const rota = LuaKids.navegacao.lerRota().parts;
    const pedido = obterPedido(id);
    if (!pedido || rota[0] !== 'pedido' || rota[1] !== id || !/^55\d{10,11}$/.test(telefone)) {
      fechar();
      throw new Error('Abra um pedido da sua conta para falar com a loja.');
    }
    const mensagem = montarMensagem(pedido);
    window.open(`https://wa.me/${telefone}?text=${encodeURIComponent(mensagem)}`, '_blank', 'noopener,noreferrer');
    fechar();
  }

  LuaKids.contatoPedido = { habilitado, montarLembrete, montarContato, montarMensagem, aposRegistro, sincronizar, abrirWhatsApp, fechar };
})();
