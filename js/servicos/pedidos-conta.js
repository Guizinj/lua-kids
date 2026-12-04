/** Pedidos da conta no banco local, separados dos exemplos e do painel demonstrativo. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const ativo = Boolean(LuaKids.autenticacao.ativa && LuaKids.catalogoDados.ativo);
  const copiar = valor => JSON.parse(JSON.stringify(valor));
  const { obterEstado, alterarEstado, sincronizarEstadoPersistido } = LuaKids.armazenamento;
  const ouvintes = new Set();
  let contaId = '', lista = [], pronto = false, carregando = false, erro = '', ocupado = false;
  let geracao = 0, versao = 0, consulta, iniciado = false, canal, aviso = '';
  const avisar = () => { for (const ouvinte of ouvintes) ouvinte(); };
  const acompanhar = ouvinte => { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte); };
  const obterLista = () => LuaKids.autenticacao.obterConta().id === contaId ? copiar(lista) : [];
  const obterPedido = codigo => obterLista().find(pedido => pedido.id === codigo);
  const obterSituacao = () => ({ pronto, carregando, erro, ocupado, aviso });
  function obterPendente() {
    const id = LuaKids.autenticacao.obterConta().id;
    const pendente = id && obterEstado().pedidosPendentesPorConta[id];
    return pendente?.parametros?.p_cliente_id === id ? copiar(pendente) : null;
  }

  async function carregar() {
    if (!ativo || !contaId) return false;
    if (consulta) return consulta;
    const atual = ++versao, conta = contaId, g = geracao;
    const vigente = () => atual === versao && g === geracao && conta === contaId;
    carregando = true; erro = ''; avisar();
    consulta = (async () => {
      try {
        const pedidos = await LuaKids.autenticacao.consultarPedidos();
        if (!vigente()) return false;
        lista = pedidos; pronto = true; return true;
      } catch {
        if (vigente()) { pronto = false; erro = 'Não foi possível carregar seus pedidos. Confira a conexão e tente novamente.'; }
        return false;
      } finally { if (vigente()) { carregando = false; consulta = null; avisar(); } }
    })();
    return consulta;
  }

  function atualizarConta() {
    const id = LuaKids.autenticacao.obterConta().id;
    if (contaId !== id) {
      ++geracao; ++versao; contaId = id; lista = []; consulta = null;
      pronto = false; carregando = false; erro = ''; ocupado = false; aviso = ''; avisar();
    }
    if (id && !pronto && !carregando && !erro) carregar();
  }
  function inicializar() {
    if (!ativo || iniciado) return;
    iniciado = true;
    LuaKids.autenticacao.acompanhar(atualizarConta);
    const aoRetomar = () => {
      if (['pedido', 'pedidos'].includes(LuaKids.navegacao.lerRota().parts[0])) carregar();
    };
    window.addEventListener('focus', aoRetomar);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) aoRetomar(); });
    if (typeof BroadcastChannel === 'function') {
      try { canal = new BroadcastChannel('lua-kids:pedidos-' + LuaKids.autenticacao.ambiente + ':v1'); canal.onmessage = e => { if (['pedido-registrado', 'pedido-confirmado', 'pedido-cancelado', 'pedido-atualizado'].includes(e.data)) carregar(); }; }
      catch { /* Recarregar/retomar foco continua consultando o banco. */ }
    }
    atualizarConta();
  }

  function concluir(pendente) {
    aviso = '';
    try {
      sincronizarEstadoPersistido();
      alterarEstado(estado => {
        const id = pendente.parametros.p_cliente_id;
        const sacolaAtual = JSON.stringify(Object.entries(estado.cart).sort());
        const sacolaEnviada = JSON.stringify(Object.entries(pendente.sacola).sort());
        if (sacolaAtual === sacolaEnviada) estado.cart = {};
        else aviso = 'Pedido registrado. Sua sacola mudou durante o envio e foi mantida para revisão.';
        const chave = LuaKids.autenticacao.chavePerfil(id);
        try {
          if (JSON.stringify(LuaKids.pedidosDados.montarEntrega(estado.draftsByCustomer[chave] || {})) === JSON.stringify(pendente.parametros.p_entrega)) {
            estado.draftsByCustomer[chave] = {};
            if (estado.profile.id === chave) estado.checkoutDraft = {};
          }
        } catch { /* Rascunho novo/incompleto deve ser preservado. */ }
        if (estado.pedidosPendentesPorConta[id]?.parametros.p_solicitacao_id === pendente.parametros.p_solicitacao_id)
          delete estado.pedidosPendentesPorConta[id];
      });
    } catch {
      aviso = 'Pedido registrado no banco. Não foi possível atualizar a sacola deste navegador; confira o histórico antes de tentar outro pedido.';
    }
  }

  async function enviar(pendente) {
    if (ocupado) throw new Error('Aguarde a confirmação do envio atual.');
    const id = contaId, g = geracao;
    if (!id || pendente.parametros.p_cliente_id !== id) throw new Error('Entre na conta correspondente para conferir o envio.');
    ocupado = true; aviso = ''; avisar();
    try {
      const codigo = await LuaKids.autenticacao.registrarPedido(pendente.parametros);
      if (g !== geracao || contaId !== id) throw new Error('A conta mudou. Confira o envio anterior na conta correspondente.');
      concluir(pendente);
      // Uma leitura iniciada antes da gravação não pode ocultar o pedido concluído.
      ++versao; consulta = null; carregando = false;
      await carregar();
      if (g !== geracao || contaId !== id) throw new Error('A conta mudou. Confira o acesso antes de continuar.');
      try { canal?.postMessage('pedido-registrado'); } catch { /* Não altera o registro já confirmado. */ }
      return codigo;
    } catch (falha) {
      if (falha.definitivo && g === geracao && contaId === id) {
        try { alterarEstado(estado => {
          if (estado.pedidosPendentesPorConta[id]?.parametros.p_solicitacao_id === pendente.parametros.p_solicitacao_id)
            delete estado.pedidosPendentesPorConta[id];
        }); } catch { /* Conserva a referência para repetir com segurança. */ }
      }
      throw falha;
    } finally { if (g === geracao && contaId === id) { ocupado = false; avisar(); } }
  }

  async function registrar(valores) {
    const id = LuaKids.autenticacao.obterConta().id;
    if (!id || id !== contaId) throw new Error('Entre na sua conta para registrar o pedido.');
    if (LuaKids.sacola.listarIndisponiveis().length) throw new Error('Revise os modelos indisponíveis na sacola.');
    const itens = LuaKids.pedidosDados.montarItens(LuaKids.sacola.listarItensSacola());
    const entrega = LuaKids.pedidosDados.montarEntrega(valores);
    let pendente = obterPendente();
    if (pendente && (JSON.stringify(pendente.parametros.p_itens) !== JSON.stringify(itens) ||
        JSON.stringify(pendente.parametros.p_entrega) !== JSON.stringify(entrega)))
      throw new Error('Um envio anterior ainda precisa de confirmação. Use “Conferir envio anterior” em Meus pedidos antes de registrar outro.');
    if (!pendente) {
      pendente = { parametros: { p_cliente_id: id, p_solicitacao_id: crypto.randomUUID(), p_itens: itens, p_entrega: entrega },
        sacola: copiar(obterEstado().cart) };
      alterarEstado(estado => { estado.pedidosPendentesPorConta[id] = pendente; });
    }
    return enviar(pendente);
  }
  async function retomarEnvio() {
    const pendente = obterPendente();
    if (!pendente) throw new Error('Não há envio anterior aguardando confirmação nesta conta.');
    return enviar(pendente);
  }
  const recarregar = () => { ++versao; consulta = null; carregando = false; return carregar(); };
  function montarAvisoPendente() {
    if (!ativo || !obterPendente()) return '';
    if (ocupado) return '<p role="status">Confirmando o registro do seu pedido…</p>';
    return '<div class="notice" style="margin-bottom:18px"><p>Um envio anterior ainda precisa de confirmação. Confira esse envio antes de registrar outro pedido.</p><button type="button" class="button secondary" data-action="pedido-retomar">Conferir envio anterior</button></div>';
  }
  LuaKids.pedidosConta = { ativo, inicializar, acompanhar, carregar, recarregar, obterLista, obterPedido,
    obterSituacao, obterPendente, registrar, retomarEnvio, montarAvisoPendente };
})();
