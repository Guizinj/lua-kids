/** Navegador de teste isolado, controlado pelo protocolo oficial DevTools. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));

async function conectar(endereco, erros, respostas, requisicoes) {
  const socket = new WebSocket(endereco);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequencia = 0;
  const pendentes = new Map();
  const ouvintes = new Map();
  const enviar = (metodo, parametros = {}) => new Promise((resolve, reject) => {
    const id = ++sequencia;
    const limite = metodo === 'Page.captureScreenshot' ? 60000 : 25000;
    const temporizador = setTimeout(() => { pendentes.delete(id); reject(new Error('Tempo esgotado: ' + metodo)); }, limite);
    pendentes.set(id, { resolve, reject, temporizador });
    socket.send(JSON.stringify({ id, method: metodo, params: parametros }));
  });
  socket.onmessage = evento => {
    const mensagem = JSON.parse(evento.data);
    for (const ouvinte of ouvintes.get(mensagem.method) || [])
      Promise.resolve().then(() => ouvinte(mensagem.params)).catch(() => erros.push('Falha no apoio de eventos do navegador.'));
    const pendente = pendentes.get(mensagem.id);
    if (pendente) {
      clearTimeout(pendente.temporizador);
      pendentes.delete(mensagem.id);
      if (mensagem.error) pendente.reject(new Error('Falha DevTools: ' + mensagem.error.message));
      else pendente.resolve(mensagem.result);
    }
    if (mensagem.method === 'Runtime.exceptionThrown') erros.push('Exceção no navegador.');
    if (mensagem.method === 'Network.requestWillBeSent') requisicoes.push({
      url: mensagem.params.request.url, metodo: mensagem.params.request.method,
    });
    if (mensagem.method === 'Network.responseReceived') respostas.push({
      url: mensagem.params.response.url, status: mensagem.params.response.status,
    });
  };
  await enviar('Runtime.enable');
  await enviar('Network.enable');
  await enviar('Page.enable');
  const avaliar = async expressao => {
    const resultado = await enviar('Runtime.evaluate', {
      expression: expressao, awaitPromise: true, returnByValue: true,
    });
    if (resultado.exceptionDetails) throw new Error('Expressão de teste falhou no navegador: ' +
      (resultado.exceptionDetails.exception?.description || resultado.exceptionDetails.text).split('\n')[0]);
    return resultado.result.value;
  };
  const esperar = async (expressao, descricao, limite = 15000) => {
    const fim = Date.now() + limite;
    do {
      if (await avaliar(expressao)) return;
      await pausa(100);
    } while (Date.now() < fim);
    throw new Error('Não ocorreu: ' + descricao);
  };
  const clicar = async seletor => {
    await avaliar(`document.querySelector(${JSON.stringify(seletor)}).click()`);
    await pausa(120);
  };
  const preencher = async (seletor, valor) => {
    await avaliar(`(() => { const campo=document.querySelector(${JSON.stringify(seletor)}); campo.value=${JSON.stringify(valor)}; campo.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  };
  const navegar = async rota => {
    await avaliar(`location.hash=${JSON.stringify('#/' + rota)}`);
    await pausa(180);
  };
  const enviarFormulario = async id => {
    await avaliar(`document.getElementById(${JSON.stringify(id)}).requestSubmit()`);
    await pausa(120);
  };
  const recarregar = async () => {
    const marca = Date.now() + Math.random();
    await avaliar(`window.marcaDeRecarga=${marca}`);
    await enviar('Page.reload');
    await esperar(`window.marcaDeRecarga !== ${marca} && document.readyState === 'complete' &&
      window.LuaKids?.autenticacao && !LuaKids.autenticacao.obterConta().carregando`, 'documento novo recuperar a sessão');
  };
  const aoEvento = (metodo, ouvinte) => {
    if (!ouvintes.has(metodo)) ouvintes.set(metodo, new Set());
    ouvintes.get(metodo).add(ouvinte);
    return () => ouvintes.get(metodo).delete(ouvinte);
  };
  return { enviar, avaliar, esperar, clicar, preencher, navegar, enviarFormulario, recarregar, aoEvento, fechar: () => socket.close() };
}

async function abrirNavegador(porta = 9251) {
  const executavel = [process.env.NAVEGADOR_EXECUTAVEL,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
  ].find(arquivo => arquivo && fs.existsSync(arquivo));
  if (!executavel) throw new Error('Chrome/Edge não encontrado; informe NAVEGADOR_EXECUTAVEL.');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'lua-kids-login-'));
  const processo = spawn(executavel, ['--headless=new', '--disable-gpu', '--no-first-run',
    '--no-default-browser-check', '--remote-debugging-port=' + porta, '--user-data-dir=' + pasta,
    'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const erros = [], respostas = [], requisicoes = [], paginas = [];
  try {
    let alvos;
    for (let tentativa = 0; tentativa < 100; tentativa++) {
      try {
        alvos = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
        if (alvos.some(alvo => alvo.type === 'page')) break;
      } catch { /* Inicialização do navegador. */ }
      await pausa(100);
    }
    const alvo = alvos?.find(alvo => alvo.type === 'page');
    if (!alvo) throw new Error('Navegador não iniciou.');
    const pagina = await conectar(alvo.webSocketDebuggerUrl, erros, respostas, requisicoes);
    paginas.push(pagina);
    return {
      pagina, erros, respostas, requisicoes,
      novaPagina: async url => {
        const { targetId } = await pagina.enviar('Target.createTarget', { url });
        const lista = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
        const nova = await conectar(lista.find(item => item.id === targetId).webSocketDebuggerUrl, erros, respostas, requisicoes);
        paginas.push(nova);
        return nova;
      },
      fechar: async () => {
        try { await pagina.enviar('Browser.close'); } catch { /* Pode já estar encerrado. */ }
        paginas.forEach(item => item.fechar());
        processo.kill();
      },
    };
  } catch (erro) { processo.kill(); throw erro; }
}
module.exports = { abrirNavegador, pausa };
