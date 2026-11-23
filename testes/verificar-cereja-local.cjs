/** Conjunto cereja: cor única/premium reais, catálogo local e pedidos ainda demonstrativos. Sem OTP. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { raiz, obterAmbienteLocal, executarSqlLocal } = require('../ferramentas/apoio/supabase-local.cjs');
const { abrirNavegador, pausa } = require('./apoio/navegador.cjs');
const origem = 'http://127.0.0.1:5197', id = 'conjunto-cereja';
const cenarios = [], recusas = [];
const hash = dados => createHash('sha256').update(dados).digest('hex');
const aprovado = descricao => { cenarios.push(descricao); console.log('OK: ' + descricao); };
function localizar(valor, campo) {
  if (!valor || typeof valor !== 'object') return null;
  if (Object.hasOwn(valor, campo)) return valor;
  return Object.values(valor).map(v => localizar(v, campo)).find(Boolean);
}
let servidor, navegador;

(async () => {
  const ambiente = obterAmbienteLocal();
  const consultar = async () => {
    const r = await fetch(ambiente.url + '/rest/v1/produtos?select=*,fotos_produtos(*)&order=id.asc',
      { headers: { apikey: ambiente.chave } });
    assert.equal(r.status, 200); return r.json();
  };
  const antes = await consultar(), cereja = antes.find(p => p.id === id);
  assert.ok(cereja); assert.deepEqual(cereja.tamanhos, ['2','4','6','8','10']);
  assert.equal(cereja.tipo_unidade, 'conjunto'); assert.equal(cereja.pecas_por_unidade, 2);
  assert.equal(cereja.preco_peca_centavos, 5600); assert.equal(cereja.preco_grade_centavos, 28000);
  assert.equal(cereja.pecas_por_grade, 5); assert.equal(cereja.estoque_grades, 10);
  assert.equal(cereja.premium, true); assert.equal(cereja.cor_unica, true);
  assert.equal(cereja.tecido, 'Brim/menegotti'); assert.deepEqual(cereja.cores, ['Única']);
  for (const [anterior, preco] of [['vestido-3-babados-laco',12500],['conjunto-basico',18000]]) {
    const p = antes.find(p => p.id === anterior);
    assert.ok(p); assert.equal(p.preco_grade_centavos, preco); assert.equal(p.estoque_grades, 10);
    assert.equal(p.premium, false); assert.equal(p.cor_unica, false);
  }
  aprovado('API retorna cinco conjuntos, R$280/grade, dez grades, tecido informado, premium e cor única; anteriores preservados');
  for (const alteracao of [{ premium: false }, { cor_unica: false }]) {
    const r = await fetch(ambiente.url + '/rest/v1/produtos?id=eq.' + id, { method: 'PATCH',
      headers: { apikey: ambiente.chave, 'Content-Type': 'application/json' }, body: JSON.stringify(alteracao) });
    const erro = await r.json(); assert.ok([401,403].includes(r.status)); assert.equal(erro.code, '42501');
    recusas.push({ campo: Object.keys(alteracao)[0], status: r.status, codigo: erro.code });
  }
  aprovado('PATCH diretos de visitante recusam alteração de premium/cor única');
  executarSqlLocal(fs.readFileSync(path.join(raiz, 'testes/dados/premium-cor-unica.sql'), 'utf8'));
  aprovado('banco recusa quatro valores/combinações inválidas, preserva padrões e mantém preço/composição');
  const auditoria = localizar(JSON.parse(executarSqlLocal(fs.readFileSync(path.join(raiz,
    'supabase/verificacoes/catalogo.sql'), 'utf8'), { somenteLeitura: true })), 'produtos_rls_forcado');
  assert.equal(Object.keys(auditoria || {}).length, 14); assert.ok(Object.values(auditoria).every(v => v === true));
  const consultaMigracao = "select (select count(*)=1 from supabase_migrations.schema_migrations where version='20261119000400') as migracao_unica, not exists(select 1 from public.produtos where id like 'teste-cor-unica-%') as fixtures_removidas";
  const estrutura = localizar(JSON.parse(executarSqlLocal(consultaMigracao, { somenteLeitura: true })), 'migracao_unica');
  assert.ok(estrutura?.migracao_unica && estrutura.fixtures_removidas);
  aprovado('migração única, fixtures removidas e 14 indicadores de auditoria aprovados');
  assert.equal(cereja.fotos_produtos.length, 1);
  const foto = cereja.fotos_produtos[0];
  const recebido = JSON.parse(fs.readFileSync(path.join(raiz, 'catalogo/recebidos/conjunto-cereja/produto.json'), 'utf8'));
  assert.equal(foto.texto_alternativo, recebido.fotos[0].texto_alternativo);
  const rFoto = await fetch(ambiente.url + '/storage/v1/object/public/fotos-produtos/' + foto.caminho);
  assert.equal(rFoto.status, 200);
  const sha256Foto = hash(fs.readFileSync(path.join(raiz, 'catalogo/recebidos/conjunto-cereja', recebido.fotos[0].arquivo)));
  assert.equal(hash(Buffer.from(await rFoto.arrayBuffer())), sha256Foto);
  aprovado('foto original recebida coincide por SHA-256 com o download público do Storage');

  servidor = spawn(process.execPath, ['servidor.mjs','--login-local'], {
    cwd: raiz, env: { ...process.env, PORT: '5197' }, windowsHide: true, stdio: 'ignore',
  });
  let pronto = false;
  for (let i=0; i<150; i++) {
    try { pronto = (await fetch(origem + '/js/configuracao-autenticacao.js')).ok; if (pronto) break; } catch {}
    await pausa(100);
  }
  assert.ok(pronto); navegador = await abrirNavegador(9257);
  const p = navegador.pagina;
  const verificar = async (expressao, descricao) => { assert.ok(await p.avaliar(expressao), descricao); aprovado(descricao); };
  await p.enviar('Page.navigate', { url: origem + '/#/produto/' + id });
  await p.esperar('window.LuaKids?.catalogoDados?.obterSituacao().pronto && !LuaKids.autenticacao.obterConta().carregando', 'catálogo pronto');
  await p.esperar('document.querySelector("#foto-principal-produto")?.naturalWidth>0', 'foto carregar');
  await verificar(`document.querySelector('.grade-box h3').textContent.includes('5 conjuntos') &&
    document.querySelector('.per-piece').textContent.includes('56,00') &&
    document.querySelector('.product-detail').textContent.includes('Premium') &&
    document.querySelector('.product-detail').textContent.includes('cor única') &&
    !/sortid/i.test(document.querySelector('.product-detail').textContent) &&
    !/sortid/i.test(document.querySelector('.product-detail').innerHTML) &&
    !document.querySelector('[data-action=produto-foto]')`, 'produto mostra foto única, cinco conjuntos, R$56/unidade, premium e cor única sem aviso de sortimento');
  await p.navegar('catalogo?premium=1&categoria=Conjuntos&pecas=5&preco=mais200');
  await verificar(`document.querySelectorAll('#catalog-grid .product-card').length===1 &&
    document.querySelector('#catalog-grid .product-title').textContent.includes('Conjunto cereja') &&
    document.querySelector('#catalog-grid .product-tag').textContent==='Tecido premium' &&
    !/sortid/i.test(document.querySelector('#catalog-grid .product-card').textContent)`, 'filtro premium e filtros combinados encontram Cereja com aviso correto no cartão');
  await p.navegar('produto/' + id); await p.clicar('.product-detail [data-action=favorite]');
  await p.navegar('favoritos');
  await verificar(`document.querySelectorAll('.product-card').length===1 &&
    document.querySelector('.product-card').textContent.includes('cor única')`, 'favorito preserva cor única/premium');
  await p.navegar('produto/' + id);
  await p.clicar('[data-action=add-detail]'); await p.clicar('[data-action=cart-open]');
  await p.clicar('.detalhes-item-sacola summary');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===5 && LuaKids.sacola.calcularTotaisSacola().total===28000 &&
    document.querySelector('[data-action=checkout]').disabled &&
    document.querySelector('.cart-item').textContent.includes('cor única') &&
    document.querySelector('.cart-item').textContent.includes('Premium') &&
    !/sortid/i.test(document.querySelector('.cart-item').textContent)`, 'uma grade soma cinco unidades/R$280 e mantém mínimo bloqueado; detalhes corretos na sacola');
  await p.clicar('[data-action=cart-quantity][data-step="1"]');
  await verificar(`LuaKids.sacola.calcularTotaisSacola().pieces===10 && LuaKids.sacola.calcularTotaisSacola().total===56000 &&
    !document.querySelector('[data-action=checkout]').disabled`, 'duas grades somam dez unidades/R$560 e atingem mínimo');
  await p.clicar('[data-action=cart-quantity][data-step="-1"]'); await p.clicar('[data-action=cart-close]');
  await p.navegar('produto/vestido-3-babados-laco');
  await verificar(`document.querySelector('.product-detail').textContent.includes('cores são sortidas') &&
    !document.querySelector('.product-detail .eyebrow').textContent.includes('Premium')`, 'vestido anterior mantém envio sortido e classificação sem premium');
  await p.clicar('.product-detail [data-action=add-detail]');
  await verificar('LuaKids.sacola.calcularTotaisSacola().pieces===10 && LuaKids.sacola.calcularTotaisSacola().total===40500', 'uma grade de Cereja e uma de vestido somam dez unidades/R$405');
  await p.recarregar();
  await verificar('LuaKids.sacola.calcularTotaisSacola().pieces===10 && LuaKids.sacola.calcularTotaisSacola().total===40500', 'recarga preserva sacola mista');
  await verificar(`(() => {try {LuaKids.sacola.adicionarGrade('${id}',10);return false;}catch{return true;}})()`, 'estoque de dez grades impede ultrapassar disponibilidade');

  // Fixture somente no navegador isolado: verifica resumo e prévia manual, sem pedido no banco.
  await p.avaliar(`(() => {
    const item={...structuredClone(LuaKids.utilitarios.encontrarProduto('${id}')),quantity:2};
    const pedido={id:'LK-CEREJA-TESTE',items:[item],total:56000,pieces:10,status:'aguardando',reserved:false,
      customer:{id:'teste-cereja',name:'Cliente fictício',phone:'81999990000',city:'Caruaru',uf:'PE'},delivery:{fee:0}};
    const resumo=document.createElement('div'); resumo.innerHTML=LuaKids.componentes.montarResumoItens([item],{compacto:true});
    window.resumoCerejaTeste=resumo.textContent;
    LuaKids.armazenamento.alterarEstado(copia=>copia.orders.unshift(pedido));
    LuaKids.whatsapp.mostrarMensagemWhatsApp(pedido.id);
  })()`);
  await verificar(`window.resumoCerejaTeste.includes('10 conjuntos') && window.resumoCerejaTeste.includes('cor única') &&
    window.resumoCerejaTeste.includes('Premium') && !/sortid/i.test(window.resumoCerejaTeste) &&
    document.querySelector('#message-text').value.includes('cor única') &&
    document.querySelector('#message-text').value.includes('Premium') &&
    !/sortid/i.test(document.querySelector('#message-text').value)`, 'resumo e mensagem manual usam cor única/premium do snapshot demonstrativo');
  await p.avaliar(`LuaKids.dialogos.fecharTodos(); LuaKids.armazenamento.alterarEstado(copia=>copia.orders=copia.orders.filter(p=>p.id!=='LK-CEREJA-TESTE'))`);
  fs.mkdirSync(path.join(raiz,'.cache'), { recursive: true });
  for (const largura of [390,1440]) {
    await p.enviar('Emulation.setDeviceMetricsOverride', { width: largura, height: 1000, deviceScaleFactor: 1, mobile: largura<500 });
    await p.navegar('produto/' + id);
    await verificar('document.documentElement.scrollWidth<=innerWidth', 'produto sem transbordamento em ' + largura + 'px');
    const captura = await p.enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(path.join(raiz,`.cache/conjunto-cereja-${largura}.png`),Buffer.from(captura.data,'base64'));
  }
  assert.deepEqual(await consultar(), antes); assert.equal(navegador.erros.length, 0);
  assert.ok(!navegador.respostas.some(r=>r.url.includes('.supabase.co')));
  assert.ok(!navegador.respostas.some(r=>/\.(js|css|jpg|png|woff2)(\?|$)/.test(r.url)&&r.status>=400));
  aprovado('catálogo/estoque preservados; nenhuma exceção JS, recurso ausente ou chamada online');
  const migracao = '20261119000400_identificar_premium_e_cor_unica.sql';
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261119_conjunto_cereja_local.json'),JSON.stringify({
    data: new Date().toISOString(), ambiente: 'Docker local e navegador isolado', resultado: 'aprovado',
    comando: 'node testes/verificar-cereja-local.cjs', migracao,
    sha256Migracao: hash(fs.readFileSync(path.join(raiz,'supabase/migrations',migracao))),
    cenarios, recusasVisitante: recusas, validacoesInvalidasRecusadas: 4, auditoria, estrutura,
    foto: { caminho: foto.caminho, sha256: sha256Foto },
    dadosConfirmados: { unidadesPorGrade:5, pecasFisicasPorUnidade:2, precoGradeCentavos:28000, estoqueGrades:10, premium:true, corUnica:true },
    estoqueEPrecosPreservados:true, chamadasSupabaseOnline:0, solicitacoesOTP:0,
    limites:['Cor única e tecido premium são informações fornecidas pela loja.',
      'Resumo/mensagem usaram fixture demonstrativa no navegador isolado; pedidos oficiais e validações no servidor continuam pendentes.',
      'A/B não repetidos; auditoria de concessões e recusa anônima conferidas.',
      'Emulação visual não substitui teste em aparelho físico.'],
  },null,2)+'\n');
})().catch(erro => { console.error('Falha no Cereja local:', erro.message); process.exitCode=1; })
  .finally(async () => { try { if(navegador) await navegador.fechar(); } finally { servidor?.kill(); } });
