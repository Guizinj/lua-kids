/** Cadastro explícito de um produto recebido. Nunca aceita destino online ou segredo em arquivo. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('./apoio/supabase-local.cjs');
const hash = dados => createHash('sha256').update(dados).digest('hex');

(async () => {
  const pastaRecebidos = fs.realpathSync(path.join(raiz, 'catalogo/recebidos')) + path.sep;
  const arquivo = fs.realpathSync(path.resolve(raiz, process.argv[2] || ''));
  assert.ok(arquivo.startsWith(pastaRecebidos) && path.extname(arquivo) === '.json', 'Informe um JSON de catalogo/recebidos.');
  const produto = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  // Cadastros anteriores representam uma peça por unidade, sem reescrever o arquivo recebido.
  produto.tipo_unidade ??= 'peca';
  produto.pecas_por_unidade ??= 1;
  produto.premium ??= false;
  produto.cor_unica ??= false;
  assert.equal(typeof produto.premium, 'boolean');
  assert.equal(typeof produto.cor_unica, 'boolean');
  assert.ok(Number.isSafeInteger(produto.pecas_por_unidade) &&
    ((produto.tipo_unidade === 'peca' && produto.pecas_por_unidade === 1) ||
      (produto.tipo_unidade === 'conjunto' && produto.pecas_por_unidade >= 2)),
    'Informe a composição da unidade comercial: peça ou conjunto completo.');
  assert.match(produto.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  for (const campo of ['nome', 'categoria', 'tecido', 'descricao']) assert.ok(typeof produto[campo] === 'string');
  assert.ok(produto.confirmado_pelo_usuario, 'Dados comerciais precisam estar confirmados.');
  assert.ok(Array.isArray(produto.tamanhos) && produto.tamanhos.length > 0 &&
    produto.tamanhos.every(t => typeof t === 'string' && t === t.trim() && t.length > 0));
  assert.equal(new Set(produto.tamanhos).size, produto.tamanhos.length);
  assert.ok(Number.isSafeInteger(produto.preco_peca_centavos) && produto.preco_peca_centavos > 0);
  assert.ok(Number.isSafeInteger(produto.estoque_grades) && produto.estoque_grades >= 0);
  assert.ok(Array.isArray(produto.cores) && produto.cores.length > 0);
  assert.ok(!produto.cor_unica || produto.cores.length === 1, 'Cor única exige uma única referência de cor.');
  assert.ok(Array.isArray(produto.fotos) && produto.fotos.length > 0);
  const pastaProduto = path.dirname(arquivo) + path.sep;
  const fotos = produto.fotos.map(foto => {
    const caminho = fs.realpathSync(path.resolve(path.dirname(arquivo), foto.arquivo));
    assert.ok(caminho.startsWith(pastaProduto), 'Foto fora da pasta do produto.');
    const dados = fs.readFileSync(caminho);
    const nome = path.basename(caminho);
    assert.match(nome, /^[a-z0-9][a-z0-9._-]*\.(?:jpe?g|png)$/);
    // Confere assinatura e extensão; inclui as edições PNG sem converter os originais.
    const jpeg = /\.jpe?g$/.test(nome) && dados[0] === 255 && dados[1] === 216 && dados[2] === 255;
    const png = /\.png$/.test(nome) && dados.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    assert.ok(dados.length <= 5242880 && (jpeg || png), 'JPEG/PNG inválido ou maior que 5 MiB.');
    assert.ok(Number.isInteger(foto.ordem) && foto.ordem >= 0);
    assert.ok(typeof foto.texto_alternativo === 'string' && foto.texto_alternativo.trim());
    return { ...foto, caminho: produto.id + '/' + nome, dados, sha256: hash(dados), tipo: png ? 'image/png' : 'image/jpeg' };
  });
  assert.equal(new Set(fotos.map(f => f.ordem)).size, fotos.length);
  const campos = ['id', 'nome', 'categoria', 'tecido', 'tema', 'descricao', 'cores', 'tamanhos',
    'preco_peca_centavos', 'estoque_grades', 'publicado', 'tipo_unidade', 'pecas_por_unidade', 'premium', 'cor_unica'];
  const dadosProduto = Object.fromEntries(campos.map(campo => [campo, produto[campo] ?? null]));
  const ambiente = obterAmbienteLocal({ privilegiado: true });
  const cliente = createClient(ambiente.url, ambiente.chaveOperador, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const conferir = (salvo, esperado) => {
    for (const [campo, valor] of Object.entries(esperado))
      assert.deepEqual(salvo[campo], valor, 'Registro existente diverge; revisar antes de substituir: ' + campo);
  };
  const existente = await cliente.from('produtos').select('*').eq('id', produto.id).maybeSingle();
  if (existente.error) throw new Error('Não foi possível consultar produtos. Aplique a migração local primeiro.');
  if (existente.data) conferir(existente.data, dadosProduto);
  for (const foto of fotos) {
    const url = ambiente.url + '/storage/v1/object/public/fotos-produtos/' + foto.caminho;
    const anterior = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (anterior.ok) {
      assert.equal(hash(Buffer.from(await anterior.arrayBuffer())), foto.sha256, 'Foto existente diferente; revisar antes de substituir.');
    } else {
      if (![400, 404].includes(anterior.status)) throw new Error('Não foi possível conferir a foto no Storage local.');
      const { error } = await cliente.storage.from('fotos-produtos').upload(foto.caminho, foto.dados,
        { contentType: foto.tipo, cacheControl: '3600', upsert: false });
      if (error) throw new Error('Upload não concluído. Confira o Storage local; nenhuma foto foi sobrescrita.');
    }
  }
  // Uma transação publica metadados completos somente após os uploads. Não altera
  // registros existentes: repetição só aceita o mesmo cadastro, sem redefinir estoque.
  executarSqlLocal(`do $cadastro$ begin
    insert into public.produtos (${campos.join(',')})
      select ${campos.join(',')} from jsonb_populate_record(null::public.produtos, ${sql(JSON.stringify(dadosProduto))}::jsonb)
      on conflict (id) do nothing;
    ${fotos.map(f => `insert into public.fotos_produtos(produto_id,ordem,caminho,texto_alternativo)
      values (${sql(produto.id)},${f.ordem},${sql(f.caminho)},${sql(f.texto_alternativo)})
      on conflict (produto_id,ordem) do nothing;`).join('\n')}
    end $cadastro$;`);
  const resposta = await cliente.from('produtos').select('*,fotos_produtos(*)').eq('id', produto.id).single();
  if (resposta.error) throw new Error('Não foi possível confirmar o cadastro local.');
  conferir(resposta.data, dadosProduto);
  assert.equal(resposta.data.preco_grade_centavos, produto.preco_peca_centavos * produto.tamanhos.length);
  assert.equal(resposta.data.pecas_por_grade, produto.tamanhos.length);
  assert.equal(resposta.data.fotos_produtos.length, fotos.length);
  for (const foto of fotos) {
    conferir(resposta.data.fotos_produtos.find(f => f.ordem === foto.ordem) || {}, {
      caminho: foto.caminho, texto_alternativo: foto.texto_alternativo,
    });
    const r = await fetch(ambiente.url + '/storage/v1/object/public/fotos-produtos/' + foto.caminho);
    assert.equal(r.status, 200);
    assert.equal(hash(Buffer.from(await r.arrayBuffer())), foto.sha256);
  }
  console.log(`Produto confirmado somente no Docker: ${produto.nome}; ${produto.tamanhos.length} ${produto.tipo_unidade === 'conjunto' ? 'conjuntos' : 'peças'}/grade; R$ ${(resposta.data.preco_grade_centavos / 100).toFixed(2)} por grade; ${produto.estoque_grades} grades; ${fotos.length} fotos.`);
})().catch(erro => {
  console.error('Cadastro local não concluído:', erro.message);
  process.exitCode = 1;
});
