/** Realtime sinaliza mudanças; os dados oficiais são sempre relidos sob as permissões atuais. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids, ouvintes = new Set();
  let iniciado = false, contaId = '', geracao = 0, tentativa = 0, encerrar;
  let conectado = false, conferindo = false, pendente = false, problema = false;
  let agendamento, recuperacao, intervalo = 5000;
  const avisar = () => { for (const ouvinte of ouvintes) ouvinte(); };
  const acompanhar = ouvinte => { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte); };
  const obterSituacao = () => ({ contaId, conectado, conferindo, problema });

  function tentarDepois() {
    if (recuperacao || !contaId || !navigator.onLine) return;
    const g = geracao;
    recuperacao = setTimeout(() => {
      recuperacao = null;
      if (g !== geracao) return;
      if (!conectado) conectar();
      solicitar();
    }, intervalo);
    intervalo = Math.min(intervalo * 2, 30000);
  }

  async function conferir() {
    if (!contaId || conferindo || !navigator.onLine) return;
    const g = geracao;
    conferindo = true;
    try {
      // Um aviso durante a consulta exige outra leitura depois dela, sem perder a última mudança.
      while (pendente && g === geracao && navigator.onLine) {
        pendente = false;
        const resultados = await Promise.allSettled([
          LuaKids.pedidosConta.recarregar(), LuaKids.administracao.recarregar(),
        ]);
        if (g !== geracao) return;
        const falhou = resultados.some(r => r.status === 'rejected') ||
          resultados[0].value !== true || Boolean(LuaKids.administracao.obterSituacao().erro);
        problema = falhou || !conectado;
        if (problema) tentarDepois();
        else { clearTimeout(recuperacao); recuperacao = null; intervalo = 5000; }
        avisar();
        if (falhou) break;
      }
    } finally {
      if (g === geracao) { conferindo = false; avisar(); }
    }
  }
  function solicitar() {
    if (!contaId) return;
    pendente = true;
    clearTimeout(agendamento);
    agendamento = setTimeout(() => { agendamento = null; conferir(); }, 250);
  }
  function conectar() {
    const g = geracao, t = ++tentativa;
    encerrar?.(); encerrar = null; conectado = false;
    if (!contaId || !navigator.onLine) return;
    try {
      encerrar = LuaKids.autenticacao.acompanharAtualizacoes(solicitar, estado => {
        if (g !== geracao || t !== tentativa) return;
        conectado = estado === 'SUBSCRIBED';
        if (conectado) {
          // Inclui a primeira entrada e toda reconexão: recupera o período sem assinatura.
          solicitar();
        } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(estado)) {
          problema = true; tentarDepois();
        }
        avisar();
      });
    } catch { problema = true; tentarDepois(); avisar(); }
  }
  function atualizarConta() {
    const conta = LuaKids.autenticacao.obterConta();
    const atual = conta.erro ? '' : conta.id;
    if (atual === contaId) return;
    ++geracao; ++tentativa;
    clearTimeout(agendamento); clearTimeout(recuperacao);
    agendamento = recuperacao = null;
    encerrar?.(); encerrar = null;
    contaId = atual; conectado = conferindo = pendente = false;
    problema = Boolean(atual && !navigator.onLine); intervalo = 5000;
    conectar(); avisar();
  }
  function retomar() {
    if (!contaId) return;
    if (!conectado) conectar();
    solicitar();
  }
  function inicializar() {
    if (iniciado || !LuaKids.pedidosConta.ativo || LuaKids.configuracaoAutenticacao?.realtimeHabilitado === false) return;
    iniciado = true;
    LuaKids.autenticacao.acompanhar(atualizarConta);
    window.addEventListener('offline', () => {
      ++tentativa; encerrar?.(); encerrar = null; conectado = false;
      clearTimeout(recuperacao); recuperacao = null;
      if (contaId) { problema = true; avisar(); }
    });
    window.addEventListener('online', retomar);
    window.addEventListener('focus', retomar);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) retomar(); });
    atualizarConta();
  }
  function montarAviso() {
    if (!contaId || !problema) return '';
    return `<div class="container"><div class="notice" role="status" data-aviso-atualizacoes><p>${!navigator.onLine
      ? 'Sem conexão. Os pedidos serão conferidos quando a conexão voltar.'
      : 'Reconectando e conferindo os pedidos. As informações exibidas podem estar desatualizadas.'}</p>
      <button class="text-link" data-action="atualizacoes-recarregar">Tentar novamente</button></div></div>`;
  }
  LuaKids.atualizacoesConta = { inicializar, acompanhar, obterSituacao, montarAviso, retomar };
})();
