/** Favoritos da conta no banco local; visitante e demonstração continuam separados no navegador. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { obterEstado, alterarEstado } = LuaKids.armazenamento;
  const realAtivo = () => Boolean(LuaKids.autenticacao?.ativa && LuaKids.catalogoDados?.ativo);
  const ouvintes = new Set();
  let iniciado = false, canal;
  let contaId = '', ids = [], pronto = false, carregando = false, erro = '', ocupado = false;
  let geracao = 0, versaoLeitura = 0, consulta, relerDepois = false;
  const avisar = () => { for (const ouvinte of ouvintes) ouvinte(); };
  const acompanhar = ouvinte => { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte); };

  /** A lista do banco fica só em memória; dados locais antigos nunca são importados. */
  function obterIds() {
    if (!realAtivo()) return [...obterEstado().favorites];
    const conta = LuaKids.autenticacao.obterConta();
    if (conta.carregando) return [];
    if (!conta.id) return [...(obterEstado().favoritesByCustomer.visitante || [])];
    return conta.id === contaId ? [...ids] : [];
  }
  const obterSituacao = () => ({ real: realAtivo(), contaId, pronto, carregando, erro, ocupado });
  function atributosBotao() {
    if (!realAtivo()) return '';
    const conta = LuaKids.autenticacao.obterConta();
    const bloqueado = conta.carregando || (conta.id && (!pronto || carregando || ocupado));
    return bloqueado ? 'disabled' + (conta.carregando || carregando || ocupado ? ' aria-busy="true"' : '') : '';
  }

  async function carregar() {
    if (!realAtivo() || !contaId) return false;
    if (ocupado) { relerDepois = true; return false; }
    if (consulta) return consulta;
    const id = contaId, atual = geracao, leitura = ++versaoLeitura;
    const vigente = () => contaId === id && geracao === atual && versaoLeitura === leitura;
    carregando = true; erro = ''; avisar();
    consulta = (async () => {
      try {
        const resposta = await LuaKids.autenticacao.consultarFavoritos();
        if (!vigente()) return false;
        ids = resposta; pronto = true;
        return true;
      } catch {
        if (vigente()) { pronto = false; erro = 'Não foi possível carregar seus favoritos. Confira a conexão e tente novamente.'; }
        return false;
      } finally {
        if (vigente()) { carregando = false; consulta = null; avisar(); }
      }
    })();
    return consulta;
  }

  function atualizarConta() {
    const id = LuaKids.autenticacao.obterConta().id;
    if (id !== contaId) {
      ++geracao; ++versaoLeitura;
      contaId = id; ids = []; pronto = false; erro = ''; carregando = false;
      ocupado = false; consulta = null; relerDepois = false;
      avisar();
    }
    if (id && !pronto && !carregando && !erro) carregar();
  }

  function inicializar() {
    if (iniciado || !realAtivo()) return;
    iniciado = true;
    LuaKids.autenticacao.acompanhar(atualizarConta);
    window.addEventListener('focus', carregar);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) carregar(); });
    // Só anuncia que houve alteração. Cada aba consulta sua própria sessão sob RLS.
    if (typeof BroadcastChannel === 'function') {
      try {
        canal = new BroadcastChannel('lua-kids:favoritos-' + LuaKids.autenticacao.ambiente + ':v1');
        canal.onmessage = evento => { if (evento.data === 'favoritos-alterados') carregar(); };
      } catch { /* Retomar foco/recarregar continua consultando o banco. */ }
    }
    atualizarConta();
  }

  async function alternarNaConta(produtoId) {
    const id = contaId, atual = geracao;
    if (!id || LuaKids.autenticacao.obterConta().id !== id)
      throw new Error('Confira sua conta antes de salvar os favoritos.');
    if (!pronto || carregando) throw new Error('Aguarde a leitura dos favoritos ou tente carregá-los novamente.');
    if (ocupado) throw new Error('Aguarde o salvamento do favorito.');
    const guardar = !ids.includes(produtoId);
    ocupado = true; ++versaoLeitura; avisar();
    try {
      const confirmado = await LuaKids.autenticacao.salvarFavorito(produtoId, guardar);
      if (geracao !== atual || contaId !== id || LuaKids.autenticacao.obterConta().id !== id)
        throw new Error('A conta mudou. Confira o acesso antes de continuar.');
      ids = confirmado ? [...new Set([...ids, produtoId])] : ids.filter(item => item !== produtoId);
      canal?.postMessage('favoritos-alterados');
      return confirmado;
    } finally {
      if (geracao === atual && contaId === id) {
        ocupado = false; avisar();
        if (relerDepois) { relerDepois = false; carregar(); }
      }
    }
  }

  function alternarFavorito(id) {
    if (realAtivo() && LuaKids.autenticacao.obterConta().carregando)
      throw new Error('Aguarde a recuperação da conta.');
    if (realAtivo() && LuaKids.autenticacao.obterConta().id) return alternarNaConta(id);
    alterarEstado(copia => {
      const chave = realAtivo() ? 'visitante' : LuaKids.contas.chavePerfil(copia);
      const lista = copia.favoritesByCustomer[chave] || [];
      const nova = lista.includes(id) ? lista.filter(item => item !== id) : [...lista, id];
      copia.favoritesByCustomer[chave] = nova;
      if (LuaKids.contas.chavePerfil(copia) === chave) copia.favorites = [...nova];
    });
    return obterIds().includes(id);
  }

  LuaKids.favoritos = { alternarFavorito, obterIds, obterSituacao, atributosBotao, acompanhar, inicializar, carregar };
})();
