/** Condições locais: reinício da demonstração e armazenamento indisponível. */
const assert = require('node:assert/strict');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const origem = process.env.ORIGEM_LOGIN_LOCAL || 'http://127.0.0.1:5173';
assert.equal(new URL(origem).hostname, '127.0.0.1');
let navegador;
async function solicitarComIntervalo(pagina, telefone) {
  const expressao = `LuaKids.autenticacao.solicitarCodigo(${JSON.stringify(telefone)}, {captchaToken:'XXXX.DUMMY.TOKEN.XXXX'})`;
  try { await pagina.avaliar(expressao); }
  catch (erro) {
    if (!erro.message.includes('Muitas tentativas')) throw erro;
    for (let intervalo = 0; intervalo < 7; intervalo++) {
      console.log('Aguardando intervalo local antes de uma única repetição.');
      await pausa(10000);
    }
    await pagina.avaliar(expressao);
  }
}
(async () => {
  navegador = await abrirNavegador(9252);
  const pagina = navegador.pagina;
  await pagina.enviar('Page.navigate', { url: origem + '/#/entrar' });
  await pagina.esperar('window.LuaKids?.autenticacao?.ativa && !LuaKids.autenticacao.obterConta().carregando', 'iniciar local');
  await solicitarComIntervalo(pagina, '+12025550101');
  await pagina.avaliar('LuaKids.autenticacao.confirmarCodigo("246810")');
  await pagina.esperar('LuaKids.autenticacao.obterConta().id', 'entrar como A');
  const id = await pagina.avaliar('LuaKids.autenticacao.obterConta().id');
  const endereco = await pagina.avaliar('LuaKids.autenticacao.obterConta().endereco');
  await pagina.clicar('[data-action=reset]');
  await pagina.clicar('[data-action=dialogo-confirmar]');
  assert.equal(await pagina.avaliar('LuaKids.armazenamento.obterEstado().profile.id'), 'auth-local:' + id);
  assert.equal(await pagina.avaliar('LuaKids.autenticacao.obterConta().id'), id);
  assert.deepEqual(await pagina.avaliar('LuaKids.autenticacao.obterConta().endereco'), endereco);
  assert.deepEqual(await pagina.avaliar('LuaKids.armazenamento.obterEstado().cart'), {});
  console.log('OK: reiniciar dados demonstrativos preserva sessão e identidade da conta.');
  await pagina.avaliar('LuaKids.autenticacao.sair()');

  await pagina.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `
    Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Bloqueado no teste','SecurityError')}});
  ` });
  await pagina.recarregar();
  await pagina.navegar('entrar');
  assert.ok(await pagina.avaliar('LuaKids.autenticacao.obterConta().somenteMemoria && !!document.querySelector(".storage-warning")'));
  await pagina.avaliar('LuaKids.sacola.adicionarGrade(LuaKids.catalogoDados.ativo ? "vestido-3-babados-laco" : "vestido-flor-de-lua",3)');
  const sacola = await pagina.avaliar('LuaKids.armazenamento.obterEstado().cart');
  await solicitarComIntervalo(pagina, '+12025550102');
  await pagina.avaliar('LuaKids.autenticacao.confirmarCodigo("135790")');
  assert.ok(await pagina.avaliar('LuaKids.autenticacao.obterConta().id && document.body.textContent.includes("não permite salvar a sessão")'));
  assert.deepEqual(await pagina.avaliar('LuaKids.armazenamento.obterEstado().cart'), sacola);
  await pagina.avaliar('LuaKids.autenticacao.sair()');
  assert.deepEqual(await pagina.avaliar('LuaKids.armazenamento.obterEstado().cart'), sacola);
  await pagina.recarregar();
  assert.ok(await pagina.avaliar('!LuaKids.autenticacao.obterConta().id'));
  assert.equal(navegador.erros.length, 0);
  console.log('OK: armazenamento bloqueado permite login/saída em memória sem perder sacola na sessão; recarregar volta como visitante.');
})().catch(erro => { console.error('Falha nas condições de login:', erro.message); process.exitCode = 1; })
  .finally(async () => {
    if (navegador) {
      try { await navegador.pagina.avaliar('LuaKids.autenticacao.obterConta().id ? LuaKids.autenticacao.sair() : undefined'); } catch { /* Pode já ter encerrado. */ }
      await navegador.fechar();
    }
  });
