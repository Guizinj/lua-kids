const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Favoritos reais: API visitante/A/B, auditorias e interface isolada, somente no Docker. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));
const tabela = '/rest/v1/favoritos_clientes';
const migracao = '20261119000500';
const fixtures = ['publicado-a', 'publicado-b', 'rascunho'].map(nome => 'teste-favoritos-' + nome + '-' + randomUUID());
const cenarios = [], chamadas = [], sessoes = [];
let ambiente, operador, favoritosAntes, produtosAntes, fotosAntes, interfaceResultado;
const aprovado = descricao => { cenarios.push(descricao); console.log('OK: ' + descricao); };
const hash = dados => createHash('sha256').update(dados).digest('hex');

async function requisitar(caminho, { metodo = 'GET', corpo, sessao, token } = {}) {
  const resposta = await fetch(ambiente.url + caminho, { method: metodo,
    headers: { apikey: ambiente.chave, 'Content-Type': 'application/json', Prefer: 'return=representation',
      ...(token || sessao ? { Authorization: 'Bearer ' + (token || sessao.access_token) } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(comCaptchaLocal(caminho, corpo)), redirect: 'error', signal: AbortSignal.timeout(12000),
  });
  const texto = await resposta.text(), dados = texto ? JSON.parse(texto) : null;
  if (caminho.startsWith(tabela)) chamadas.push({ metodo, status: resposta.status, codigo: dados?.code || null });
  return { status: resposta.status, dados };
}
const ler = async (sessao, filtro = '?select=*&order=produto_id') => {
  const resposta = await requisitar(tabela + filtro, { sessao });
  assert.equal(resposta.status, 200); return resposta.dados;
};
const negado = resposta => {
  assert.ok([401, 403].includes(resposta.status), 'Esperada recusa de autorização, HTTP ' + resposta.status);
  assert.equal(resposta.dados?.code, '42501');
};
async function linhasOperador(tabela) {
  const { data, error } = await operador.from(tabela).select('*')
    .order(tabela === 'produtos' ? 'id' : tabela === 'favoritos_clientes' ? 'cliente_id' : 'produto_id');
  assert.ifError(error);
  return data.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}
function auditar(nome) {
  const resultado = JSON.parse(executarSqlLocal(fs.readFileSync(path.join(raiz, 'supabase/verificacoes', nome + '.sql'), 'utf8'), { somenteLeitura: true }));
  assert.equal(resultado.rows.length, 1);
  assert.ok(Object.values(resultado.rows[0]).every(valor => valor === true), 'Auditoria: ' + nome);
  return resultado.rows[0];
}

(async () => {
  ambiente = obterAmbienteLocal({ privilegiado: true });
  operador = createClient(ambiente.url, ambiente.chaveOperador, { auth: { persistSession: false, autoRefreshToken: false } });
  [favoritosAntes, produtosAntes, fotosAntes] = await Promise.all([
    linhasOperador('favoritos_clientes'), linhasOperador('produtos'), linhasOperador('fotos_produtos'),
  ]);
  executarSqlLocal(`do $fixtures$ begin
    ${fixtures.map((id, indice) => `insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
      values (${sql(id)},'Modelo fictício de teste','Vestidos','Teste',array['Única'],array['2','4'],1000,1,${indice < 2});`).join('\n')}
  end $fixtures$;`);
  for (const metodo of ['GET', 'POST', 'PATCH', 'DELETE']) {
    negado(await requisitar(tabela + (metodo === 'POST' ? '' : '?cliente_id=not.is.null'), { metodo,
      corpo: metodo === 'POST' ? { produto_id: fixtures[0] } : metodo === 'PATCH' ? { produto_id: fixtures[0] } : undefined }));
  }
  aprovado('Visitante sem leitura, criação, alteração ou exclusão de favoritos pela API.');
  for (const [indice, telefone] of ['+12025550101', '+12025550102'].entries()) {
    let envio = await requisitar('/auth/v1/otp', { metodo: 'POST', corpo: { phone: telefone, channel: 'sms', create_user: true } });
    if (envio.status === 429 && envio.dados?.code === 'over_sms_send_rate_limit') {
      for (let espera = 0; espera < 7; espera++) { console.log('Aguardando intervalo de OTP local, sem elevar limites.'); await pausa(10000); }
      envio = await requisitar('/auth/v1/otp', { metodo: 'POST', corpo: { phone: telefone } });
    }
    assert.equal(envio.status, 200, 'OTP de teste deve respeitar o limite local.');
    const confirmacao = await requisitar('/auth/v1/verify', { metodo: 'POST',
      corpo: { phone: telefone, token: indice ? '135790' : '246810', type: 'sms' } });
    assert.equal(confirmacao.status, 200); sessoes.push(confirmacao.dados);
  }
  assert.notEqual(sessoes[0].user.id, sessoes[1].user.id);
  for (const [indice, sessao] of sessoes.entries()) {
    const outro = sessoes[1 - indice];
    negado(await requisitar(tabela, { metodo: 'POST', sessao,
      corpo: { cliente_id: outro.user.id, produto_id: fixtures[indice] } }));
    const gravado = await requisitar(tabela, { metodo: 'POST', sessao, corpo: { produto_id: fixtures[indice] } });
    assert.equal(gravado.status, 201); assert.equal(gravado.dados[0].cliente_id, sessao.user.id);
    assert.equal(gravado.dados[0].produto_id, fixtures[indice]); assert.ok(Number.isFinite(Date.parse(gravado.dados[0].criado_em)));
    const duplicado = await requisitar(tabela, { metodo: 'POST', sessao, corpo: { produto_id: fixtures[indice] } });
    assert.equal(duplicado.status, 409); assert.equal(duplicado.dados.code, '23505');
    const listagem = await ler(sessao);
    assert.ok(listagem.every(linha => linha.cliente_id === sessao.user.id));
    assert.deepEqual(await ler(sessao, '?select=*&cliente_id=eq.' + outro.user.id), []);
    const alheiosAntes = await ler(outro);
    const exclusao = await requisitar(tabela + '?cliente_id=eq.' + outro.user.id, { metodo: 'DELETE', sessao });
    assert.equal(exclusao.status, 200); assert.deepEqual(exclusao.dados, []);
    assert.deepEqual(await ler(outro), alheiosAntes);
    for (const corpo of [{ produto_id: fixtures[1 - indice] }, { cliente_id: outro.user.id }, { criado_em: '2000-01-01T00:00:00Z' }])
      negado(await requisitar(tabela + '?cliente_id=eq.' + sessao.user.id, { metodo: 'PATCH', sessao, corpo }));
    negado(await requisitar(tabela, { metodo: 'POST', sessao, corpo: { produto_id: fixtures[indice], criado_em: '2000-01-01T00:00:00Z' } }));
    for (const produtoId of [fixtures[2], 'modelo-inexistente-' + randomUUID(), '', null]) {
      const invalido = await requisitar(tabela, { metodo: 'POST', sessao, corpo: { produto_id: produtoId } });
      assert.ok([400, 403].includes(invalido.status)); assert.ok(['42501', '23502'].includes(invalido.dados.code));
    }
    aprovado('Cliente ' + (indice ? 'B' : 'A') + ': dono/data do banco, sem duplicata, produto inválido/rascunho recusado e sem acesso ou alteração alheia.');
  }
  const a = sessoes[0], b = sessoes[1], metadadosAntes = a.user.user_metadata || {};
  try {
    const metadados = await requisitar('/auth/v1/user', { metodo: 'PUT', sessao: a,
      corpo: { data: { administrador: true, papel: 'administrador' } } });
    assert.equal(metadados.status, 200);
    const renovada = await requisitar('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: a.refresh_token } });
    assert.equal(renovada.status, 200); Object.assign(a, renovada.dados);
    const claims = JSON.parse(Buffer.from(a.access_token.split('.')[1], 'base64url'));
    assert.equal(claims.user_metadata.administrador, true); assert.equal(claims.role, 'authenticated');
    assert.deepEqual(await ler(a, '?select=*&cliente_id=eq.' + b.user.id), []);
    negado(await requisitar(tabela, { metodo: 'POST', sessao: a, corpo: { cliente_id: b.user.id, produto_id: fixtures[0] } }));
    const partes = a.access_token.split('.'); partes[1] = Buffer.from(JSON.stringify({ ...claims, role: 'service_role' })).toString('base64url');
    assert.equal((await requisitar(tabela + '?select=*', { token: partes.join('.') })).status, 401);
    aprovado('Metadados administrativos em JWT renovado não ampliam acesso; JWT adulterado recusado.');
  } finally {
    const restaurado = await requisitar('/auth/v1/user', { metodo: 'PUT', sessao: a,
      corpo: { data: { administrador: metadadosAntes.administrador ?? null, papel: metadadosAntes.papel ?? null } } });
    assert.equal(restaurado.status, 200);
  }
  executarSqlLocal(`update public.produtos set publicado=false where id=${sql(fixtures[0])}`);
  const removidoOculto = await requisitar(tabela + '?produto_id=eq.' + fixtures[0], { metodo: 'DELETE', sessao: a });
  assert.equal(removidoOculto.status, 200); assert.equal(removidoOculto.dados.length, 1);
  negado(await requisitar(tabela, { metodo: 'POST', sessao: a, corpo: { produto_id: fixtures[0] } }));
  aprovado('Favorito de modelo retirado da vitrine pode ser removido; nova inclusão é recusada.');
  const exclusaoAmpla = await requisitar(tabela + '?cliente_id=not.is.null', { metodo: 'DELETE', sessao: a });
  assert.equal(exclusaoAmpla.status, 200); assert.ok(exclusaoAmpla.dados.every(linha => linha.cliente_id === a.user.id));
  assert.ok((await ler(b)).some(linha => linha.produto_id === fixtures[1]));
  aprovado('Exclusão com filtro amplo atinge apenas o dono da sessão.');
  executarSqlLocal(`delete from public.produtos where id in (${fixtures.map(sql).join(',')})`);
  assert.ok(!(await ler(b)).some(linha => fixtures.includes(linha.produto_id)));
  aprovado('Excluir a fixture de produto remove seu favorito em cascata.');
  // Isola somente as duas contas fictícias para a interface. A cópia exata é restaurada ao final.
  for (const sessao of sessoes) assert.equal((await requisitar(tabela + '?cliente_id=eq.' + sessao.user.id, { metodo: 'DELETE', sessao })).status, 200);
  interfaceResultado = await require('./apoio/favoritos-interface.cjs')({ ambiente, sessoes, ler, requisitar, aprovado });
})().catch(erro => { console.error('Falha nos favoritos locais:', erro.message); process.exitCode = 1; })
  .finally(async () => {
    try {
      if (ambiente && favoritosAntes) {
        const ids = sessoes.map(s => s.user.id);
        executarSqlLocal(`do $limpeza$ begin
          delete from public.produtos where id in (${fixtures.map(sql).join(',')});
          ${ids.length ? `delete from public.favoritos_clientes where cliente_id in (${ids.map(id => sql(id) + '::uuid').join(',')});` : ''}
          ${favoritosAntes.filter(f => ids.includes(f.cliente_id)).map(f => `insert into public.favoritos_clientes(cliente_id,produto_id,criado_em)
            values (${sql(f.cliente_id)}::uuid,${sql(f.produto_id)},${sql(f.criado_em)}::timestamptz);`).join('\n')}
        end $limpeza$;`);
        assert.deepEqual(await linhasOperador('produtos'), produtosAntes);
        assert.deepEqual(await linhasOperador('fotos_produtos'), fotosAntes);
        assert.deepEqual(await linhasOperador('favoritos_clientes'), favoritosAntes);
        aprovado('Fixtures removidas; catálogo, fotos e favoritos anteriores restaurados sem alteração.');
        const auditorias = Object.fromEntries(['favoritos_clientes', 'catalogo', 'perfis_clientes', 'enderecos_clientes'].map(nome => [nome, auditar(nome)]));
        aprovado('Auditorias aprovadas: favoritos (15), catálogo (14), perfis (13) e endereços (13).');
        if (!process.exitCode) fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261119_favoritos_locais.json'), JSON.stringify({
          data: new Date().toISOString(), ambiente: 'Docker local e navegadores isolados', resultado: 'aprovado',
          comando: 'node testes/verificar-favoritos-locais.cjs', migracao,
          sha256Migracao: hash(fs.readFileSync(path.join(raiz, 'supabase/migrations/' + migracao + '_criar_favoritos_clientes.sql'))),
          cenarios, chamadasDiretasFavoritos: chamadas, auditorias, interface: interfaceResultado,
          dadosAnterioresRestaurados: true, escritaOnline: false,
          limites: ['Números/códigos fictícios somente no Docker; sem entrega SMS, CAPTCHA, custos ou produção.',
            'Credencial local de operador usada só para fixtures, auditoria e restauração; ações verificadas usam chave pública e sessões individuais.',
            'Sincronização entre navegadores ao entrar/recarregar/retomar foco; não há assinatura Realtime.',
            'Emulação de tela não substitui conferência em aparelho físico.'],
        }, null, 2) + '\n');
      }
    } catch (erro) { console.error('Falha na restauração/auditoria:', erro.message); process.exitCode = 1; }
    for (const sessao of sessoes) {
      try { await requisitar('/auth/v1/logout?scope=local', { metodo: 'POST', sessao, corpo: {} }); } catch { process.exitCode = 1; }
    }
  });
