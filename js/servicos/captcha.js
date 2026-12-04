/** Turnstile: token transitório, renovado a cada envio; segredo fica no Supabase. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  let carregamento, elemento, widget, token = '', geracao = 0;
  const habilitado = () => Boolean(LuaKids.autenticacao.ativa && LuaKids.configuracaoAutenticacao.captchaSitekey);
  const montar = () => habilitado() ? '<div class="acesso-verificacao"><div id="acesso-captcha"></div><p id="captcha-situacao" role="status" aria-live="polite">Carregando verificação de segurança…</p><button class="text-link" type="button" data-action="captcha-repetir">Refazer verificação</button></div>' : '';
  function informar(texto) {
    const aviso = document.querySelector('#captcha-situacao');
    if (aviso) aviso.textContent = texto;
  }
  function carregar() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (carregamento) return carregamento;
    carregamento = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      const limite = setTimeout(() => terminar(false), 15000);
      function terminar(sucesso) {
        clearTimeout(limite);
        script.onload = script.onerror = null;
        if (sucesso && window.turnstile) resolve(window.turnstile);
        else { script.remove(); carregamento = null; reject(new Error('Verificação indisponível. Confira sua conexão e tente novamente.')); }
      }
      script.onload = () => terminar(true);
      script.onerror = () => terminar(false);
      document.head.append(script);
    });
    return carregamento;
  }
  async function sincronizar() {
    const novo = document.querySelector('#acesso-captcha');
    if (elemento === novo) return;
    const atual = ++geracao;
    token = '';
    if (widget !== undefined && window.turnstile) window.turnstile.remove(widget);
    widget = undefined;
    elemento = novo;
    if (!novo || !habilitado()) return;
    try {
      const api = await carregar();
      if (atual !== geracao || !novo.isConnected) return;
      const vigente = () => atual === geracao && novo.isConnected;
      widget = api.render(novo, {
        sitekey: LuaKids.configuracaoAutenticacao.captchaSitekey, language: 'pt-br', theme: 'light', size: 'flexible',
        callback: valor => { if (vigente()) { token = valor; informar('Verificação concluída.'); } },
        'expired-callback': () => { if (vigente()) { token = ''; informar('Verificação expirada. Refaça para continuar.'); } },
        'error-callback': () => { if (vigente()) { token = ''; informar('Não foi possível verificar. Clique em Refazer verificação.'); } return true; },
      });
    } catch (erro) { if (atual === geracao) informar(erro.message); }
  }
  function obterToken() {
    if (!habilitado()) return undefined;
    if (!token || !elemento?.isConnected) throw new Error('Conclua a verificação de segurança antes de continuar.');
    return token;
  }
  function reiniciar() {
    token = '';
    if (widget !== undefined && window.turnstile && elemento?.isConnected) {
      informar('Refazendo verificação de segurança…');
      window.turnstile.reset(widget);
    } else { elemento = undefined; void sincronizar(); }
  }
  LuaKids.captcha = { montar, sincronizar, obterToken, reiniciar };
})();
