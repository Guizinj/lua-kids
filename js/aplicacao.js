/**
 * Entrada da loja. Mantém a ordem de inicialização e liga o roteador às telas.
 * Para encontrar regras de sacola, pedidos ou anexos, consulte os respectivos serviços.
 */
(async () => {
  'use strict';
  // Impede login, catálogo e ações da loja quando embutida por outra página.
  if (window.self !== window.top) return;
  const LuaKids = window.LuaKids;
  const { selecionar, selecionarTodos, encontrarProduto } = LuaKids.utilitarios;
  const { lerRota, registrarRenderizador } = LuaKids.navegacao;
  const { carregarEstado } = LuaKids.armazenamento;
  const { renderizarCabecalho, renderizarRodape } = LuaKids.estrutura;
  const { montarInicio } = LuaKids.inicio;
  const { montarCatalogo, atualizarResultadosCatalogo } = LuaKids.catalogo;
  const { montarPaginaProduto } = LuaKids.produto;
  const { montarFechamento, atualizarAvisoEntrega } = LuaKids.fechamento;
  const { montarHistoricoCliente, montarDetalhesPedido } = LuaKids.telaPedidos;
  const { montarFavoritos } = LuaKids.telaFavoritos;
  const { montarPainel, atualizarTabelaPedidos } = LuaKids.painel;
  const { montarComoComprar } = LuaKids.comoComprar;
  const { montarPaginaNaoEncontrada } = LuaKids.componentes;
  let contaRenderizada = '';

  /**
   * Escolhe a tela pela rota, atualiza título e navegação, e executa as atualizações
   * específicas da tela. Pode preservar a rolagem em mudanças locais, como status e
   * favoritos.
   */
  function renderizarPagina(rolar = true) {
    // A atualização de foco não pode remover o input enquanto o seletor do sistema o usa.
    // Troca de conta, perda de acesso ou mudança de rota continuam liberando a renderização.
    if (LuaKids.comprovantesConta?.preservarSeletor()) return;
    LuaKids.estrutura.fecharMenuConta();
    const { parts: partes } = lerRota();
    const nome = partes[0] || 'inicio';
    const conteudo = selecionar('#conteudo');
    const contaAtual = LuaKids.autenticacao.obterConta().id;
    const manterFiltros = !rolar && contaAtual === contaRenderizada && nome === 'painel' && !partes[1];
    const filtros = manterFiltros ? ['admin-search', 'admin-status'].map(id => ({
      id, valor: selecionar('#' + id)?.value, foco: document.activeElement?.id === id,
      inicio: selecionar('#' + id)?.selectionStart, fim: selecionar('#' + id)?.selectionEnd,
    })) : [];
    const paginas = {
      inicio: montarInicio,
      entrar: LuaKids.acesso.montarAcesso,
      conta: LuaKids.contaCliente.montarMinhaConta,
      catalogo: montarCatalogo,
      produto: () => montarPaginaProduto(partes[1]),
      finalizar: montarFechamento,
      pedidos: montarHistoricoCliente,
      endereco: LuaKids.enderecoConta.montarEnderecoConta,
      favoritos: montarFavoritos,
      pedido: () => montarDetalhesPedido(partes[1]),
      painel: () =>
        partes[1] === 'pedido' ? montarDetalhesPedido(partes[2], true) : montarPainel(),
      'como-comprar': montarComoComprar,
    };
    const bloqueado = LuaKids.catalogoDados.ativo && !LuaKids.catalogoDados.obterSituacao().pronto &&
      ['inicio', 'catalogo', 'produto', 'finalizar'].includes(nome);
    conteudo.innerHTML = bloqueado ? LuaKids.catalogoDados.montarIndisponivel() : (paginas[nome] || montarPaginaNaoEncontrada)();
    contaRenderizada = contaAtual;
    if (['pedido', 'pedidos', 'painel'].includes(nome))
      conteudo.insertAdjacentHTML('afterbegin', LuaKids.atualizacoesConta.montarAviso());
    for (const filtro of filtros) {
      const campo = selecionar('#' + filtro.id);
      if (!campo || filtro.valor === undefined) continue;
      campo.value = filtro.valor;
      if (filtro.foco) {
        campo.focus({ preventScroll: true });
        if (Number.isInteger(filtro.inicio) && typeof campo.setSelectionRange === 'function')
          campo.setSelectionRange(filtro.inicio, filtro.fim);
      }
    }
    const titulos = {
      inicio: 'Moda infantil no atacado',
      entrar: 'Entrar',
      conta: 'Minha conta',
      catalogo: 'Catálogo',
      produto: encontrarProduto(partes[1])?.name || 'Produto',
      finalizar: 'Fechar pedido',
      pedidos: 'Meus pedidos',
      endereco: 'Meu endereço',
      favoritos: 'Favoritos',
      pedido: 'Detalhes do pedido',
      painel: LuaKids.administracao.ativo ? 'Administração' : 'Painel demonstrativo',
      'como-comprar': 'Como comprar',
    };
    document.title = `${titulos[nome] || 'Página não encontrada'} · Lua Kids`;
    selecionarTodos('[data-nav]').forEach((link) => {
      const ativo =
        link.dataset.nav === nome ||
        (nome === 'produto' && link.dataset.nav === 'catalogo') ||
        (nome === 'pedido' && link.dataset.nav === 'pedidos');
      link.classList.toggle('active', ativo);
      if (ativo) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    atualizarResultadosCatalogo();
    atualizarTabelaPedidos();
    LuaKids.maisVendidos.atualizarControles();
    if (nome === 'finalizar' && rolar) LuaKids.fechamento.iniciarAvisosEntrega();
    else atualizarAvisoEntrega();
    if (rolar) {
      window.scrollTo(0, 0);
      conteudo.focus({ preventScroll: true });
    }
    LuaKids.catalogo.aplicarRolagemSolicitada();
    LuaKids.acesso.atualizarReenvio();
    void LuaKids.captcha.sincronizar();
    LuaKids.contatoPedido.sincronizar(rolar);
  }
  registrarRenderizador(renderizarPagina);
  // Não consulta a sacola antes da leitura: uma rede lenta não deve apagar seus IDs.
  if (LuaKids.catalogoDados.ativo) {
    selecionar('#conteudo').innerHTML = '<div class="container section"><p role="status">Carregando o catálogo…</p></div>';
    await LuaKids.catalogoDados.carregar();
  }
  carregarEstado();
  LuaKids.favoritos.acompanhar(() => {
    renderizarCabecalho();
    // Uma consulta de favoritos não deve reconstruir o formulário de fechamento.
    if (['inicio', 'catalogo', 'produto', 'favoritos', 'pedidos'].includes(lerRota().parts[0] || 'inicio'))
      renderizarPagina(false);
  });
  LuaKids.favoritos.inicializar();
  LuaKids.pedidosConta.acompanhar(() => {
    renderizarCabecalho();
    if (['pedido', 'pedidos', 'favoritos'].includes(lerRota().parts[0])) renderizarPagina(false);
    const avisoEnvio = selecionar('#envio-pedido-pendente');
    if (avisoEnvio) avisoEnvio.innerHTML = LuaKids.pedidosConta.montarAvisoPendente();
  });
  LuaKids.pedidosConta.inicializar();
  LuaKids.administracao.acompanhar(() => {
    renderizarRodape();
    if (lerRota().parts[0] === 'painel') renderizarPagina(false);
  });
  LuaKids.administracao.inicializar();
  LuaKids.comprovantesConta.acompanhar(() => {
    if (['pedido','painel'].includes(lerRota().parts[0])) renderizarPagina(false);
  });
  LuaKids.comprovantesConta.inicializar();
  LuaKids.atualizacoesConta.acompanhar(() => {
    if (['pedido', 'pedidos', 'painel'].includes(lerRota().parts[0])) renderizarPagina(false);
  });
  LuaKids.atualizacoesConta.inicializar();
  let contaDosDialogos = LuaKids.autenticacao.obterConta().id;
  LuaKids.autenticacao.acompanhar(() => {
    const contaAtual = LuaKids.autenticacao.obterConta().id;
    if (contaDosDialogos !== contaAtual) LuaKids.dialogos.fecharTodos();
    contaDosDialogos = contaAtual;
    renderizarCabecalho();
    renderizarPagina(false);
  });
  LuaKids.autenticacao.inicializar().catch(() =>
    LuaKids.avisos.mostrarAviso('Não foi possível iniciar o acesso à conta. Confira a conexão e recarregue.', true));
  renderizarCabecalho();
  renderizarRodape();
  LuaKids.eventos.registrarEventos();
  renderizarPagina(false);
  if (lerRota().parts[0] === 'finalizar') LuaKids.fechamento.iniciarAvisosEntrega();
})().catch(() => {
  document.querySelector('#conteudo').innerHTML = '<div class="container section"><p role="alert">Não foi possível abrir a loja. Recarregue a página para tentar novamente.</p></div>';
});
