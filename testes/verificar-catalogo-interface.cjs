/** Vitrine real local: fotos, leitura da API, sacola e registro de pedido de teste no banco. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const { executarSqlLocal, literalSql } = require('../ferramentas/apoio/supabase-local.cjs');
const raiz = path.resolve(__dirname, '..');
const origem = 'http://127.0.0.1:5195';
const id = 'vestido-3-babados-laco';
const cenarios = [];
let servidor, navegador, pedidoBancoCriado;

(async () => {
  servidor = spawn(process.execPath, ['servidor.mjs', '--login-local'], {
    cwd: raiz, env: { ...process.env, PORT: '5195' }, windowsHide: true, stdio: 'ignore',
  });
  let codigo;
  for (let i = 0; i < 150; i++) {
    try { codigo = await (await fetch(origem + '/js/configuracao-autenticacao.js')).text();
      if (codigo.includes('"catalogoLocal":true')) break;
    } catch { /* Inicialização do servidor. */ }
    await pausa(100);
  }
  assert.ok(codigo?.includes('"catalogoLocal":true') && codigo.includes('http://127.0.0.1:54321'));
  assert.ok(!/sb_secret_|eyJhbGci/.test(codigo), 'Frontend não recebe chave privilegiada/JWT.');
  const configuracao = JSON.parse(codigo.match(/Object\.freeze\((.*)\);/s)[1]);
  const consultarProduto = async () => {
    const r = await fetch(configuracao.url + '/rest/v1/produtos?select=id,preco_grade_centavos,estoque_grades&id=eq.' + id,
      { headers: { apikey: configuracao.chavePublicavel } });
    assert.equal(r.status, 200); return (await r.json())[0];
  };
  const bancoAntes = await consultarProduto();
  assert.equal(bancoAntes.preco_grade_centavos, 12500); assert.equal(bancoAntes.estoque_grades, 10);
  navegador = await abrirNavegador(9255);
  const p = navegador.pagina;
  // Interceptações são testes de rede/interface; RLS tem evidência separada da API.
  await p.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const original=window.fetch.bind(window);
    window.fetch=async(url,opcoes)=>{
      if(String(url?.url||url).includes('/rest/v1/produtos?')){
        const modo=sessionStorage.getItem('teste:catalogo');
        if(modo==='falha')return new Response('{}',{status:503,headers:{'Content-Type':'application/json'}});
        const resposta=await original(url,opcoes);
        if(!resposta.ok||!modo)return resposta;
        let linhas=await resposta.json();
        if(modo==='vazio')linhas=[];
        if(modo==='preco')linhas=linhas.map(p=>({...p,preco_grade_centavos:p.preco_grade_centavos+500}));
        if(modo==='html')linhas=linhas.map(p=>({...p,nome:'<img src=x onerror="window.codigoIndevidoCatalogo=1">',descricao:'<script>window.codigoIndevidoCatalogo=1<\/script>'}));
        if(modo==='url')linhas=linhas.map(p=>({...p,fotos_produtos:[{ordem:0,caminho:'https://example.invalid/foto.jpg'}]}));
        return new Response(JSON.stringify(linhas),{status:200,headers:{'Content-Type':'application/json'}});
      }
      return original(url,opcoes);
    };
  })()` });
  const verificar = async (expressao, descricao) => {
    assert.ok(await p.avaliar(expressao), descricao); cenarios.push(descricao); console.log('OK: ' + descricao);
  };
  const bag = () => p.avaliar('JSON.stringify(LuaKids.armazenamento.obterEstado().cart)');
  const modo = valor => p.avaliar(`sessionStorage.setItem('teste:catalogo',${JSON.stringify(valor)})`);
  const recarregarDados = async () => {
    await p.avaliar('LuaKids.catalogoDados.carregar()');
    await p.avaliar('LuaKids.armazenamento.atualizarCatalogo(); LuaKids.navegacao.renderizarPagina(false); LuaKids.estrutura.renderizarCabecalho()');
  };
  await p.enviar('Page.navigate', { url: origem });
  await p.esperar('window.LuaKids?.catalogoDados?.obterSituacao().pronto && !LuaKids.autenticacao.obterConta().carregando', 'vitrine e sessão prontas');
  await verificar(`LuaKids.utilitarios.listarProdutos().length>=1 && LuaKids.utilitarios.encontrarProduto('${id}').price===12500 &&
    !document.body.textContent.includes('Vestido Flor de Lua') && !document.body.textContent.includes('grades vendidas')`,
    'vitrine consulta produtos reais e não inventa vendas');
  const antigo = JSON.stringify({ cart: { 'vestido-flor-de-lua': 2 }, marcador: 'Sacola antiga preservada' });
  await p.avaliar(`localStorage.setItem('lua-kids:prototype:v1',${JSON.stringify(antigo)})`);
  await p.recarregar();
  await verificar(`localStorage.getItem('lua-kids:prototype:v1')===${JSON.stringify(antigo)} &&
    LuaKids.armazenamento.chaveArmazenamento==='lua-kids:prototype:v1:catalogo-local' &&
    LuaKids.armazenamento.obterEstado().orders.length===0`, 'sacola e pedidos de exemplo ficam separados e preservados');
  await p.navegar('catalogo');
  await verificar(`document.querySelectorAll('#catalog-grid .product-card').length===LuaKids.utilitarios.listarProdutos().length &&
    [...document.querySelector('[data-filter=tecido]').options].some(o=>o.value==='Alfaiataria')`,
    'catálogo e filtros usam os dados do banco');
  await p.navegar('catalogo?q=natal&tecido=Alfaiataria&pecas=5&preco=ate150');
  await verificar('document.querySelectorAll("#catalog-grid .product-card").length===1', 'busca pelo tema e filtros combinados encontram o vestido');
  await p.navegar('produto/' + id);
  await p.esperar('document.querySelector("#foto-principal-produto")?.naturalWidth>0', 'foto real carregar');
  await verificar(`document.querySelector("#foto-principal-produto").src.includes("/storage/v1/object/public/fotos-produtos/") &&
    document.querySelectorAll("[data-action=produto-foto]").length===3 &&
    !document.querySelector(".product-detail").textContent.includes("Imagem gerada") &&
    getComputedStyle(document.querySelector("#foto-principal-produto")).objectFit==="contain"`, 'três fotos individuais disponíveis, sem recorte no detalhe');
  await p.clicar('[data-action=produto-foto][data-indice="1"]');
  await p.esperar('document.querySelector("#foto-principal-produto").src.endsWith("/vermelho-editado-ia.png") && document.querySelector("#foto-principal-produto").naturalWidth>0', 'trocar da capa off para a foto vermelha individual');
  await verificar(`document.querySelector('[data-action=produto-foto][data-indice="1"]').getAttribute('aria-pressed')==='true'`, 'galeria troca imagem e informa seleção acessível');
  await p.clicar('.product-detail [data-action=favorite]');
  await p.navegar('favoritos');
  await verificar('document.querySelectorAll(".product-card").length===1', 'favorito usa o produto real');
  await p.navegar('produto/' + id);
  await p.clicar('[data-action=add-detail]');
  await p.clicar('[data-action=cart-open]');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===5 && LuaKids.sacola.calcularTotaisSacola().total===12500 &&
    document.querySelector("[data-action=checkout]").disabled`, 'uma grade soma cinco peças e R$125 sem liberar mínimo');
  await p.clicar('[data-action=cart-quantity][data-step="1"]');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===10 && LuaKids.sacola.calcularTotaisSacola().total===25000 &&
    !document.querySelector("[data-action=checkout]").disabled`, 'duas grades somam dez peças e R$250 e liberam o fechamento');
  const sacola = await bag();
  await verificar(`(() => {try {LuaKids.sacola.adicionarGrade('${id}',9);return false;}catch{return true;}})()`, 'disponibilidade de dez grades impede ultrapassar estoque');
  await p.recarregar();
  assert.equal(await bag(), sacola);
  cenarios.push('recarregar relê catálogo e preserva sacola real'); console.log('OK: recarregar relê catálogo e preserva sacola real.');
  await modo('falha');
  await p.recarregar();
  await verificar(`!LuaKids.catalogoDados.obterSituacao().pronto && !!document.querySelector("[data-action=catalogo-recarregar]") &&
    !document.querySelector(".product-card") && !document.body.textContent.includes("Vestido Flor de Lua")`,
    'falha de rede mostra nova tentativa e não usa catálogo fictício');
  assert.equal(await bag(), sacola);
  await modo(''); await p.clicar('[data-action=catalogo-recarregar]');
  await p.esperar('LuaKids.catalogoDados.obterSituacao().pronto && !!document.querySelector("#foto-principal-produto")', 'recuperar catálogo');
  assert.equal(await bag(), sacola);
  await modo('vazio'); await recarregarDados();
  await p.navegar('');
  await verificar('document.body.textContent.includes("Catálogo em preparação") && !document.querySelector(".product-card")', 'catálogo vazio não recebe produtos de exemplo');
  await p.clicar('[data-action=cart-open]');
  await verificar('document.querySelector("#cart-dialog").textContent.includes("Modelo indisponível") && document.querySelector("[data-action=checkout]").disabled',
    'produto retirado permanece na sacola para revisão e bloqueia fechamento');
  assert.equal(await bag(), sacola);
  await p.clicar('[data-action=cart-close]');
  await modo(''); await recarregarDados();
  await p.navegar('finalizar');
  await verificar('!!document.querySelector("a[href*=entrar]") && !document.querySelector("#checkout-form")', 'fechamento real local pede a sessão e mantém sacola');
  await p.clicar('a[href="#/entrar?voltar=finalizar"]');
  // Sessão de fixture para testar catálogo/fechamento, preservando a senha de A.
  await p.avaliar('LuaKids.autenticacao.solicitarCodigo("+12025550101", {captchaToken:"XXXX.DUMMY.TOKEN.XXXX"})');
  await p.avaliar('LuaKids.autenticacao.confirmarCodigo("246810")');
  await p.navegar('finalizar');
  await p.esperar('!!document.querySelector("#checkout-form")', 'voltar ao fechamento');
  await p.avaliar('LuaKids.dialogos.fecharTodos()');
  assert.equal(await bag(), sacola);
  for (const [campo,valor] of Object.entries({cep:'55000001',city:'Caruaru',uf:'PE',street:'Rua fictícia catálogo',
    neighborhood:'Centro',number:'S/N'})) await p.preencher('#checkout-form [name='+campo+']',valor);
  if (await p.avaliar('!LuaKids.autenticacao.obterConta().nome')) await p.preencher('[name=name]','Cliente catálogo local');
  await p.avaliar('document.querySelector("[name=saveAddress]").checked=false');
  await modo('falha'); await p.enviarFormulario('checkout-form');
  await p.esperar('!document.querySelector("#checkout-form").inert && document.querySelector("#toast").textContent.includes("catálogo")', 'recusar fechamento sem consulta');
  await verificar('LuaKids.armazenamento.obterEstado().orders.length===0 && document.querySelector("[name=street]").value==="Rua fictícia catálogo"',
    'falha na consulta do fechamento preserva campos e não cria pedido');
  assert.equal(await bag(), sacola);
  await modo('preco'); await p.enviarFormulario('checkout-form');
  await p.esperar('document.querySelector("#toast").textContent.includes("catálogo mudou")', 'pedir revisão de preço');
  await verificar('LuaKids.sacola.calcularTotaisSacola().total===26000 && LuaKids.armazenamento.obterEstado().orders.length===0',
    'mudança de preço exige revisão antes de criar pedido');
  await modo(''); await recarregarDados();
  await p.avaliar('LuaKids.dialogos.fecharTodos()');
  await p.enviarFormulario('checkout-form');
  await p.esperar('location.hash.startsWith("#/pedido/")', 'criar pedido de teste com produto real');
  pedidoBancoCriado = await p.avaliar('LuaKids.pedidosConta.obterPedido(location.hash.split("/")[2].split("?")[0])?.bancoId');
  assert.match(pedidoBancoCriado||'',/^[0-9a-f-]{36}$/);
  await verificar(`(() => {const p=LuaKids.pedidosConta.obterPedido(location.hash.split("/")[2].split("?")[0]);return p.total===25000 && p.pieces===10 &&
    p.items[0].image.includes("/storage/v1/object/public/fotos-produtos/") && p.customer.phone==="+12025550101";})()`,
    'pedido de teste guarda preço, grade, foto e contato corretos');
  assert.deepEqual(await consultarProduto(), bancoAntes);
  await p.avaliar(`LuaKids.sacola.adicionarGrade('${id}',2); LuaKids.estrutura.renderizarCabecalho()`);
  const sacolaFinal = await bag();
  await p.avaliar('LuaKids.autenticacao.sair()');
  assert.equal(await bag(), sacolaFinal);
  await verificar('!LuaKids.autenticacao.obterConta().id && LuaKids.sacola.calcularTotaisSacola().pieces===10', 'saída mantém sacola do catálogo real');
  await modo('html'); await recarregarDados(); await p.navegar('catalogo');
  await verificar(`!window.codigoIndevidoCatalogo && document.querySelector(".product-title").textContent.startsWith("<img") &&
    !document.querySelector(".product-title img")`, 'texto do catálogo é escapado sem executar HTML');
  await modo('url'); await recarregarDados();
  await verificar('!LuaKids.catalogoDados.obterSituacao().pronto && !document.querySelector(".product-card")', 'caminho de foto externo inválido é recusado');
  await modo(''); await recarregarDados();
  fs.mkdirSync(path.join(raiz,'.cache'),{recursive:true});
  for (const rota of ['', 'catalogo','produto/'+id]) {
    await p.navegar(rota);
    for (const largura of [390,1440]) {
      await p.enviar('Emulation.setDeviceMetricsOverride',{width:largura,height:1000,deviceScaleFactor:1,mobile:largura<500});
      await pausa(150);
      await verificar('document.documentElement.scrollWidth<=innerWidth', `${rota||'inicio'} sem transbordamento em ${largura}px`);
      const captura=await p.enviar('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});
      fs.writeFileSync(path.join(raiz,`.cache/catalogo-real-${(rota||'inicio').split('/')[0]}-${largura}.png`),Buffer.from(captura.data,'base64'));
    }
  }
  assert.equal(navegador.erros.length,0,'Sem exceções JavaScript.');
  assert.ok(!navegador.respostas.some(r=>r.url.includes('.supabase.co')),'Sem acesso online.');
  assert.ok(!navegador.respostas.some(r=>/\.(js|css|png|jpg|woff2)(\?|$)/.test(r.url)&&r.status>=400),'Sem recursos ausentes.');
  assert.ok(navegador.respostas.some(r=>r.url.includes('/rest/v1/produtos?')&&r.status===200),'Leitura real da API observada.');
  assert.deepEqual(await consultarProduto(),bancoAntes);
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261119_catalogo_interface_local.json'),JSON.stringify({
    data:new Date().toISOString(),ambiente:'Docker local e navegador isolado',resultado:'aprovado',cenarios,
    excecoesJavascript:0,chamadasSupabaseOnline:0,estoqueEPrecoNoBancoPreservados:true,
    limites:['Falhas, vazio, preço alterado, HTML e caminho inválido foram simulados no fetch para verificar a interface.',
      'RLS tem evidência direta separada; o pedido de teste local é removido ao encerrar, sem reserva de estoque.',
      'Emulação visual não substitui revisão no aparelho físico.'],
  },null,2)+'\n');
  console.log('OK: catálogo real na interface, sem escrita no estoque/preço do banco, nuvem ou exceções JS.');
})().catch(async erro=>{
  console.error('Falha no catálogo de interface:',erro.message);
  try {console.log('Mensagem da tela:',await navegador?.pagina.avaliar('document.querySelector("#acesso-mensagem")?.textContent||document.querySelector("#toast")?.textContent||""'));}catch{}
  process.exitCode=1;
}).finally(async()=>{
  if(navegador){try{await navegador.pagina.avaliar('LuaKids.autenticacao.obterConta().id?LuaKids.autenticacao.sair():undefined');}catch{}await navegador.fechar();}
  servidor?.kill();
  if(pedidoBancoCriado)try{
    executarSqlLocal(`delete from public.pedidos_clientes where id=${literalSql(pedidoBancoCriado)}::uuid`);
  }catch(erro){console.error('Falha ao remover o pedido desta regressão:',erro.message);process.exitCode=1;}
});
