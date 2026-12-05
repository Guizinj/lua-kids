/** Painel real local: autorização no banco, cache da sessão e operações atômicas de estoque. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const ativo = Boolean(LuaKids.autenticacao.ativa && LuaKids.catalogoDados.ativo);
  const ouvintes = new Set(), copiar = valor => JSON.parse(JSON.stringify(valor));
  let id = '', geracao = 0, versao = 0, lista = [], acesso = false, pronto = false, carregando = false, ocupado = false, erro = '', consulta, canal;
  const avisar = () => { for (const ouvinte of ouvintes) ouvinte(); };
  const acompanhar = ouvinte => { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte); };
  const obterSituacao = () => ({ acesso, pronto, carregando, ocupado, erro });
  const obterLista = () => id === LuaKids.autenticacao.obterConta().id && acesso && pronto ? copiar(lista) : [];
  const obterPedido = codigo => obterLista().find(p => p.id === codigo);
  async function carregar() {
    if (!ativo || !id) return false;
    if (consulta) return consulta;
    const atual = id, g = geracao, v = ++versao;
    const vigente = () => atual === id && g === geracao && v === versao;
    carregando = true; erro = ''; avisar();
    consulta = (async () => {
      try {
        const permitido = await LuaKids.autenticacao.consultarAcessoAdministrativo();
        if (!vigente()) return false;
        acesso = permitido;
        if (!permitido) { lista = []; pronto = true; return false; }
        const pedidos = await LuaKids.autenticacao.consultarPedidosAdministrativos();
        if (!vigente()) return false;
        lista = pedidos; pronto = true; return true;
      } catch (falha) {
        if (vigente()) { lista = []; acesso = false; pronto = false; erro = falha.message; }
        return false;
      } finally { if (vigente()) { carregando = false; consulta = null; avisar(); } }
    })();
    return consulta;
  }
  function atualizarConta() {
    const atual = LuaKids.autenticacao.obterConta().id;
    if (atual === id) return;
    ++geracao; ++versao; id = atual; lista = []; acesso = false; pronto = false; carregando = false; ocupado = false; erro = ''; consulta = null;
    avisar();
    if (id) carregar();
  }
  function inicializar() {
    if (!ativo) return;
    LuaKids.autenticacao.acompanhar(atualizarConta);
    const retomar = () => { if (LuaKids.navegacao.lerRota().parts[0] === 'painel') carregar(); };
    window.addEventListener('focus', retomar);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) retomar(); });
    try { canal = new BroadcastChannel('lua-kids:pedidos-' + LuaKids.autenticacao.ambiente + ':v1'); canal.onmessage = e => { if (['pedido-registrado', 'pedido-confirmado', 'pedido-cancelado', 'pedido-atualizado'].includes(e.data)) retomar(); }; } catch { /* Recarga/foco consulta o banco. */ }
    atualizarConta();
  }
  async function alterar(codigo, administradorEsperado, status, motivo) {
    const cancelar = status === 'cancelado', avancar = ['preparando', 'enviado', 'entregue'].includes(status);
    const aviso = avancar ? 'pedido-atualizado' : cancelar ? 'pedido-cancelado' : 'pedido-confirmado';
    if (ocupado || LuaKids.comprovantesConta?.obterSituacao().ocupado) throw new Error('Aguarde a operação atual.');
    const pedido = obterPedido(codigo), atual = id, g = geracao;
    if (!pedido || !acesso || atual !== administradorEsperado) throw new Error('Confira a conta e o pedido no painel.');
    ocupado = true; avisar();
    try {
      const resultado = await LuaKids.autenticacao[avancar ? 'avancarPedidoAdministrativo' : cancelar ? 'cancelarPedidoAdministrativo' : 'confirmarPedidoAdministrativo'](pedido.bancoId, atual, cancelar ? motivo : status);
      if (id !== atual || g !== geracao) throw new Error('A conta mudou. Confira o resultado na conta administrativa.');
      ++versao; consulta = null; carregando = false;
      await carregar();
      if (id !== atual || g !== geracao) throw new Error('A conta mudou. Confira o resultado na conta administrativa.');
      await LuaKids.catalogoDados.carregar();
      if (id !== atual || g !== geracao) throw new Error('A conta mudou. Confira o resultado na conta administrativa.');
      LuaKids.armazenamento.atualizarCatalogo();
      try { canal?.postMessage(aviso); } catch { /* A transação já foi confirmada. */ }
      LuaKids.pedidosConta.carregar();
      return resultado;
    } catch (falha) {
      if (id === atual && g === geracao) {
        // Uma consulta iniciada antes da gravação não serve para conferir resposta perdida.
        ++versao; consulta = null; carregando = false;
        await carregar();
        // Se a resposta se perdeu mas a releitura confirmou o resultado, atualiza também
        // a disponibilidade. Conserva o aviso de erro para a pessoa conferir a operação.
        if (id === atual && g === geracao && obterPedido(codigo)?.status === status) {
          try {
            await LuaKids.catalogoDados.carregar();
            if (id === atual && g === geracao) {
              LuaKids.armazenamento.atualizarCatalogo();
              try { canal?.postMessage(aviso); } catch { /* Resultado já recuperado do banco. */ }
              LuaKids.pedidosConta.carregar();
            }
          } catch { /* O erro original orienta conferir o resultado; não anuncia novo movimento. */ }
        }
      }
      throw falha;
    } finally { if (id === atual && g === geracao) { ocupado = false; avisar(); } }
  }
  const confirmar = (codigo, administradorEsperado) => alterar(codigo, administradorEsperado, 'confirmado');
  const recarregar = () => { ++versao; consulta = null; carregando = false; return carregar(); };
  const cancelar = (codigo, administradorEsperado, motivo) => alterar(codigo, administradorEsperado, 'cancelado', motivo);
  const avancar = (codigo, administradorEsperado, status) => {
    if (!['preparando', 'enviado', 'entregue'].includes(status)) throw new Error('Etapa de andamento inválida.');
    return alterar(codigo, administradorEsperado, status);
  };

  async function salvarEntrega(codigo, dados, administradorEsperado, versaoBase) {
    const pedido = obterPedido(codigo), atual = id, g = geracao;
    if (ocupado || LuaKids.comprovantesConta?.obterSituacao().ocupado) throw new Error('Aguarde a operação atual.');
    if (!pedido || !acesso || atual !== administradorEsperado) throw new Error('Confira a conta e o pedido no painel.');
    ocupado = true; avisar();
    try {
      return await LuaKids.autenticacao.salvarEntregaAdministrativa(pedido.bancoId, atual, dados, versaoBase);
    } finally {
      if (id === atual && g === geracao) {
        ++versao; consulta = null; carregando = false;
        await carregar();
        if (id === atual && g === geracao) {
          ocupado = false; avisar();
          LuaKids.pedidosConta.carregar();
          try { canal?.postMessage('pedido-atualizado'); } catch { /* A recarga consulta o banco. */ }
        }
      }
    }
  }

  async function registrarPagamento(codigo, administradorEsperado, acao, versaoBase, operacaoId, motivo) {
    const pedido = obterPedido(codigo), atual = id, g = geracao;
    if (ocupado || LuaKids.comprovantesConta?.obterSituacao().ocupado) throw new Error('Aguarde a operação atual.');
    if (!LuaKids.autenticacao.pagamentosHabilitados || !pedido?.payment || !acesso || atual !== administradorEsperado)
      throw new Error('Confira a conta e atualize o pedido no painel.');
    ocupado = true; avisar();
    try {
      return await LuaKids.autenticacao.registrarPagamentoAdministrativo(pedido.bancoId, atual, acao, versaoBase, operacaoId, motivo);
    } finally {
      if (id === atual && g === geracao) {
        ++versao; consulta = null; carregando = false;
        await carregar();
        if (id === atual && g === geracao) {
          ocupado = false; avisar();
          LuaKids.pedidosConta.carregar();
          try { canal?.postMessage('pedido-atualizado'); } catch { /* A recarga consulta o banco. */ }
        }
      }
    }
  }
  function montarBloqueio(retorno = 'painel') {
    if (!LuaKids.autenticacao.obterConta().id) return LuaKids.acesso.montarConvite(retorno);
    if (pronto && acesso) return '';
    return `<div class="container section">${LuaKids.componentes.montarEstadoVazio('user',
      carregando || !pronto && !erro ? 'Conferindo acesso administrativo…' : erro ? 'Não foi possível abrir o painel.' : 'Acesso exclusivo de administrador',
      erro || (pronto ? 'Esta conta é de cliente. Seus pedidos estão em Meus pedidos.' : 'Aguarde a consulta ao banco.'),
      erro ? '<button class="button secondary" data-action="administracao-recarregar">Tentar novamente</button>' : pronto ? '<a class="button" href="#/pedidos">Meus pedidos</a>' : '')}</div>`;
  }
  LuaKids.administracao = { ativo, acompanhar, inicializar, carregar, recarregar, obterSituacao, obterLista, obterPedido, confirmar, cancelar, avancar, salvarEntrega, registrarPagamento, montarBloqueio };
})();
