/**
 * Estado local da demonstração; não é banco, autenticação ou transação de produção.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const chaveArmazenamento = LuaKids.configuracao.CHAVE_ARMAZENAMENTO +
    (LuaKids.configuracaoAutenticacao?.habilitada && LuaKids.configuracaoAutenticacao.ambiente === 'online'
      ? ':conta-online' : LuaKids.catalogoDados?.ativo ? ':catalogo-' + (LuaKids.catalogoDados.ambiente || 'local') : '');
  const { criarEstadoInicial } = LuaKids.demonstracao;
  const { encontrarProduto } = LuaKids.utilitarios;

  let estado;
  let armazenamentoDisponivel = true;
  /** A prévia com catálogo real tem sacola/pedidos de teste próprios, sem importar exemplos. */
  function criarEstadoDaPrevia() {
    const inicial = criarEstadoInicial();
    if (LuaKids.catalogoDados?.ativo)
      Object.assign(inicial, { profile: {}, orders: [], stock: {}, sold: {} });
    return reconciliarCatalogo(inicial);
  }
  function reconciliarCatalogo(copia) {
    if (!LuaKids.catalogoDados?.ativo || !LuaKids.catalogoDados.obterSituacao().pronto) return copia;
    // Na loja integrada o estoque já vem do banco; exemplos antigos não o reduzem.
    copia.stock = Object.fromEntries(LuaKids.catalogoDados.listar().map(produto => {
      const reservado = LuaKids.pedidosConta?.ativo ? 0 : copia.orders.filter(pedido => pedido.reserved).reduce((soma, pedido) =>
        soma + pedido.items.filter(item => item.productId === produto.id)
          .reduce((total, item) => total + item.quantity, 0), 0);
      return [produto.id, Math.max(0, produto.stock - reservado)];
    }));
    return copia;
  }
  function atualizarCatalogo() { alterarEstado(reconciliarCatalogo); }
  /**
   * Migração aditiva: os dados globais antigos pertencem só ao perfil então ativo.
   * Não altera pedidos/anexos; accountRevision independe da versão legada do estado.
   */
  function prepararContas(salvo) {
    // Referências de envios reais locais aguardando confirmação; não são pedidos importados.
    if (!salvo.pedidosPendentesPorConta || typeof salvo.pedidosPendentesPorConta !== 'object' || Array.isArray(salvo.pedidosPendentesPorConta))
      salvo.pedidosPendentesPorConta = {};
    const chave = salvo.profile.id || 'visitante';
    if (salvo.accountRevision !== 2) {
      salvo.favoritesByCustomer = { [chave]: [...salvo.favorites] };
      salvo.draftsByCustomer = { [chave]: { ...salvo.checkoutDraft } };
      salvo.addressesByCustomer = {};
      if (salvo.profile.street && salvo.profile.city && salvo.profile.uf) {
        const campos = ['cep', 'city', 'uf', 'street', 'number', 'neighborhood', 'complement'];
        salvo.addressesByCustomer[chave] = Object.fromEntries(
          campos.map((campo) => [campo, salvo.profile[campo] || '']),
        );
      }
      salvo.customersById = Object.fromEntries(
        salvo.orders.map(({ customer }) => [
          customer.id,
          { id: customer.id, name: customer.name, phone: customer.phone },
        ]),
      );
      if (salvo.profile.id)
        salvo.customersById[chave] = {
          id: salvo.profile.id,
          name: salvo.profile.name,
          phone: salvo.profile.phone,
        };
      salvo.accountRevision = 2;
    }
    salvo.favorites = [...(salvo.favoritesByCustomer[chave] || [])];
    salvo.checkoutDraft = { ...(salvo.draftsByCustomer[chave] || {}) };
    return salvo;
  }
  /**
   * Restaura o mesmo formato antigo; se o navegador bloquear o armazenamento, usa memória e
   * avisa.
   */
  function carregarEstado() {
    const inicial = criarEstadoDaPrevia();
    estado = null;
    armazenamentoDisponivel = true;
    try {
      const salvo = JSON.parse(localStorage.getItem(chaveArmazenamento) || 'null');
      if (
        salvo &&
        salvo.version === 1 &&
        Array.isArray(salvo.orders) &&
        salvo.cart &&
        salvo.stock &&
        salvo.profile &&
        Array.isArray(salvo.favorites)
      ) {
        estado = { ...inicial, ...salvo };
        for (const id of Object.keys(estado.cart))
          if (
            (!LuaKids.catalogoDados?.ativo && !encontrarProduto(id)) ||
            !Number.isInteger(estado.cart[id]) ||
            estado.cart[id] < 1
          )
            delete estado.cart[id];
      } else estado = inicial;
      prepararContas(estado);
      reconciliarCatalogo(estado);
      localStorage.setItem(chaveArmazenamento, JSON.stringify(estado));
    } catch {
      // Se apenas a gravação falhou (por exemplo, limite ao migrar), conserva os
      // registros já recuperados em memória em vez de substituí-los por exemplos.
      estado = estado || prepararContas(inicial);
      armazenamentoDisponivel = false;
      if (!document.querySelector('.storage-warning')) {
        const aviso = document.createElement('div');
        aviso.className = 'storage-warning';
        aviso.textContent =
          'Não foi possível salvar a sacola e as preferências neste navegador. Elas podem ser perdidas ao fechar a página. Os pedidos já registrados na sua conta permanecem salvos.';
        document.body.append(aviso);
      }
    }
  }
  /**
   * Lê o estado atual. As alterações devem passar por alterarEstado, não por mutação direta.
   */
  function obterEstado() {
    return estado;
  }
  /**
   * Antes de uma atualização assíncrona de conta, lê gravações recentes de outra aba.
   * Não grava, não troca por exemplos em caso de falha e não simula transação real.
   */
  function sincronizarEstadoPersistido() {
    if (!armazenamentoDisponivel) return;
    try {
      const salvo = JSON.parse(localStorage.getItem(chaveArmazenamento) || 'null');
      if (salvo?.version === 1 && Array.isArray(salvo.orders) && salvo.cart &&
          salvo.stock && salvo.profile && Array.isArray(salvo.favorites)) {
        const recente = prepararContas({ ...estado, ...salvo });
        for (const id of Object.keys(recente.cart))
          if ((!LuaKids.catalogoDados?.ativo && !encontrarProduto(id)) || !Number.isInteger(recente.cart[id]) || recente.cart[id] < 1)
            delete recente.cart[id];
        estado = reconciliarCatalogo(recente);
      }
    } catch { /* Mantém a cópia atual se a leitura não estiver disponível. */ }
  }
  /**
   * Altera uma cópia e salva antes de substituir o estado em memória. Se a função ou gravação
   * falhar,
   * descarta a cópia. Isso evita movimentos parciais nesta sessão; não resolve concorrência
   * real.
   * @param {Function} alterar Função que recebe e modifica somente a cópia do estado.
   */
  function alterarEstado(alterar) {
    const copia = JSON.parse(JSON.stringify(estado));
    alterar(copia);
    if (armazenamentoDisponivel) {
      try {
        localStorage.setItem(chaveArmazenamento, JSON.stringify(copia));
      } catch {
        throw new Error(
          'Não foi possível salvar as alterações neste navegador. Verifique o espaço disponível e tente novamente.',
        );
      }
    }
    estado = copia;
  }
  /**
   * Restaura os exemplos só na chave da loja. O checklist da reunião usa outra chave e é
   * preservado.
   */
  function reiniciarDemonstracao() {
    alterarEstado((copia) => {
      const pendentes = copia.pedidosPendentesPorConta;
      for (const chave of Object.keys(copia)) delete copia[chave];
      Object.assign(copia, prepararContas(criarEstadoDaPrevia()));
      copia.pedidosPendentesPorConta = pendentes;
    });
  }

  LuaKids.armazenamento = { carregarEstado, obterEstado, alterarEstado, reiniciarDemonstracao,
    sincronizarEstadoPersistido, atualizarCatalogo, chaveArmazenamento };
})();
