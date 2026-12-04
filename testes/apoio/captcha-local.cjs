/** Token fictício oficial da Cloudflare, para o segredo de TESTE do Docker. */
const tokenCaptchaLocal = 'XXXX.DUMMY.TOKEN.XXXX';
function comCaptchaLocal(caminho, corpo) {
  return /(?:^|\/)otp$/.test(caminho)
    ? { ...corpo, gotrue_meta_security: { captcha_token: tokenCaptchaLocal } } : corpo;
}
module.exports = { tokenCaptchaLocal, comCaptchaLocal };
