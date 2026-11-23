/**
 * Padrão estático: autenticação desativada. O catálogo público online tem
 * configuração própria em configuracao.js; pedidos/painel continuam demonstrativos.
 * Somente servidor.mjs --login-local substitui esta resposta por configuração
 * pública do Supabase local. Nunca colocar segredos ou códigos fixos aqui.
 */
window.LuaKids.configuracaoAutenticacao = Object.freeze({ habilitada: false });
