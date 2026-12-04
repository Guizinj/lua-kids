/** Contrato de tokens/rotas com SDK simulado; não comprova validação da Cloudflare. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
let atual = { isConnected: true }, opcoes, resets = 0, removidos = 0;
const aviso = { textContent: '' };
const contexto = vm.createContext({
  window: { LuaKids: { autenticacao: { ativa: true }, configuracaoAutenticacao: { captchaSitekey: 'publica' } },
    turnstile: { render: (elemento, parametros) => { opcoes = parametros; return 'widget'; },
      remove: () => { removidos++; }, reset: () => { resets++; } } },
  document: { querySelector: seletor => seletor === '#acesso-captcha' ? atual : aviso },
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/servicos/captcha.js'), 'utf8'), contexto);
(async () => {
  const captcha = contexto.window.LuaKids.captcha;
  await captcha.sincronizar();
  assert.throws(captcha.obterToken);
  opcoes.callback('temporario'); assert.equal(captcha.obterToken(), 'temporario');
  opcoes['expired-callback'](); assert.throws(captcha.obterToken);
  opcoes.callback('outro'); captcha.reiniciar(); assert.equal(resets, 1); assert.throws(captcha.obterToken);
  opcoes['error-callback'](); assert.throws(captcha.obterToken); assert.match(aviso.textContent, /Não foi possível/);
  const antiga = opcoes;
  atual.isConnected = false; atual = { isConnected: true };
  await captcha.sincronizar();
  antiga.callback('atrasado'); assert.throws(captcha.obterToken);
  opcoes.callback('novo'); assert.equal(captcha.obterToken(), 'novo');
  atual.isConnected = false; atual = null;
  await captcha.sincronizar(); assert.throws(captcha.obterToken); assert.equal(removidos, 2);
  console.log('OK: token ausente/expirado/erro, renovação e callback de outra tela não autorizam envio. SDK simulado.');
})().catch(erro => { console.error(erro.message); process.exitCode = 1; });
