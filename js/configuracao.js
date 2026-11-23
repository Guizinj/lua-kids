/**
 * Configurações compartilhadas. Nenhuma credencial secreta deve ser colocada aqui.
 */
window.LuaKids = {
  configuracao: Object.freeze({
    /**
     * A chave e a versão permanecem iguais para preservar os dados locais existentes.
     */
    CHAVE_ARMAZENAMENTO: 'lua-kids:prototype:v1',
    /**
     * Projeto de desenvolvimento. A chave publicável identifica o site, não o cliente.
     * As permissões reais dependerão da sessão e das regras no banco/API.
     * O catálogo publicado pode ser lido por visitantes. Login e escritas da conta
     * continuam desativados na prévia; nenhum dado demonstrativo é enviado ao banco.
     */
    SUPABASE: Object.freeze({
      AMBIENTE: 'desenvolvimento',
      CATALOGO_PUBLICO: true,
      URL: 'https://emzmtlpibcripzhzgrgx.supabase.co',
      CHAVE_PUBLICAVEL: 'sb_publishable_ZIA1uMfwbyLGJKAq9FjFKA_wgADkX8O',
    }),
    /**
     * Telefone provisório aprovado para atendimento; não é uma chave de integração.
     */
    WHATSAPP_LOJA: '5581981164812',
    ROTULOS_STATUS: Object.freeze({
      aguardando: 'Aguardando confirmação',
      confirmado: 'Confirmado',
      preparando: 'Em preparação',
      enviado: 'Enviado',
      entregue: 'Entregue',
      cancelado: 'Cancelado',
    }),
  }),
};
