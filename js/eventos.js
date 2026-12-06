/**
 * Controladores da interface.
 * O HTML declara intenções com data-action e data-filter. Um conjunto de ouvintes
 * no document atende também os elementos que são reconstruídos ao trocar de tela.
 * Cada ação delega os cálculos e a gravação aos serviços, depois atualiza a interface.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;

  const {
    utilitarios,
    configuracao,
    armazenamento,
    navegacao,
    estrutura,
    avisos,
    sacola,
    telaSacola,
    favoritos,
    fechamento,
    pedidos,
    painel,
    catalogo,
    anexos,
    whatsapp,
  } = window.LuaKids;
  const { selecionar } = utilitarios;
  const { mostrarAviso } = avisos;
  const { navegar, lerRota, renderizarPagina } = navegacao;

  /**
   * Atualiza contadores e diálogo após editar a quantidade ou remover um modelo.
   */
  function atualizarSacola() {
    estrutura.renderizarCabecalho();
    telaSacola.renderizarSacola();
    // O resumo do fechamento também precisa refletir a sacola atualizada.
    if (lerRota().parts[0] === 'finalizar') renderizarPagina(false);
  }

  /**
   * Delega a adição ao serviço e só anuncia sucesso depois de salvar os dados.
   */
  function adicionarNaSacola(id, quantidade = 1) {
    sacola.adicionarGrade(id, quantidade);
    estrutura.renderizarCabecalho();
    mostrarAviso(
      `${quantidade} ${quantidade === 1 ? 'grade adicionada' : 'grades adicionadas'} à sacola.`,
    );
  }

  /**
   * Altera a seleção de grades no detalhe sem gravar nada antes de clicar em adicionar.
   */
  function ajustarQuantidadeDoProduto(botao) {
    const saida = selecionar('#detail-quantity');
    const disponivel = armazenamento.obterEstado().stock[lerRota().parts[1]] || 1;
    const atual = Number(saida.value || saida.textContent);
    saida.value = String(Math.max(1, Math.min(disponivel, atual + Number(botao.dataset.step))));
  }

  /**
   * Salva o favorito, atualiza os corações e conserva a posição de leitura da página.
   */
  async function alternarFavorito(id) {
    const selecionado = await favoritos.alternarFavorito(id);
    estrutura.renderizarCabecalho();
    const posicao = window.scrollY;
    const posicaoCarrossel = selecionar('#lista-mais-vendidos')?.scrollLeft;
    renderizarPagina(false);
    const carrossel = selecionar('#lista-mais-vendidos');
    if (carrossel && posicaoCarrossel !== undefined) {
      carrossel.scrollLeft = posicaoCarrossel;
      LuaKids.maisVendidos.atualizarControles();
    }
    window.scrollTo(0, posicao);
    mostrarAviso(
      selecionado ? 'Modelo guardado nos favoritos.' : 'Modelo removido dos favoritos.',
    );
  }

  /**
   * Cancela apenas após a confirmação da pessoa; o serviço protege a reserva local.
   */
  function atualizarStatus(botao) {
    const novoStatus = botao.dataset.status;
    const aplicar = () => {
      pedidos.alterarStatusPedido(botao.dataset.id, novoStatus);
      renderizarPagina(false);
      mostrarAviso(
        novoStatus === 'confirmado'
          ? 'Pedido confirmado e estoque reservado nesta demonstração.'
          : novoStatus === 'cancelado'
            ? 'Pedido cancelado. A reserva existente foi devolvida.'
            : 'Status atualizado no pedido do cliente.',
      );
    };
    if (novoStatus === 'cancelado') {
      LuaKids.dialogos.abrir({
        titulo: 'Cancelar este pedido?',
        texto:
          'Esta ação cancela o pedido demonstrativo. Se houver grades reservadas, elas serão devolvidas ao estoque uma única vez.',
        confirmar: 'Cancelar pedido',
        perigo: true,
        acao: aplicar,
      });
      return;
    }
    aplicar();
  }

  /**
   * Impede envios repetidos pelo seletor enquanto o arquivo é lido e armazenado.
   */
  async function receberComprovante(campo) {
    const arquivo = campo.files?.[0];
    if (campo.dataset.real === 'sim') LuaKids.comprovantesConta.fecharSeletor(campo);
    if (!arquivo) return;
    campo.disabled = true;
    try {
      if (campo.dataset.real === 'sim') {
        const conta = campo.dataset.contaUpload || LuaKids.autenticacao.obterConta().id;
        const concluido = await LuaKids.comprovantesConta.alterar(campo.dataset.order, arquivo, conta, campo.dataset.comprovanteId);
        if (concluido) mostrarAviso('Comprovante anexado ao pedido.');
        return;
      }
      await anexos.anexarComprovante(campo.dataset.order, arquivo);
      renderizarPagina(false);
      mostrarAviso('Comprovante anexado. Ele já aparece na demonstração da área do cliente.');
    } catch (erro) {
      campo.value = '';
      mostrarAviso(erro.message, true);
    } finally {
      campo.disabled = false;
    }
  }

  /**
   * Apaga apenas a demonstração da loja, mantendo o checklist da reunião separado.
   */
  function reiniciarDemonstracao() {
    LuaKids.dialogos.abrir({
      titulo: 'Reiniciar a demonstração?',
      texto: LuaKids.catalogoDados.ativo
        ? 'Isso apaga a sacola, os favoritos de visitante e os testes antigos deste navegador. Sua conta, endereço, favoritos, pedidos registrados, envios em conferência e checklist serão preservados.'
        : LuaKids.autenticacao.ativa
        ? 'Isso apaga os pedidos de teste, anexos, favoritos e sacola deste navegador, restaurando os exemplos iniciais. Sua conta, o endereço salvo e o checklist serão preservados.'
        : 'Isso apaga os pedidos de teste, anexos, favoritos, endereços e sacola, restaurando os exemplos iniciais. O checklist da reunião será preservado.',
      confirmar: 'Reiniciar',
      perigo: true,
      acao: () => {
        armazenamento.reiniciarDemonstracao();
        LuaKids.autenticacao.restaurarProjecao();
        estrutura.renderizarCabecalho();
        navegar('');
        mostrarAviso('Demonstração reiniciada.');
      },
    });
  }

  /** Guarda o rascunho no perfil correto antes de voltar ao modo visitante da prévia. */
  function sairDaContaDemo() {
    const formulario = selecionar('#checkout-form');
    if (formulario) fechamento.salvarRascunho(formulario);
    LuaKids.contas.sairDaDemonstracao();
    LuaKids.dialogos.fecharTodos();
    estrutura.renderizarCabecalho();
    // A troca imediata evita que hashchange salve o formulário antigo no perfil visitante.
    history.replaceState(null, '', '#/');
    renderizarPagina();
    mostrarAviso('Você saiu do perfil de demonstração.');
  }

  /** Mapa entre as intenções do HTML e os serviços/telas responsáveis por executá-las. */
  const acoesDeClique = {
    'administracao-pagamento': botao => {
      const codigo = botao.dataset.id, acao = botao.dataset.operacao;
      const conta = LuaKids.autenticacao.obterConta().id, pedido = LuaKids.administracao.obterPedido(codigo);
      if (!LuaKids.autenticacao.pagamentosHabilitados || !pedido?.payment || !['receber', 'desfazer'].includes(acao)) return;
      const versao = pedido.payment.version, operacao = crypto.randomUUID();
      LuaKids.dialogos.abrir({ titulo: acao === 'receber' ? 'Confirmar pagamento recebido?' : 'Desfazer registro de pagamento?',
        texto: acao === 'receber'
          ? `Pedido ${codigo}: confira se o valor combinado realmente entrou no banco da loja. Uma imagem de comprovante, sozinha, não confirma o recebimento.`
          : `Pedido ${codigo}: informe o motivo da correção. O pagamento voltará a ficar pendente e a preparação será bloqueada. Esta ação não devolve dinheiro.`,
        confirmar: acao === 'receber' ? 'Confirmar recebimento' : 'Desfazer registro', perigo: acao === 'desfazer', pedirMotivo: acao === 'desfazer',
        orientacaoMotivo: 'Obrigatório, até 500 caracteres. Este motivo será mostrado à cliente enquanto o pagamento estiver pendente.',
        acao: async motivo => {
          try {
            await LuaKids.administracao.registrarPagamento(codigo, conta, acao, versao, operacao, motivo || '');
            mostrarAviso(acao === 'receber' ? 'Recebimento do pagamento registrado.' : 'Registro corrigido. O pagamento está pendente.');
          } catch (erro) { mostrarAviso(erro.message, true); }
        } });
    },
    'administracao-cancelar': botao => {
      const codigo = botao.dataset.id, conta = LuaKids.autenticacao.obterConta().id;
      const pago = LuaKids.autenticacao.pagamentosHabilitados && LuaKids.administracao.obterPedido(codigo)?.payment?.status === 'pago';
      LuaKids.dialogos.abrir({ titulo: 'Cancelar este pedido?',
        texto: 'O pedido será cancelado. Se houver grades reservadas, elas serão devolvidas ao estoque uma única vez.' +
          (pago ? ' O pagamento registrado será preservado. Combine eventual devolução pelo atendimento; cancelar não devolve dinheiro automaticamente.' : ''),
        confirmar: 'Cancelar pedido', perigo: true,
        pedirMotivo: LuaKids.autenticacao.pagamentosHabilitados, rotuloMotivo: 'Motivo do cancelamento',
        orientacaoMotivo: 'Obrigatório, até 500 caracteres. Este motivo será mostrado à cliente.',
        acao: async motivo => {
          try {
            const resultado = await LuaKids.administracao.cancelar(codigo, conta, motivo);
            mostrarAviso(resultado.devolveu_estoque ? 'Pedido cancelado. A reserva foi devolvida ao estoque.' : 'Pedido cancelado. Não havia reserva; o estoque foi mantido.');
          } catch (erro) { mostrarAviso(erro.message, true); }
        } });
    },
    'administracao-recarregar': () => LuaKids.administracao.carregar(),
    'administracao-avancar': botao => {
      const codigo = botao.dataset.id, status = botao.dataset.status, conta = LuaKids.autenticacao.obterConta().id;
      const etapa = {
        preparando: ['Marcar em preparação?', 'Confirme que o pedido entrou em preparação. A reserva existente será mantida.', 'Marcar em preparação', 'Pedido em preparação.'],
        enviado: ['Marcar como enviado?', 'Confirme que o pedido já foi despachado. Depois desta etapa, o cancelamento pelo painel fica bloqueado.', 'Marcar como enviado', 'Pedido marcado como enviado.'],
        entregue: ['Marcar como entregue?', 'Confirme que a entrega foi concluída antes de finalizar o acompanhamento.', 'Marcar como entregue', 'Pedido marcado como entregue.'],
      }[status];
      if (!etapa) throw new Error('Etapa de andamento inválida.');
      LuaKids.dialogos.abrir({ titulo: etapa[0], texto: etapa[1], confirmar: etapa[2],
        acao: async () => {
          try { await LuaKids.administracao.avancar(codigo, conta, status); mostrarAviso(etapa[3]); }
          catch (erro) { mostrarAviso(erro.message, true); }
        } });
    },
    'administracao-confirmar': botao => {
      const codigo = botao.dataset.id, conta = LuaKids.autenticacao.obterConta().id;
      LuaKids.dialogos.abrir({ titulo: 'Confirmar este pedido?',
        texto: 'As grades serão reservadas no estoque. Confira antes o combinado com o cliente. Esta ação não registra pagamento.',
        confirmar: 'Confirmar e reservar',
        acao: async () => {
          try { await LuaKids.administracao.confirmar(codigo, conta); mostrarAviso('Pedido confirmado e estoque reservado.'); }
          catch (erro) { mostrarAviso(erro.message, true); }
        } });
    },
    'pedidos-recarregar': () => LuaKids.pedidosConta.carregar(),
    'atualizacoes-recarregar': () => LuaKids.atualizacoesConta.retomar(),
    'pedido-retomar': async () => {
      const formulario = selecionar('#checkout-form');
      if (formulario) fechamento.salvarRascunho(formulario);
      const id = await LuaKids.pedidosConta.retomarEnvio();
      if (formulario) formulario.dataset.enviado = 'true';
      LuaKids.contatoPedido.aposRegistro(id);
      navegar('pedido/' + id + '?novo=1');
      if (LuaKids.pedidosConta.obterSituacao().aviso) mostrarAviso(LuaKids.pedidosConta.obterSituacao().aviso, true);
    },
    'favoritos-recarregar': () => favoritos.carregar(),
    'catalogo-recarregar': async () => {
      if (LuaKids.catalogoDados.obterSituacao().carregando) return;
      const carregamento = LuaKids.catalogoDados.carregar();
      renderizarPagina(false);
      if (await carregamento) armazenamento.atualizarCatalogo();
      estrutura.renderizarCabecalho();
      renderizarPagina(false);
      if (selecionar('#cart-dialog').open) telaSacola.renderizarSacola();
    },
    'produto-foto': botao => LuaKids.produto.selecionarFoto(botao.dataset.id, Number(botao.dataset.indice)),
    'card-foto': botao => LuaKids.cartaoProduto.trocarFoto(botao),
    'conta-sair': async () => {
      if (!LuaKids.autenticacao.ativa) return sairDaContaDemo();
      try {
        await LuaKids.autenticacao.sair();
        LuaKids.dialogos.fecharTodos();
        navegar('');
        mostrarAviso('Você saiu da sua conta.');
      } catch (erro) { mostrarAviso(erro.message, true); }
    },
    'acesso-reenviar': () => LuaKids.acesso.reenviar(),
    'acesso-trocar': () => LuaKids.acesso.mudarModo('entrar'),
    'acesso-modo': botao => LuaKids.acesso.mudarModo(botao.dataset.modo),
    'captcha-repetir': () => LuaKids.captcha.reiniciar(),
    'acesso-recuperar': () => LuaKids.autenticacao.atualizarSessao(),
    'mais-vendidos-rolar': (botao) =>
      LuaKids.maisVendidos.rolarMaisVendidos(Number(botao.dataset.step)),
    'menu-abrir': () => LuaKids.menu.abrirMenu(),
    'menu-fechar': () => LuaKids.menu.fecharMenu(),
    'dialogo-voltar': () => LuaKids.dialogos.voltar(),
    'dialogo-confirmar': () => LuaKids.dialogos.confirmar(),
    'filtros-abrir': () => LuaKids.painelFiltros.abrirFiltros(),
    'filtros-fechar': () => selecionar('#painel-filtros').close(),
    'filtros-aplicar': () => LuaKids.painelFiltros.aplicarFiltros(),
    'filtros-limpar': () => LuaKids.painelFiltros.aplicarFiltros(true),
    'aviso-entrega': () => fechamento.mostrarAvisoEntrega(true),
    'cart-open': () => {
      LuaKids.dialogos.fecharTodos();
      telaSacola.renderizarSacola();
      selecionar('#cart-dialog').showModal();
    },
    'cart-close': () => selecionar('#cart-dialog').close(),
    'close-on-navigate': () => selecionar('#cart-dialog').close(),
    browse: () => {
      selecionar('#cart-dialog').close();
      navegar('catalogo');
    },
    checkout: () => {
      selecionar('#cart-dialog').close();
      navegar('finalizar');
    },
    add: (botao) => adicionarNaSacola(botao.dataset.id),
    'add-detail': (botao) => {
      const saida = selecionar('#detail-quantity');
      adicionarNaSacola(botao.dataset.id, Number(saida.value || saida.textContent));
    },
    'detail-quantity': ajustarQuantidadeDoProduto,
    favorite: (botao) => alternarFavorito(botao.dataset.id),
    'cart-quantity': (botao) => {
      const quantidadeAtual = armazenamento.obterEstado().cart[botao.dataset.id] || 0;
      sacola.definirQuantidade(botao.dataset.id, quantidadeAtual + Number(botao.dataset.step));
      atualizarSacola();
    },
    'cart-remove': (botao) => {
      sacola.definirQuantidade(botao.dataset.id, 0);
      atualizarSacola();
    },
    'clear-filters': () =>
      selecionar('#painel-filtros').open
        ? LuaKids.painelFiltros.aplicarFiltros(true)
        : navegar('catalogo'),
    customer: (botao) => {
      botao.focus({ preventScroll: true });
      painel.filtrarPorCliente(botao.dataset.id);
    },
    status: atualizarStatus,
    message: (botao) => whatsapp.mostrarMensagemWhatsApp(botao.dataset.id, botao.dataset.kind),
    'message-restore': () => whatsapp.restaurarMensagem(),
    'message-close': () => selecionar('#message-dialog').close(),
    'contato-pedido-abrir': botao => LuaKids.contatoPedido.abrirWhatsApp(botao.dataset.id),
    'contato-pedido-fechar': () => LuaKids.contatoPedido.fechar(),
    'comprovante-ver': botao => LuaKids.comprovantesConta.carregar(botao.dataset.id, botao.dataset.admin === 'sim'),
    'comprovante-recolher': () => LuaKids.comprovantesConta.recolher(),
    'comprovante-remover': botao => {
      const codigo = botao.dataset.id, conta = LuaKids.autenticacao.obterConta().id;
      LuaKids.dialogos.abrir({ titulo: 'Remover comprovante?',
        texto: 'O comprovante deixará de aparecer neste pedido. Status, estoque e pagamento serão preservados.',
        confirmar: 'Remover anexo', perigo: true, acao: async () => {
          try {
            if (await LuaKids.comprovantesConta.alterar(codigo, null, conta)) mostrarAviso('Comprovante removido.');
          } catch (erro) { mostrarAviso(erro.message, true); }
        } });
    },
    'remove-attachment': (botao) => {
      LuaKids.dialogos.abrir({
        titulo: 'Remover comprovante?',
        texto: 'O comprovante de despacho deixará de aparecer neste pedido demonstrativo.',
        confirmar: 'Remover anexo',
        perigo: true,
        acao: () => {
          anexos.removerComprovante(botao.dataset.id);
          renderizarPagina(false);
          mostrarAviso('Anexo removido.');
        },
      });
    },
    reset: reiniciarDemonstracao,
  };

  /**
   * Localiza o botão mesmo ao clicar num ícone interno; mantém a navegação normal dos links.
   */
  function tratarClique(evento) {
    if (evento.target.matches('#dispatch-file[data-real="sim"]')) LuaKids.comprovantesConta.abrirSeletor(evento.target);
    const conta = selecionar('#conta-cabecalho');
    if (
      conta?.open &&
      (!conta.contains(evento.target) || evento.target.closest('.opcoes-conta a'))
    )
      estrutura.fecharMenuConta();
    const botao = evento.target.closest('[data-action]');
    if (!botao) {
      const linkMenu = evento.target.closest('#menu-lateral a');
      if (linkMenu) LuaKids.menu.fecharMenu();
      // Repetir um destino não dispara hashchange, por isso o menu fecha pelo clique.
      const mesmoDestino = evento.target.closest('a[href^="#/"]');
      if (mesmoDestino && mesmoDestino.hash === location.hash && !linkMenu) {
        evento.preventDefault();
        if (mesmoDestino.closest('.account-tabs')) return;
        renderizarPagina();
      }
      if (evento.target.closest('.skip-link')) {
        evento.preventDefault();
        selecionar('#conteudo').focus();
      }
      return;
    }
    if (botao.dataset.action !== 'close-on-navigate') evento.preventDefault();
    try {
      const resultado = acoesDeClique[botao.dataset.action]?.(botao);
      if (resultado?.catch) resultado.catch(erro => mostrarAviso(erro.message, true));
    } catch (erro) {
      mostrarAviso(erro.message, true);
    }
  }

  /**
   * Busca no cabeçalho muda a rota; fechamento valida o formulário antes de criar um pedido.
   */
  function tratarEnvio(evento) {
    const formulario = evento.target;
    if (formulario.id === 'formulario-entrega-pedido') {
      evento.preventDefault();
      LuaKids.entregaPedido.enviarFormulario(formulario);
      return;
    }
    if (['formulario-login', 'formulario-senha', 'formulario-celular', 'formulario-codigo', 'formulario-perfil'].includes(formulario.id)) {
      evento.preventDefault();
      LuaKids.acesso.enviarFormulario(formulario);
      return;
    }
    if (formulario.id === 'header-search' || formulario.id === 'menu-search') {
      evento.preventDefault();
      const busca = String(new FormData(formulario).get('q') || '').trim();
      LuaKids.dialogos.fecharTodos();
      catalogo.solicitarRolagem();
      navegar('catalogo' + (busca ? '?q=' + encodeURIComponent(busca) : ''));
    }
    if (formulario.id === 'formulario-endereco') {
      evento.preventDefault();
      LuaKids.enderecoConta.enviarFormulario(formulario).catch(erro => mostrarAviso(erro.message, true));
    }
    if (formulario.id === 'checkout-form') {
      evento.preventDefault();
      try {
        Promise.resolve(fechamento.enviarFormulario(formulario))
          .catch(erro => mostrarAviso(erro.message, true));
      } catch (erro) {
        mostrarAviso(erro.message, true);
      }
    }
  }

  /**
   * Digitação atualiza listas específicas e agenda o rascunho, evitando redesenhar a tela
   * inteira.
   */
  function tratarDigitacao(evento) {
    const campo = evento.target;
    if (campo.id === 'message-text') whatsapp.atualizarLink();
    const endereco = campo.closest('#formulario-endereco');
    if (endereco) endereco.dataset.sujo = 'true';
    if (campo.matches('input[data-filter]')) catalogo.atualizarFiltro(campo);
    if (campo.id === 'admin-search') painel.atualizarTabelaPedidos();
    const formulario = campo.closest('#checkout-form');
    if (formulario) {
      fechamento.atualizarAvisoEntrega();
      fechamento.agendarRascunho(formulario);
    }
  }

  /**
   * Atende seletores, checkbox, troca de cliente fictício e escolha de comprovante.
   */
  function tratarMudanca(evento) {
    const campo = evento.target;
    const endereco = campo.closest('#formulario-endereco');
    if (endereco) endereco.dataset.sujo = 'true';
    try {
      if (campo.matches('select[data-filter], input[type=checkbox][data-filter]')) {
        catalogo.atualizarFiltro(campo);
      }
      if (campo.id === 'admin-status') painel.atualizarTabelaPedidos();
      if (campo.id === 'demo-profile') {
        if (LuaKids.autenticacao.ativa) return;
        pedidos.selecionarCliente(campo.value);
        estrutura.renderizarCabecalho();
        renderizarPagina(false);
      }
      if (campo.id === 'dispatch-file') receberComprovante(campo);
      const formulario = campo.closest('#checkout-form');
      if (formulario) {
        fechamento.atualizarAvisoEntrega();
        fechamento.salvarRascunho(formulario);
        if (campo.name === 'uf') fechamento.mostrarAvisoEntrega();
      }
    } catch (erro) {
      mostrarAviso(erro.message, true);
    }
  }

  /**
   * Registra os ouvintes uma única vez na inicialização. Trocar de página não os duplica.
   * O evento storage atualiza a outra aba da mesma origem; não sincroniza outros aparelhos.
   */
  function registrarEventos() {
    LuaKids.produto.registrarGestos();
    document.addEventListener('click', tratarClique);
    document.addEventListener('cancel', evento => {
      if (evento.target.matches('#dispatch-file[data-real="sim"]')) LuaKids.comprovantesConta.fecharSeletor(evento.target);
    }, true);
    document.addEventListener('submit', tratarEnvio);
    // toggle não propaga; a captura mantém o estado acessível do summary atualizado.
    document.addEventListener(
      'toggle',
      (evento) => {
        if (evento.target.id === 'conta-cabecalho')
          evento.target
            .querySelector('summary')
            .setAttribute('aria-expanded', String(evento.target.open));
      },
      true,
    );
    document.addEventListener('focusin', (evento) => {
      const conta = selecionar('#conta-cabecalho');
      if (conta?.open && !conta.contains(evento.target)) estrutura.fecharMenuConta();
    });
    // invalid não propaga: a captura abre os campos recolhidos antes de o navegador
    // mostrar a mensagem e focalizar o primeiro erro. Não desativa a validação nativa.
    document.addEventListener(
      'invalid',
      (evento) => {
        const etapa = evento.target.closest('#checkout-form .etapa-fechamento');
        if (etapa) etapa.open = true;
      },
      true,
    );
    document.addEventListener('input', tratarDigitacao);
    document.addEventListener('change', tratarMudanca);
    document.addEventListener(
      'scroll',
      (evento) => {
        if (evento.target.id === 'lista-mais-vendidos')
          LuaKids.maisVendidos.atualizarControles();
      },
      true,
    );
    window.addEventListener('resize', () => LuaKids.maisVendidos.atualizarControles(), {
      passive: true,
    });
    document.addEventListener('focusout', (evento) => {
      if (evento.target.matches('#checkout-form [name="city"]'))
        fechamento.mostrarAvisoEntrega();
    });
    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') estrutura.fecharMenuConta(true);
      if (
        evento.key === 'Enter' &&
        evento.target.id === 'catalog-search' &&
        !evento.target.closest('#painel-filtros')
      ) {
        evento.preventDefault();
        catalogo.atualizarFiltro(evento.target);
        catalogo.rolarParaResultados();
      }
    });
    // Mantém o fundo imóvel e o botão flutuante oculto durante qualquer diálogo.
    const atualizarModais = () => {
      const aberto = Boolean(document.querySelector('dialog[open]'));
      document.documentElement.classList.toggle('modal-aberto', aberto);
      selecionar('[data-action="menu-abrir"]')?.setAttribute(
        'aria-expanded',
        String(selecionar('#menu-lateral').open),
      );
    };
    document.querySelectorAll('dialog').forEach((dialogo) => {
      new MutationObserver(atualizarModais).observe(dialogo, {
        attributes: true,
        attributeFilter: ['open'],
      });
      dialogo.addEventListener('close', atualizarModais);
      dialogo.addEventListener('click', (evento) => {
        if (evento.target !== dialogo) return;
        const retangulo = dialogo.getBoundingClientRect();
        if (
          evento.clientX < retangulo.left ||
          evento.clientX > retangulo.right ||
          evento.clientY < retangulo.top ||
          evento.clientY > retangulo.bottom
        )
          dialogo.close();
      });
    });
    matchMedia('(min-width: 761px)').addEventListener('change', (evento) => {
      if (evento.matches) selecionar('#painel-filtros').close();
    });
    window.addEventListener('hashchange', (evento) => {
      const abas = ['#/pedidos', '#/favoritos'];
      const alternandoAbas = abas.includes(new URL(evento.oldURL).hash.split('?')[0]) &&
        abas.includes(location.hash.split('?')[0]);
      const conteudo = selecionar('#conteudo');
      const posicao = { x: window.scrollX, y: window.scrollY };
      const focoNaAba = Boolean(document.activeElement?.closest('.account-tabs'));
      conteudo.style.minHeight = '';
      const formularioAnterior = selecionar('#checkout-form');
      if (formularioAnterior && formularioAnterior.dataset.enviado !== 'true') {
        try {
          fechamento.salvarRascunho(formularioAnterior);
        } catch (erro) {
          mostrarAviso(erro.message, true);
        }
      }
      LuaKids.dialogos.fecharTodos();
      renderizarPagina(!alternandoAbas);
      if (alternandoAbas) {
        // Reserva somente o espaço necessário para a aba curta manter a rolagem.
        const faltaAltura = Math.max(0, posicao.y + window.innerHeight - document.documentElement.scrollHeight);
        if (faltaAltura) conteudo.style.minHeight = conteudo.offsetHeight + faltaAltura + 'px';
        window.scrollTo(posicao.x, posicao.y);
        if (focoNaAba) selecionar('.account-tabs [aria-current="page"]')?.focus({ preventScroll: true });
      }
    });
    window.addEventListener('storage', (evento) => {
      if (evento.key === armazenamento.chaveArmazenamento && evento.newValue) {
        armazenamento.carregarEstado();
        estrutura.renderizarCabecalho();
        renderizarPagina(false);
      }
    });
    // Tenta guardar o último preenchimento antes de a página ser descartada.
    window.addEventListener('pagehide', () => {
      const formulario = selecionar('#checkout-form');
      if (formulario) {
        try {
          fechamento.salvarRascunho(formulario);
        } catch {
          // A página pode estar sendo fechada; a falha não deve interromper o encerramento.
        }
      }
    });
  }

  window.LuaKids.eventos = { registrarEventos };
})();
