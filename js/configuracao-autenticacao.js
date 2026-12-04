/**
 * A prévia comum permanece demonstrativa. Avaliação online exige HTTPS, endereço
 * conhecido e ?acesso=online. O servidor --login-local substitui esta resposta
 * pela configuração do Docker. Nunca colocar segredos ou códigos fixos aqui.
 */
(() => {
  const publico = window.LuaKids.configuracao.SUPABASE;
  const habilitada = location.origin === 'https://guizinj.github.io' &&
    /^\/lua-kids\/(?:index\.html)?$/.test(location.pathname) &&
    new URLSearchParams(location.search).get('acesso') === 'online';
  window.LuaKids.configuracaoAutenticacao = Object.freeze({
    habilitada, ambiente: 'online', url: publico.URL, chavePublicavel: publico.CHAVE_PUBLICAVEL,
    captchaSitekey: '0x4AAAAAAGgB7b6gsuwvwMOL',
    // Etapas online posteriores; leitura por foco/recarga permanece disponível.
    realtimeHabilitado: false, comprovantesHabilitados: false,
  });
})();
