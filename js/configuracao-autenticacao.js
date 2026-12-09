/**
 * Nos endereços HTTPS autorizados, o acesso online é o padrão, sem parâmetro extra.
 * Arquivo/localhost continuam demonstrativos. O servidor --login-local substitui esta resposta
 * pela configuração do Docker. Nunca colocar segredos ou códigos fixos aqui.
 */
(() => {
  const publico = window.LuaKids.configuracao.SUPABASE;
  const habilitada = (location.origin === 'https://guizinj.github.io' &&
    /^\/lua-kids\/(?:index\.html)?$/.test(location.pathname)) ||
    (location.origin === 'https://lua-kids.vercel.app' &&
    /^\/(?:index\.html)?$/.test(location.pathname));
  window.LuaKids.configuracaoAutenticacao = Object.freeze({
    habilitada, ambiente: 'online', url: publico.URL, chavePublicavel: publico.CHAVE_PUBLICAVEL,
    captchaSitekey: '0x4AAAAAAGgB7b6gsuwvwMOL',
    // Sinais privados e comprovantes autenticados no endereço online autorizado.
    realtimeHabilitado: true, comprovantesHabilitados: true,
    // A interface consulta o contrato do banco antes de ativar pagamento e motivos.
    pagamentosHabilitados: true,
  });
})();
