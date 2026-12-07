/** Cadastro, senha e recuperação reais no Docker; fixture D descartável, sem SMS. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { obterAmbienteLocal, raiz, executarSqlLocal } = require('../ferramentas/apoio/supabase-local.cjs');
const { tokenCaptchaLocal } = require('./apoio/captcha-local.cjs');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const origem = 'http://127.0.0.1:5210', telefone = '+12025550104';
const senhaInicial = 'Local1-' + randomUUID(), senhaNova = 'Local2-' + randomUUID();
const verificacoes = [], chamadas = [];
let ambiente, operador, fixtureId, servidor, navegador, patrimonio;
const ok = texto => { verificacoes.push(texto); console.log('OK: ' + texto); };
const lista = async () => { const r = await operador.auth.admin.listUsers({ perPage: 1000 }); if (r.error) throw new Error('Consulta local de fixtures falhou.'); return r.data.users; };
const snapshot = () => JSON.parse(executarSqlLocal(`select md5(coalesce(jsonb_agg(t order by t::text)::text,'')) as patrimonio from (
  select to_jsonb(p) as t from public.produtos p union all
  select to_jsonb(p) from public.pedidos_clientes p union all
  select to_jsonb(p) from public.entregas_pedidos p
) dados`, { somenteLeitura: true })).rows[0].patrimonio;
async function pedir(rota, corpo, token, metodo = 'POST') {
  const r = await fetch(ambiente.url + '/auth/v1/' + rota, { method: metodo,
    headers: { apikey: ambiente.chave, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(corpo), signal: AbortSignal.timeout(20000) });
  const texto = await r.text(), dados = texto ? JSON.parse(texto) : {};
  chamadas.push({ rota, metodo, status: r.status, erro: dados.error_code || null });
  return { status: r.status, dados };
}
const comCaptcha = corpo => ({ ...corpo, gotrue_meta_security: { captcha_token: tokenCaptchaLocal } });
(async () => {
  ambiente = obterAmbienteLocal({ privilegiado: true });
  operador = createClient(ambiente.url, ambiente.chaveOperador, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.ok(!(await lista()).some(u => '+' + u.phone === telefone), 'Fixture D deve estar ausente. Nenhuma conta existente será sobrescrita.');
  patrimonio = snapshot();
  for (const [rota, corpo] of [['otp', { phone: telefone }], ['token?grant_type=password', { phone: telefone, password: senhaInicial }]]) {
    const r = await pedir(rota, corpo);
    assert.equal(r.dados.error_code, 'captcha_failed'); assert.equal(r.status, 400); assert.ok(!r.dados.access_token);
  }
  assert.ok(!(await lista()).some(u => '+' + u.phone === telefone));
  ok('API recusa OTP e senha sem CAPTCHA, sem criar conta ou sessão.');
  const anonimo = await pedir('user', { password: senhaNova }, null, 'PUT');
  assert.ok([401, 403].includes(anonimo.status));
  ok('API recusa definir senha sem sessão.');
  servidor = spawn(process.execPath, ['servidor.mjs', '--login-local', '--catalogo-demo'], {
    cwd: raiz, env: { ...process.env, PORT: '5210' }, windowsHide: true, stdio: 'ignore',
  });
  for (let i = 0; i < 150; i++) { try { if ((await fetch(origem)).ok) break; } catch {} await pausa(100); }
  navegador = await abrirNavegador(9260);
  const p = navegador.pagina;
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source:
    'window.violacoesCsp=[];document.addEventListener("securitypolicyviolation",e=>window.violacoesCsp.push(e.effectiveDirective));' });
  await p.enviar('Page.navigate', { url: origem + '/#/entrar?voltar=finalizar' });
  await p.esperar('!!document.querySelector("#formulario-login")', 'abrir entrada com senha');
  await p.avaliar('LuaKids.sacola.adicionarGrade("vestido-flor-de-lua",3)');
  const sacola = await p.avaliar('LuaKids.armazenamento.obterEstado().cart');
  await p.clicar('[data-modo="cadastro"]');
  // O recurso externo pode variar de tempo; a prova continua exigindo o token real de teste.
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'Turnstile de teste real concluir', 60000);
  assert.deepEqual(await p.avaliar('window.violacoesCsp'), [], 'Turnstile deve concluir sem violar CSP.');
  await p.preencher('[name="celular"]', telefone);
  const inicioOtp = Date.now();
  await p.enviarFormulario('formulario-celular');
  await p.esperar('!!document.querySelector("#formulario-codigo")', 'solicitar código para cadastro');
  const fixture = (await lista()).find(u => '+' + u.phone === telefone);
  assert.ok(fixture && !fixture.phone_confirmed_at); fixtureId = fixture.id;
  assert.equal((await operador.auth.admin.updateUserById(fixtureId, { password: senhaInicial })).error, null);
  const semConfirmacao = await pedir('token?grant_type=password', comCaptcha({ phone: telefone, password: senhaInicial }));
  assert.equal(semConfirmacao.dados.error_code, 'phone_not_confirmed');
  ok('Cadastro cria somente a fixture; API não permite senha antes de confirmar o celular.');
  await p.preencher('[name="codigo"]', '000000'); await p.enviarFormulario('formulario-codigo');
  await p.esperar('document.querySelector("#acesso-mensagem").textContent.includes("inválido")', 'recusar OTP incorreto');
  assert.ok(!await p.avaliar('LuaKids.autenticacao.obterConta().id'));
  await p.preencher('[name="codigo"]', '445566'); await p.enviarFormulario('formulario-codigo');
  await p.esperar('!!document.querySelector("#formulario-senha")', 'confirmar celular antes da criação de senha');
  await p.recarregar(); await p.esperar('!!document.querySelector("#formulario-senha")', 'recarga conserva etapa sem persistir senha');
  const sessao = await p.avaliar('JSON.parse(localStorage.getItem("lua-kids:auth:local:v1"))');
  const fraca = await pedir('user', { password: 'abc' }, sessao.access_token, 'PUT');
  assert.equal(fraca.dados.error_code, 'weak_password');
  const semNumero = await pedir('user', { password: 'UmaFraseSemNumeros' }, sessao.access_token, 'PUT');
  assert.equal(semNumero.dados.error_code, 'weak_password');
  ok('OTP errado recusado; recarga preserva etapa; API exige tamanho e letras/números.');
  await p.preencher('[name="senha"]', senhaInicial); await p.preencher('[name="confirmacao"]', senhaNova);
  await p.enviarFormulario('formulario-senha');
  await p.esperar('document.querySelector("#acesso-mensagem").textContent.includes("não são iguais")', 'recusar confirmação diferente');
  // Uma senha diferente da fixture administrativa temporária permite testar a criação pelo formulário.
  const senhaCriada = 'Criada3-' + randomUUID();
  await p.preencher('[name="senha"]', senhaCriada); await p.preencher('[name="confirmacao"]', senhaCriada);
  await p.enviarFormulario('formulario-senha');
  await p.esperar('!!document.querySelector("#checkout-form")', 'salvar senha e voltar ao fechamento');
  assert.deepEqual(await p.avaliar('LuaKids.armazenamento.obterEstado().cart'), sacola);
  await p.avaliar('LuaKids.autenticacao.sair()'); await p.navegar('entrar?voltar=finalizar');
  const otpsAntes = navegador.requisicoes.filter(r => /\/auth\/v1\/otp$/.test(r.url)).length;
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação para senha');
  await p.preencher('[name="celular"]', telefone); await p.preencher('[name="senha"]', senhaInicial);
  await p.enviarFormulario('formulario-login');
  await p.esperar('document.querySelector("#acesso-mensagem").textContent.includes("incorretos")', 'senha errada não entra');
  assert.equal(await p.avaliar('document.querySelector("[name=senha]").value'), '');
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'renovar CAPTCHA após erro');
  await p.preencher('[name="senha"]', senhaCriada); await p.enviarFormulario('formulario-login');
  await p.esperar('!!document.querySelector("#checkout-form")', 'entrar com senha criada');
  await p.recarregar(); await p.esperar('!!document.querySelector("#checkout-form")', 'restaurar sessão de senha');
  assert.equal(navegador.requisicoes.filter(r => /\/auth\/v1\/otp$/.test(r.url)).length, otpsAntes);
  ok('Senha errada não entra; CAPTCHA renova; senha correta/recarga entram sem pedir OTP e preservam sacola.');
  for (const largura of [390, 1440]) {
    await p.avaliar('LuaKids.autenticacao.sair()'); await p.navegar('entrar');
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 900, deviceScaleFactor: 1, mobile: largura < 500 });
    await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação antes da captura');
    assert.ok(await p.avaliar('document.documentElement.scrollWidth <= innerWidth'));
    fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
    const captura = await p.enviar('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(raiz, `.cache/senha-${largura}.png`), Buffer.from(captura.data, 'base64'));
  }
  ok('Entrada sem transbordamento em 390 e 1440 pixels.');
  await p.navegar('entrar?voltar=finalizar'); await p.clicar('[data-modo="recuperacao"]');
  await p.preencher('[name="celular"]', telefone);
  while (Date.now() - inicioOtp < 61500) { console.log('Aguardando intervalo local de reenvio, sem alterar limites.'); await pausa(Math.min(5000, 61500 - (Date.now() - inicioOtp))); }
  await p.esperar('document.querySelector("#captcha-situacao")?.textContent === "Verificação concluída."', 'verificação da recuperação');
  await p.enviarFormulario('formulario-celular'); await p.esperar('!!document.querySelector("#formulario-codigo")', 'pedir recuperação por código');
  await p.preencher('[name="codigo"]', '445566'); await p.enviarFormulario('formulario-codigo');
  await p.esperar('!!document.querySelector("#formulario-senha")', 'autorizar nova senha após OTP');
  await p.preencher('[name="senha"]', senhaNova); await p.preencher('[name="confirmacao"]', senhaNova);
  await p.enviarFormulario('formulario-senha'); await p.esperar('!!document.querySelector("#checkout-form")', 'salvar nova senha');
  const velha = await pedir('token?grant_type=password', comCaptcha({ phone: telefone, password: senhaCriada }));
  assert.equal(velha.dados.error_code, 'invalid_credentials');
  const nova = await pedir('token?grant_type=password', comCaptcha({ phone: telefone, password: senhaNova }));
  assert.equal(nova.status, 200); assert.equal(nova.dados.user.id, fixtureId);
  // Sessão direta encerrada sem expor tokens na evidência.
  await pedir('logout?scope=local', {}, nova.dados.access_token);
  const desconhecida = await pedir('otp', comCaptcha({ phone: '+12025550199', create_user: false }));
  assert.ok(desconhecida.status >= 400 && !desconhecida.dados.access_token);
  assert.ok(!(await lista()).some(u => u.phone === '12025550199'));
  ok('Recuperação exige OTP, troca senha no Auth, recusa senha anterior e não cria conta desconhecida.');
  assert.ok(await p.avaliar(`(() => { const valores=[...Object.values(localStorage),...Object.values(sessionStorage)].join(' '); return !${JSON.stringify([senhaInicial, senhaCriada, senhaNova])}.some(s => valores.includes(s)); })()`));
  assert.deepEqual(await p.avaliar('LuaKids.armazenamento.obterEstado().cart'), sacola);
  assert.equal(snapshot(), patrimonio);
  assert.ok(!navegador.requisicoes.some(r => /\.supabase\.co|api\.twilio\.com/.test(r.url)));
  assert.deepEqual(navegador.erros, []);
  assert.deepEqual(await p.avaliar('window.violacoesCsp'), [], 'Login/recuperação não devem depender de recursos bloqueados.');
  ok('Senhas ausentes dos armazenamentos; catálogo/pedidos/entregas preservados; nenhum acesso ao Supabase online/Twilio.');
})().catch(erro => { console.error('Falha na conferência de senha:', erro.message); process.exitCode = 1; })
  .finally(async () => {
    if (navegador) {
      try { await navegador.pagina.avaliar('LuaKids.autenticacao.obterConta().id ? LuaKids.autenticacao.sair() : undefined'); } catch {}
      await navegador.fechar();
    }
    servidor?.kill();
    let fixtureRemovida = !fixtureId;
    if (fixtureId) {
      const r = await operador.auth.admin.getUserById(fixtureId);
      assert.equal('+' + r.data.user.phone, telefone);
      const exclusao = await operador.auth.admin.deleteUser(fixtureId);
      fixtureRemovida = !exclusao.error;
      assert.ok(fixtureRemovida, 'Fixture local precisa ser removida.');
    }
    const evidencia = { data: new Date().toISOString(), ambiente: 'Docker local', aprovado: !process.exitCode,
      verificacoes, chamadas, fixtureRemovida, smsReais: 0, alteracoesOnline: 0,
      limites: ['Chaves fictícias Turnstile aceitam respostas arbitrárias no servidor; CAPTCHA inválido real tem apenas a evidência online parcial anterior.',
        'Expiração/reutilização de tokens reais, excesso de limites, SMS real, Safari/Mac e autenticação online não testados.',
        'Sessões de outros dispositivos após recuperação e perda/reciclagem de número requerem etapa própria.'] };
    fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261204_senha_local.json'), JSON.stringify(evidencia, null, 2) + '\n');
  });
