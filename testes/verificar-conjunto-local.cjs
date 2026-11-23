/** Conjunto real: contrato comercial, API/banco e interface. Não solicita OTP nem envia SMS. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { raiz, obterAmbienteLocal, executarSqlLocal } = require('../ferramentas/apoio/supabase-local.cjs');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const origem = 'http://127.0.0.1:5196', id = 'conjunto-basico', vestido = 'vestido-3-babados-laco';
const cenarios = [], recusas = [], fotos = [];
const hash = dados => createHash('sha256').update(dados).digest('hex');
const aprovado = descricao => { cenarios.push(descricao); console.log('OK: ' + descricao); };
let servidor, navegador;

(async () => {
  const ambiente = obterAmbienteLocal();
  const consultar = async () => {
    const r = await fetch(ambiente.url + '/rest/v1/produtos?select=*,fotos_produtos(*)&order=id.asc',
      { headers: { apikey: ambiente.chave } });
    assert.equal(r.status, 200); return r.json();
  };
  const antes = await consultar(), conjunto = antes.find(p => p.id === id), primeiro = antes.find(p => p.id === vestido);
  assert.ok(conjunto && primeiro);
  assert.deepEqual(conjunto.tamanhos, ['2','4','6','8','10','12']);
  assert.equal(conjunto.tipo_unidade, 'conjunto'); assert.equal(conjunto.pecas_por_unidade, 2);
  assert.equal(conjunto.preco_peca_centavos, 3000); assert.equal(conjunto.preco_grade_centavos, 18000);
  assert.equal(conjunto.pecas_por_grade, 6); assert.equal(conjunto.estoque_grades, 10);
  assert.equal(primeiro.tipo_unidade, 'peca'); assert.equal(primeiro.pecas_por_unidade, 1);
  assert.equal(primeiro.preco_grade_centavos, 12500); assert.equal(primeiro.estoque_grades, 10);
  aprovado('API pública retorna seis conjuntos de duas peças por grade, R$180 e dez grades; vestido preservado');

  for (const alteracao of [{ tipo_unidade: 'peca' }, { pecas_por_unidade: 20 }, { preco_peca_centavos: 1 }, { estoque_grades: 999 }]) {
    const r = await fetch(ambiente.url + '/rest/v1/produtos?id=eq.' + id, { method: 'PATCH',
      headers: { apikey: ambiente.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(alteracao) });
    const erro = await r.json();
    assert.ok([401,403].includes(r.status)); assert.equal(erro.code, '42501');
    recusas.push({ campo: Object.keys(alteracao)[0], status: r.status, codigo: erro.code });
  }
  aprovado('chamadas diretas de visitante não alteram composição, preço ou estoque');
  executarSqlLocal(fs.readFileSync(path.join(raiz, 'testes/dados/unidades-comerciais.sql'), 'utf8'));
  aprovado('banco recusa sete composições inválidas; padrões preservados e roupas físicas não multiplicam preço/mínimo');
  const bruto = JSON.parse(executarSqlLocal(fs.readFileSync(path.join(raiz, 'supabase/verificacoes/catalogo.sql'), 'utf8'), { somenteLeitura: true }));
  const localizar = valor => {
    if (!valor || typeof valor !== 'object') return null;
    if (!Array.isArray(valor) && Object.values(valor).filter(v => typeof v === 'boolean').length === 14) return valor;
    return Object.values(valor).map(localizar).find(Boolean);
  };
  const auditoria = localizar(bruto);
  assert.ok(auditoria); assert.ok(Object.values(auditoria).every(v => v === true));
  aprovado('auditoria do catálogo mantém 14 indicadores de permissões/estrutura aprovados');
  const recebido = JSON.parse(fs.readFileSync(path.join(raiz, 'catalogo/recebidos/conjunto-basico/produto.json'), 'utf8'));
  assert.equal(conjunto.fotos_produtos.length, 2);
  for (const foto of recebido.fotos) {
    const registro = conjunto.fotos_produtos.find(f => f.ordem === foto.ordem);
    assert.equal(registro.texto_alternativo, foto.texto_alternativo);
    const r = await fetch(ambiente.url + '/storage/v1/object/public/fotos-produtos/' + registro.caminho);
    assert.equal(r.status, 200);
    const sha256 = hash(fs.readFileSync(path.join(raiz, 'catalogo/recebidos/conjunto-basico', foto.arquivo)));
    assert.equal(hash(Buffer.from(await r.arrayBuffer())), sha256);
    fotos.push({ caminho: registro.caminho, sha256 });
  }
  aprovado('duas fotos públicas baixadas da API coincidem por SHA-256 com os arquivos recebidos');

  servidor = spawn(process.execPath, ['servidor.mjs','--login-local'], {
    cwd: raiz, env: { ...process.env, PORT: '5196' }, windowsHide: true, stdio: 'ignore',
  });
  let pronto = false;
  for (let i=0; i<150; i++) {
    try { pronto = (await fetch(origem + '/js/configuracao-autenticacao.js')).ok; if (pronto) break; } catch {}
    await pausa(100);
  }
  assert.ok(pronto);
  navegador = await abrirNavegador(9256);
  const p = navegador.pagina;
  const verificar = async (expressao, descricao) => { assert.ok(await p.avaliar(expressao), descricao); aprovado(descricao); };
  await p.enviar('Page.navigate', { url: origem + '/#/produto/' + id });
  await p.esperar('window.LuaKids?.catalogoDados?.obterSituacao().pronto && !LuaKids.autenticacao.obterConta().carregando', 'catálogo e sessão prontos');
  await verificar(`document.querySelector('.grade-box h3').textContent.includes('6 conjuntos') &&
    document.querySelector('.per-piece').textContent.includes('por conjunto completo') &&
    document.querySelector('.product-detail').textContent.includes('2 peças por conjunto') &&
    [...document.querySelectorAll('.size-box small')].every(e=>e.textContent==='1 conjunto')`, 'detalhe distingue seis conjuntos e duas peças por conjunto');
  await p.esperar('document.querySelector("#foto-principal-produto")?.naturalWidth>0', 'foto vermelha');
  for (const [indice, arquivo] of [[1,'amarelo.jpg'],[0,'vermelho.jpg']]) {
    await p.clicar('[data-action=produto-foto][data-indice="'+indice+'"]');
    await p.esperar(`document.querySelector('#foto-principal-produto').src.endsWith('/${arquivo}') && document.querySelector('#foto-principal-produto').naturalWidth>0`, 'troca de foto');
  }
  aprovado('galeria carrega e alterna os dois originais vermelho e amarelo');
  await p.clicar('[data-action=add-detail]'); await p.clicar('[data-action=cart-open]');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===6 && LuaKids.sacola.calcularTotaisSacola().total===18000 &&
    document.querySelector('[data-action=checkout]').disabled && document.querySelector('.cart-item-meta').textContent.includes('6 conjuntos') &&
    document.querySelector('.cart-bottom').textContent.includes('cada conjunto completo conta como 1 peça')`, 'uma grade soma seis unidades/R$180 e não atinge mínimo, com explicação visível');
  await p.clicar('[data-action=cart-quantity][data-step="1"]');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===12 && LuaKids.sacola.calcularTotaisSacola().total===36000 &&
    !document.querySelector('[data-action=checkout]').disabled`, 'duas grades somam 12 unidades/R$360 e atingem mínimo');
  await p.clicar('[data-action=cart-quantity][data-step="-1"]');
  await p.clicar('[data-action=cart-close]'); await p.navegar('produto/' + vestido);
  await p.clicar('.product-detail [data-action=add-detail]'); await p.clicar('[data-action=cart-open]');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===11 && LuaKids.sacola.calcularTotaisSacola().total===30500 &&
    !document.querySelector('[data-action=checkout]').disabled`, 'uma grade de vestido e uma de conjunto somam 11 unidades/R$305');
  await p.clicar('[data-action=cart-close]'); await p.recarregar();
  await verificar('LuaKids.sacola.calcularTotaisSacola().pieces===11 && LuaKids.sacola.calcularTotaisSacola().total===30500', 'recarga preserva a sacola mista');
  await verificar(`(() => {try {LuaKids.sacola.adicionarGrade('${id}',10);return false;}catch{return true;}})()`, 'estoque de dez grades impede exceder a disponibilidade');
  await p.navegar('catalogo?q=laco&categoria=Conjuntos&pecas=6&preco=150a200');
  await verificar(`document.querySelectorAll('#catalog-grid .product-card').length===1 &&
    document.querySelector('#catalog-grid .product-meta').textContent.includes('6 conjuntos')`, 'categoria, busca, preço e quantidade encontram o conjunto');
  fs.mkdirSync(path.join(raiz,'.cache'), { recursive: true });
  for (const largura of [390,1440]) {
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 1000, deviceScaleFactor: 1, mobile: largura<500 });
    await p.navegar('produto/' + id);
    await verificar('document.documentElement.scrollWidth<=innerWidth', 'produto sem transbordamento em ' + largura + 'px');
    const captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(raiz,`.cache/conjunto-basico-${largura}.png`),Buffer.from(captura.data,'base64'));
  }
  assert.deepEqual(await consultar(), antes);
  assert.equal(navegador.erros.length, 0);
  assert.ok(!navegador.respostas.some(r=>r.url.includes('.supabase.co')));
  assert.ok(!navegador.respostas.some(r=>/\.(js|css|jpg|png|woff2)(\?|$)/.test(r.url)&&r.status>=400));
  aprovado('catálogo/estoque preservados antes/depois; nenhuma exceção JS, recurso ausente ou chamada online');
  const migracao = '20261119000300_identificar_unidades_comerciais.sql';
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261119_conjunto_basico_local.json'),JSON.stringify({
    data: new Date().toISOString(), ambiente: 'Docker local e navegador isolado', resultado: 'aprovado',
    comando: 'node testes/verificar-conjunto-local.cjs', migracao,
    sha256Migracao: hash(fs.readFileSync(path.join(raiz,'supabase/migrations',migracao))),
    cenarios, recusasVisitante: recusas, validacoesInvalidasRecusadas: 7, auditoria, fotos,
    dadosConfirmados: { unidadesPorGrade: 6, pecasFisicasPorUnidade: 2, precoGradeCentavos: 18000, estoqueGrades: 10 },
    estoqueEPrecosPreservados: true, chamadasSupabaseOnline: 0, solicitacoesOTP: 0,
    limites: ['Pedidos permanecem demonstrativos; mínimo e reservas oficiais ainda exigem validação no servidor.',
      'Nenhuma nova sessão autenticada A/B neste teste; auditoria de concessões e recusa anônima conferidas.',
      'Emulação visual não substitui teste em aparelho físico.'],
  },null,2)+'\n');
})().catch(erro => { console.error('Falha no conjunto local:', erro.message); process.exitCode=1; })
  .finally(async () => { if(navegador) await navegador.fechar(); servidor?.kill(); });
