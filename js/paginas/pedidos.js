/**
 * Histórico e detalhes de pedidos, compartilhados com a visão do painel.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML, formatarDinheiro, formatarData, caminhoImagem } = LuaKids.utilitarios;
  const { obterEstado } = LuaKids.armazenamento;
  const { lerRota } = LuaKids.navegacao;
  const {
    montarCaminho,
    montarEstadoVazio,
    montarEtiquetaStatus,
    montarResumoItens,
    montarEndereco,
    montarPaginaNaoEncontrada,
  } = LuaKids.componentes;
  const { ROTULOS_STATUS } = LuaKids.configuracao;
  const { montarIcone } = LuaKids.icones;

  /**
   * Monta a área do cliente com histórico filtrado pelo perfil de demonstração. A troca de
   * perfil é visível e declarada como ferramenta de avaliação, sem proteção de produção.
   */
  function montarHistoricoCliente() {
    const local = LuaKids.autenticacao.ativa;
    const conta = LuaKids.autenticacao.obterConta();
    if (local && !conta.id) return LuaKids.acesso.montarConvite('pedidos');
    const banco = LuaKids.pedidosConta?.ativo;
    const profile = banco ? { name: conta.nome, phone: conta.telefone } : obterEstado().profile;
    const orders = banco ? LuaKids.pedidosConta.obterLista() : obterEstado().orders.filter(o => o.customer.id === profile.id);
    const situacao = banco ? LuaKids.pedidosConta.obterSituacao() : {};
    return /* HTML */ `<div class="container"
      ><div class="page-heading"
        >${montarCaminho([['Meus pedidos']])}<p
          >Acompanhe os detalhes e o andamento dos seus pedidos em um só lugar.</p
        ></div
      >${LuaKids.areaCliente.montarAreaCliente('pedidos', `${banco ? LuaKids.pedidosConta.montarAvisoPendente() : ''}${situacao.erro ? `<div class="notice" role="alert"><p>${escaparHTML(situacao.erro)}</p><button class="button secondary" data-action="pedidos-recarregar">Tentar novamente</button></div>` : ''}<div class="orders-list"
            >${situacao.carregando && !situacao.pronto ? '<p role="status">Carregando seus pedidos…</p>' : orders.length
              ? orders.map(montarCartaoPedido).join('')
              : situacao.erro ? '' : montarEstadoVazio(
                  'bag',
                  'Você ainda não tem pedidos',
                  'Escolha seus modelos no catálogo e adicione grades à sacola para fazer seu primeiro pedido.',
                  '<a class="button" href="#/catalogo">Explorar catálogo</a>',
                )}</div>`)}
      </div
    >`;
  }

  /**
   * Resume um pedido com status, data, modelos, subtotal e acesso aos detalhes. Usa os
   * valores copiados na compra, preservando o histórico mesmo se o catálogo mudar.
   */
  function montarCartaoPedido(order) {
    return /* HTML */ `<article class="order-card"
      ><div class="order-card-top"
        ><div
          ><h3>Pedido ${escaparHTML(order.id)}</h3
          ><p class="date">${formatarData(order.createdAt)}</p></div
        >${montarStatusPedido(order)}</div
      ><div class="order-card-bottom"
        ><div class="order-thumbnails"
          >${order.items
            .slice(0, 3)
            .map(
              (item) =>
                `<img src="${caminhoImagem(item.image)}" alt="${escaparHTML(item.name)}">`,
            )
            .join('')}</div
        ><div class="order-card-total"
          >${formatarDinheiro(order.total)}<small
            >${order.pieces} peças ·
            ${order.delivery.fee === 0 ? 'Entrega grátis' : 'Frete a combinar'}</small
          ></div
        ><a class="button secondary small" href="#/pedido/${escaparHTML(order.id)}"
          >Ver pedido ${montarIcone('arrow')}</a
        ></div
      ></article
    >`;
  }

  /**
   * Monta a visualização e o download de uma imagem local de comprovante. Aceita somente Data
   * URLs dos formatos previstos; não representa acesso privado de produção.
   */
  function montarComprovante(order) {
    if (order.real) return LuaKids.comprovantesConta.montar(order, Boolean(LuaKids.navegacao.lerRota().parts[0] === 'painel'));
    if (
      !order.attachment ||
      !/^data:image\/(png|jpeg|webp);base64,/.test(order.attachment.data)
    )
      return '<p class="small-print">O comprovante de despacho aparecerá aqui quando a loja anexar a imagem.</p>';
    return /* HTML */ `<img
        class="attachment-preview"
        src="${order.attachment.data}"
        alt="Comprovante de despacho do pedido ${escaparHTML(order.id)}"
      /><p class="attachment-name">${escaparHTML(order.attachment.name)}</p
      ><a
        class="text-link"
        href="${order.attachment.data}"
        download="${escaparHTML(order.attachment.name)}"
        >Baixar comprovante ${montarIcone('arrow')}</a
      >`;
  }

  /**
   * Monta os detalhes usados pela área do cliente e pelo painel. O parâmetro admin muda os
   * controles exibidos; esta opção não é uma autorização e será substituída por permissões
   * reais.
   */
  function montarAcoesAdministrativas(order) {
    const desabilitado = LuaKids.administracao.obterSituacao().ocupado || LuaKids.comprovantesConta.obterSituacao().ocupado ? 'disabled' : '';
    const id = escaparHTML(order.id);
    const proxima = { confirmado: ['preparando', 'Marcar em preparação'], preparando: ['enviado', 'Marcar como enviado'],
      enviado: ['entregue', 'Marcar como entregue'] }[order.status];
    return `<div class="admin-actions">${order.status === 'aguardando'
      ? `<button class="button" data-action="administracao-confirmar" data-id="${id}" ${desabilitado}>Confirmar e reservar estoque</button>` : ''}
      ${proxima ? `<button class="button" data-action="administracao-avancar" data-id="${id}" data-status="${proxima[0]}" ${desabilitado || order.payment?.status === 'pendente' ? 'disabled' : ''}>${proxima[1]}</button>` : ''}
      ${order.payment?.status === 'pendente' && ['confirmado', 'preparando', 'enviado', 'entregue'].includes(order.status)
        ? `<p class="notice">Aguarde o pagamento e confira o recebimento no banco antes de avançar o pedido.</p><button class="button" data-action="administracao-pagamento" data-id="${id}" data-operacao="receber" ${desabilitado}>Marcar pagamento recebido</button>` : ''}
      ${order.payment?.status === 'pago' && order.status === 'confirmado'
        ? `<button class="button secondary" data-action="administracao-pagamento" data-id="${id}" data-operacao="desfazer" ${desabilitado}>Desfazer registro de pagamento</button>` : ''}
      ${!LuaKids.autenticacao.pagamentosHabilitados ? (order.status === 'cancelado' ? '<p class="notice">Pedido cancelado.</p>' : ['enviado','entregue'].includes(order.status)
        ? '<p class="notice">Estoque já contabilizado.</p>' : order.reserved ? '<p class="notice">Estoque reservado.</p>' : '') : ''}
      ${['aguardando','confirmado','preparando'].includes(order.status)
        ? `<button class="button danger" data-action="administracao-cancelar" data-id="${id}" ${desabilitado}>Cancelar pedido</button>` : ''}
      <button class="button secondary" data-action="message" data-id="${id}" data-kind="shipping" ${desabilitado}>${montarIcone('chat')} Preparar aviso pelo WhatsApp</button>
      <button class="button secondary" data-action="administracao-recarregar">Atualizar pedido</button></div>
      <p class="small-print">O pagamento e o transporte são combinados pelo atendimento.</p>`;
  }

  function montarSituacaoPagamento(order) {
    if (!order.payment || !LuaKids.autenticacao.pagamentosHabilitados) return '';
    const pago = order.payment.status === 'pago';
    const rotulo = pago ? 'Pago' : order.status === 'aguardando' ? 'Aguardando confirmação da loja'
      : order.status === 'cancelado' ? 'Sem pagamento registrado' : 'Aguardando pagamento';
    return `<p class="small-print" data-pagamento="${pago ? 'pago' : 'pendente'}">${rotulo}${pago ? ' · ' + formatarData(order.payment.receivedAt) + ' · ' + new Date(order.payment.receivedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</p>`;
  }

  function montarStatusPedido(order) {
    const status = montarEtiquetaStatus(order.status), pagamento = montarSituacaoPagamento(order);
    return pagamento ? `<div>${status}${pagamento}</div>` : status;
  }

  function montarPagamento(order) {
    if (!order.payment || !LuaKids.autenticacao.pagamentosHabilitados) return '';
    const texto = order.status === 'cancelado' ? (order.payment.status === 'pago'
      ? 'O registro do pagamento foi preservado. Combine eventual devolução pelo atendimento; o cancelamento não devolve o dinheiro automaticamente.'
      : 'Pedido cancelado, sem pagamento registrado.') : order.status === 'aguardando'
      ? 'Aguarde a loja confirmar a disponibilidade antes de combinar o pagamento.' : order.payment.status === 'pago'
        ? 'A loja registrou o recebimento do pagamento.'
        : '';
    return `<section class="panel-card"><h2>Pagamento</h2>${montarSituacaoPagamento(order)}${texto ? `<p>${texto}</p>` : ''}</section>`;
  }

  function montarAcompanhamento(order) {
    const local = LuaKids.autenticacao.pagamentosHabilitados && order.payment;
    const eventos = order.timeline.map(evento => ({ ...evento,
      titulo: local && evento.status === 'confirmado' && order.status === 'confirmado' && order.payment.status === 'pendente'
        ? 'Confirmado · Aguardando pagamento' : ROTULOS_STATUS[evento.status],
      motivo: local && evento.status === 'cancelado' ? order.cancellation?.reason : '',
    }));
    if (local && order.payment.status === 'pago') eventos.push({ titulo: 'Pagamento recebido', at: order.payment.receivedAt });
    if (local && order.payment.correction && order.status !== 'cancelado') eventos.push({
      titulo: 'Registro de pagamento corrigido · Aguardando pagamento', at: order.payment.correction.at, motivo: order.payment.correction.reason,
    });
    return eventos.sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).map(evento =>
      `<li><strong>${escaparHTML(evento.titulo)}</strong><small>${formatarData(evento.at)} · ${new Date(evento.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>${evento.motivo ? `<small data-motivo-cliente style="white-space:pre-wrap;overflow-wrap:anywhere">Motivo: ${escaparHTML(evento.motivo)}</small>` : ''}</li>`).join('');
  }

  function montarDetalhesPedido(id, admin = false) {
    const adminBanco = Boolean(admin && LuaKids.administracao?.ativo);
    if (adminBanco) { const bloqueio = LuaKids.administracao.montarBloqueio('painel/pedido/' + encodeURIComponent(id)); if (bloqueio) return bloqueio; }
    const banco = LuaKids.pedidosConta?.ativo && !admin;
    if (banco) {
      if (!LuaKids.autenticacao.obterConta().id) return LuaKids.acesso.montarConvite('pedido/' + encodeURIComponent(id));
      const situacao = LuaKids.pedidosConta.obterSituacao();
      if (!situacao.pronto) return `<div class="container section">${montarEstadoVazio('bag',
        situacao.erro ? 'Não foi possível consultar este pedido.' : 'Carregando seu pedido…',
        situacao.erro || 'Aguarde a consulta à sua conta.', situacao.erro ? '<button class="button secondary" data-action="pedidos-recarregar">Tentar novamente</button>' : '')}</div>`;
    }
    const order = adminBanco ? LuaKids.administracao.obterPedido(id) : banco ? LuaKids.pedidosConta.obterPedido(id) : obterEstado().orders.find(o => o.id === id);
    if (!order) return montarPaginaNaoEncontrada();
    if (!banco && !admin && order.customer.id !== obterEstado().profile.id)
      return /* HTML */ `<div class="container section"
        >${montarEstadoVazio(
          'user',
          'Este pedido pertence a outro perfil de demonstração.',
          'Selecione o cliente correspondente em Minha conta. Na versão final, o acesso será protegido por autenticação.',
          '<a class="button" href="#/conta">Ir para minha conta</a>',
        )}</div
      >`;
    const nextStatus = {
      aguardando: ['confirmado', 'Confirmar e reservar estoque'],
      confirmado: ['preparando', 'Marcar em preparação'],
      preparando: ['enviado', 'Marcar como enviado'],
      enviado: ['entregue', 'Marcar como entregue'],
    }[order.status];
    const canCancel = ['aguardando', 'confirmado', 'preparando'].includes(order.status);
    return /* HTML */ `<div class="container"
      ><div class="page-heading"
        >${montarCaminho(
          admin
            ? [[adminBanco ? 'Administração' : 'Painel demonstrativo', '#/painel'], [order.id]]
            : [['Meus pedidos', '#/pedidos'], [order.id]],
        )}</div
      >${lerRota().params.get('novo')
        ? '<div class="success-heading">' +
          montarIcone('check') +
          (banco ? '<p><strong>Pedido registrado!</strong>Consulte o andamento e os detalhes nesta página.</p></div>' : '<p><strong>Pedido de demonstração criado!</strong>Ele já aparece no painel, aguardando confirmação. Nenhum pagamento foi efetuado e nenhuma mensagem foi enviada.</p></div>')
        : ''}<div class="order-heading"
        ><div
          ><h1>Pedido ${escaparHTML(order.id)}</h1
          ><p
            >${formatarData(order.createdAt)} · ${escaparHTML(order.customer.name)} ·
            ${order.pieces} peças</p
          >${adminBanco && LuaKids.autenticacao.pagamentosHabilitados && order.reserved ? '<small class="small-print" data-reserva>Estoque reservado</small>' : ''}
          </div
        >${montarStatusPedido(order)}</div
      >${banco && LuaKids.contatoPedido.habilitado() ? LuaKids.contatoPedido.montarLembrete(order) : ''}<div class="order-columns"
        ><div
          ><section class="panel-card"
            ><h2>Produtos do pedido</h2>${montarResumoItens(order.items, { compacto: true })}<div
              class="summary-row"
              ><span>Entrega</span
              ><span
                >${order.delivery.fee === 0
                  ? 'Grátis · Caruaru/PE'
                  : 'A combinar, por conta do cliente'}</span
              ></div
            ><div class="summary-row total"
              ><span>Subtotal dos produtos</span
              ><strong>${formatarDinheiro(order.total)}</strong></div
            ><p class="small-print"
              >${order.delivery.fee === 0
                ? 'Prazo e horário da entrega serão combinados com a loja.'
                : 'O transporte é combinado no atendimento e não está incluído neste subtotal.'}</p
            >${order.status === 'aguardando'
              ? '<div class="notice" style="margin-top:18px">A loja ainda vai confirmar a disponibilidade e combinar o pagamento. O estoque ainda não está reservado.</div>'
              : ''}</section
          ><section class="panel-card"
            ><h2>Acompanhamento do pedido</h2
            ><ol class="timeline"
              >${montarAcompanhamento(order)}</ol
            ></section
          >${montarPagamento(order)}${LuaKids.entregaPedido.montar(order, admin)}<section class="panel-card"
            ><h2>Comprovante de despacho</h2>${montarComprovante(order)}${admin && !adminBanco
              ? `<hr class="form-divider"><label class="upload" for="dispatch-file">${montarIcone('upload')}Anexar foto do despacho<small>JPG, PNG ou WebP · até 1 MB · visível na área deste cliente</small></label><input id="dispatch-file" type="file" accept="image/jpeg,image/png,image/webp" data-order="${escaparHTML(order.id)}" aria-label="Foto do comprovante de despacho">${order.attachment ? `<button class="text-link" data-action="remove-attachment" data-id="${escaparHTML(order.id)}">Remover anexo</button>` : ''}`
              : ''}</section
          ></div
        ><aside
          ><section class="panel-card"
            ><h2>Endereço de entrega</h2>${montarEndereco(order)}${order.delivery.preference
              ? `<hr class="form-divider"><p class="small-print"><strong>Transporte de preferência</strong><br>${escaparHTML(order.delivery.preference)}</p>`
              : ''}${order.delivery.notes
              ? `<p class="small-print"><strong>Observações</strong><br>${escaparHTML(order.delivery.notes)}</p>`
              : ''}</section
          ><section class="panel-card"
            ><h2>${admin ? 'Acompanhar este pedido' : 'Fale com a loja'}</h2>${adminBanco
              ? montarAcoesAdministrativas(order)
              : admin
              ? `<div class="notice" style="margin-bottom:18px">Painel demonstrativo sem login. As ações alteram apenas os dados deste navegador.</div><div class="admin-actions">${nextStatus ? `<button class="button" data-action="status" data-id="${escaparHTML(order.id)}" data-status="${nextStatus[0]}">${escaparHTML(nextStatus[1])}</button>` : ''}<button class="button secondary" data-action="message" data-id="${escaparHTML(order.id)}" data-kind="shipping">${montarIcone('chat')} Preparar aviso pelo WhatsApp</button>${canCancel ? `<button class="button danger" data-action="status" data-id="${escaparHTML(order.id)}" data-status="cancelado">Cancelar pedido</button>` : ''}</div><p class="small-print">Ao confirmar, as grades são reservadas. Cancelar um pedido confirmado ou em preparação devolve a reserva ao estoque demonstrativo.</p>`
              : banco && LuaKids.contatoPedido.habilitado() ? LuaKids.contatoPedido.montarContato(order)
              : `<p class="small-print" style="margin:0 0 17px">Fale com a Lua Kids sobre este pedido. Confira o resumo antes de enviar sua mensagem pelo WhatsApp.</p><button class="button full" data-action="message" data-id="${escaparHTML(order.id)}" data-kind="order">${montarIcone('chat')} Preparar mensagem para a loja</button>`}</section
          ><a
            class="text-link"
            href="${admin ? '#/painel' : '#/pedidos'}"
            style="margin-top:18px"
            >${montarIcone('back')} Voltar para ${admin ? 'o painel' : 'meus pedidos'}</a
          ></aside
        ></div
      ></div
    >`;
  }
  LuaKids.telaPedidos = { montarHistoricoCliente, montarDetalhesPedido, montarSituacaoPagamento };
})();
