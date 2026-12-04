/** Renderiza arquivos locais no navegador sob a origem autorizada; não publica o site.
 * Consulta apenas catálogo e CAPTCHA/login com credencial inexistente. Zero OTP/SMS.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { abrirNavegador } = require('./apoio/navegador.cjs');
const raiz = path.resolve(__dirname, '..');
let navegador;
const resultado = { data: new Date().toISOString(), origem: 'https://guizinj.github.io/lua-kids/?acesso=online',
  frontend: 'Arquivos locais substituídos somente na sessão DevTools isolada, sem publicação.',
  captchaValido: false, tokenReutilizadoRecusado: false, sms: 0, contasCriadas: 0, chamadas: [] };
(async () => {
  navegador = await abrirNavegador(9265);
  const p = navegador.pagina;
  p.aoEvento('Fetch.requestPaused', async ({ requestId, request }) => {
    const url = new URL(request.url), relativo = url.pathname.slice('/lua-kids/'.length) || 'index.html';
    const arquivo = path.resolve(raiz, relativo);
    if (!arquivo.startsWith(raiz + path.sep) || relativo.split(/[\\/]/).some(x => x.startsWith('.'))) {
      await p.enviar('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }); return;
    }
    const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
    const tipo = tipos[path.extname(arquivo)];
    if (!tipo || !fs.existsSync(arquivo)) { await p.enviar('Fetch.fulfillRequest', { requestId, responseCode: 404 }); return; }
    await p.enviar('Fetch.fulfillRequest', { requestId, responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: tipo + (['text/html', 'text/javascript', 'text/css'].includes(tipo) ? '; charset=utf-8' : '') }],
      body: fs.readFileSync(arquivo).toString('base64') });
  });
  await p.enviar('Fetch.enable', { patterns: [{ urlPattern: 'https://guizinj.github.io/lua-kids/*', requestStage: 'Request' }] });
  await p.enviar('Page.navigate', { url: resultado.origem + '#/entrar' });
  await p.esperar('window.LuaKids?.autenticacao?.ambiente === "online" && !!document.querySelector("#formulario-login")', 'acesso online em sessão isolada', 30000);
  resultado.telaOnline = true;
  try {
    await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'Turnstile real', 40000);
  } catch {
    resultado.pendente = 'Desafio real não concluído no navegador automatizado; conferir manualmente sem desativar CAPTCHA.';
    console.log('Tela online conferida; Turnstile real requer conferência manual. Nenhum SMS solicitado.'); return;
  }
  for (const repeticao of [false, true]) {
    const r = await p.avaliar(`(async () => {
      const c=LuaKids.configuracaoAutenticacao;
      const r=await fetch(c.url+'/auth/v1/token?grant_type=password',{method:'POST',
        headers:{apikey:c.chavePublicavel,'Content-Type':'application/json'},
        body:JSON.stringify({phone:'+12025550199',password:'Inexistente-'+crypto.randomUUID(),
          gotrue_meta_security:{captcha_token:LuaKids.captcha.obterToken()}})});
      const d=await r.json();return {status:r.status,erro:d.error_code,sessao:!!d.access_token};
    })()`);
    assert.equal(r.status, 400); assert.equal(r.sessao, false);
    resultado.chamadas.push({ repeticao, ...r });
    assert.equal(r.erro, repeticao ? 'captcha_failed' : 'invalid_credentials');
    if (repeticao) resultado.tokenReutilizadoRecusado = true; else resultado.captchaValido = true;
  }
  assert.ok(!navegador.requisicoes.some(r => /\/auth\/v1\/(otp|verify|signup)/.test(r.url)));
  resultado.semSolicitacaoOtp = true;
  console.log('CAPTCHA real válido aceito e reutilização recusada pela API, sem sessão/cadastro/SMS.');
})().catch(e => { resultado.falha = e.message; console.error(e.message); process.exitCode = 1; })
  .finally(async () => {
    if (navegador) await navegador.fechar();
    fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261204_captcha_real.json'), JSON.stringify(resultado, null, 2) + '\n');
  });
