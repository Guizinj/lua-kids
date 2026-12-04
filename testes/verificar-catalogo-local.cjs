const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/** Catálogo público, escrita bloqueada e fotos reais somente no Supabase local. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { raiz, obterAmbienteLocal, executarSqlLocal, literalSql: sql } = require('../ferramentas/apoio/supabase-local.cjs');
const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));
const idPublicado = 'teste-catalogo-publicado-' + randomUUID();
const idRascunho = 'teste-catalogo-rascunho-' + randomUUID();
const idReal = 'vestido-3-babados-laco';
const cenarios = [], sessoes = [];
const aprovado = descricao => { cenarios.push(descricao); console.log('OK: ' + descricao); };
const hash = dados => createHash('sha256').update(dados).digest('hex');

(async () => {
  const ambiente = obterAmbienteLocal();
  async function requisitar(caminho, { metodo = 'GET', corpo, token, cabecalhos = {}, binario } = {}) {
    const r = await fetch(ambiente.url + caminho, { method: metodo,
      headers: { apikey: ambiente.chave, 'Content-Type': 'application/json', Prefer: 'return=representation',
        ...(token ? { Authorization: 'Bearer ' + token } : {}), ...cabecalhos },
      body: binario || (corpo === undefined ? undefined : JSON.stringify(comCaptchaLocal(caminho, corpo))),
      redirect: 'error', signal: AbortSignal.timeout(10000) });
    const texto = await r.text();
    return { status: r.status, dados: texto ? JSON.parse(texto) : null };
  }
  const ler = async (tabela, id, token) => {
    const r = await requisitar(`/rest/v1/${tabela}?select=*&${tabela === 'produtos' ? 'id' : 'produto_id'}=eq.${id}`, { token });
    assert.equal(r.status, 200); return r.dados;
  };
  const negado = r => {
    assert.ok([400, 401, 403].includes(r.status), 'Escrita precisa ser recusada: HTTP ' + r.status);
    if (r.status === 400) assert.match(String(r.dados?.message || r.dados?.error || ''),
      /row.level.security|permission|not found|not authorized|unauthorized|jwt|authorization|access denied|does not exist/i,
      'HTTP 400 precisa representar recusa de acesso, não corpo inválido.');
  };
  // Somente fixtures com identificadores exclusivos; nunca apaga o produto recebido.
  executarSqlLocal(`do $fixtures$ begin
    insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
    values (${sql(idPublicado)},'Produto fictício de teste','Vestidos','Teste',array['Verde'],array['2','4','6','8','10'],2500,1,true),
    (${sql(idRascunho)},'Rascunho fictício de teste','Vestidos','Teste',array['Verde'],array['2','4'],2500,1,false);
    insert into public.fotos_produtos(produto_id,ordem,caminho,texto_alternativo)
    values (${sql(idPublicado)},0,${sql(idPublicado + '/teste.jpg')},'Foto fictícia'),
    (${sql(idRascunho)},0,${sql(idRascunho + '/teste.jpg')},'Foto fictícia');
    end $fixtures$;`);
  let metadadosA;
  try {
    for (const telefone of ['12025550101', '12025550102']) {
      let r = await requisitar('/auth/v1/otp', { metodo: 'POST', corpo: { phone: '+' + telefone } });
      if (r.status === 429 && r.dados.code === 'over_sms_send_rate_limit') {
        for (let i = 0; i < 7; i++) { console.log('Aguardando intervalo de OTP local; sem alterar limites.'); await pausa(10000); }
        r = await requisitar('/auth/v1/otp', { metodo: 'POST', corpo: { phone: '+' + telefone } });
      }
      assert.equal(r.status, 200, 'Solicitação local de OTP; respeitar limites antes de repetir.');
      r = await requisitar('/auth/v1/verify', { metodo: 'POST', corpo: { phone: '+' + telefone,
        token: telefone.endsWith('1') ? '246810' : '135790', type: 'sms' } });
      assert.equal(r.status, 200);
      sessoes.push({ token: r.dados.access_token, renovacao: r.dados.refresh_token, metadados: r.dados.user.user_metadata });
    }
    for (const [indice, token] of [undefined, ...sessoes.map(s => s.token)].entries()) {
      const nome = indice === 0 ? 'Visitante' : 'Cliente ' + (indice === 1 ? 'A' : 'B');
      assert.equal((await ler('produtos', idPublicado, token)).length, 1);
      assert.equal((await ler('fotos_produtos', idPublicado, token)).length, 1);
      assert.deepEqual(await ler('produtos', idRascunho, token), []);
      assert.deepEqual(await ler('fotos_produtos', idRascunho, token), []);
      for (const tabela of ['produtos', 'fotos_produtos']) {
        const filtro = '?' + (tabela === 'produtos' ? 'id' : 'produto_id') + '=eq.' + idPublicado;
        for (const [metodo, corpo] of [['POST', {}], ['PATCH', tabela === 'produtos' ? { preco_peca_centavos: 1, estoque_grades: 999 } : { texto_alternativo: 'Adulterado' }], ['DELETE', undefined]]) {
          const r = await requisitar('/rest/v1/' + tabela + (metodo === 'POST' ? '' : filtro), { metodo, corpo, token });
          assert.ok([401, 403].includes(r.status)); assert.equal(r.dados.code, '42501');
        }
      }
      // Mesmo fornecendo o nome exato de um objeto existente, o cliente não pode
      // alterar, excluir, mover ou reenviar a foto pública.
      const caminho = 'fotos-produtos/' + idReal + '/off.jpg';
      const bytes = fs.readFileSync(path.join(raiz, 'catalogo/recebidos', idReal, 'fotos/off.jpg'));
      for (const metodo of ['POST', 'PUT']) negado(await requisitar('/storage/v1/object/' + caminho, {
        metodo, token, binario: bytes, cabecalhos: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' },
      }));
      const remocao = await requisitar('/storage/v1/object/fotos-produtos', { metodo: 'DELETE', token,
        corpo: { prefixes: [idReal + '/off.jpg'] } });
      if (remocao.status === 200) assert.deepEqual(remocao.dados, []); else negado(remocao);
      const lista = await requisitar('/storage/v1/object/list/fotos-produtos', {
        metodo: 'POST', token, corpo: { prefix: idReal, limit: 100 },
      });
      if (lista.status === 200) assert.deepEqual(lista.dados, []); else negado(lista);
      negado(await requisitar('/storage/v1/object/move', { metodo: 'POST', token,
        corpo: { bucketId: 'fotos-produtos', sourceKey: idReal + '/off.jpg', destinationKey: idReal + '/movida.jpg' } }));
      aprovado(`${nome}: catálogo publicado legível; rascunhos ocultos; preço/estoque/fotos sem escrita, exclusão, listagem ou movimento.`);
    }
    metadadosA = sessoes[0].metadados;
    let r = await requisitar('/auth/v1/user', { metodo: 'PUT', token: sessoes[0].token,
      corpo: { data: { administrador: true, papel: 'administrador' } } });
    assert.equal(r.status, 200);
    r = await requisitar('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST',
      corpo: { refresh_token: sessoes[0].renovacao } });
    assert.equal(r.status, 200); sessoes[0].token = r.dados.access_token;
    assert.equal(r.dados.user.user_metadata.administrador, true);
    assert.deepEqual(await ler('produtos', idRascunho, sessoes[0].token), []);
    r = await requisitar('/rest/v1/produtos?id=eq.' + idReal, {
      metodo: 'PATCH', token: sessoes[0].token, corpo: { preco_peca_centavos: 1, estoque_grades: 999 },
    });
    assert.equal(r.status, 403); assert.equal(r.dados.code, '42501');
    aprovado('Metadado administrativo forjado em JWT renovado não permite ver rascunhos nem editar o catálogo.');

    const casos = [
      ['nome', 'null'], ['nome', "''"], ['nome', "' '"], ['nome', "' Nome'"], ['nome', "repeat('N',121)"],
      ['categoria', "''"], ['tecido', "''"], ['tema', "''"], ['descricao', "repeat('D',2001)"],
      ['cores', 'null'], ['cores', 'array[]::text[]'], ['cores', "array['Verde','Verde']"], ['cores', 'array[null]::text[]'],
      ['tamanhos', 'null'], ['tamanhos', 'array[]::text[]'], ['tamanhos', "array['2','2']"],
      ['tamanhos', "array[' 2']"], ['tamanhos', "array['']"], ['tamanhos', 'array[null]::text[]'],
      ['tamanhos', "array[['2','4'],['6','8']]"], ['tamanhos', "array[repeat('T',21)]"],
      ['preco_peca_centavos', '0'], ['preco_peca_centavos', '-1'], ['preco_peca_centavos', 'null'],
      ['estoque_grades', '-1'], ['estoque_grades', 'null'], ['publicado', 'null'],
      ['preco_grade_centavos', '1'], ['pecas_por_grade', '99'],
    ];
    const comandos = casos.map(([campo, expressao]) =>
      `update public.produtos set ${campo}=${expressao} where id=${sql(idPublicado)}`);
    executarSqlLocal(`do $verificar$
      declare comando text; rejeitados integer := 0;
      begin
        foreach comando in array array[${comandos.map(sql).join(',')}] loop
          begin execute comando; raise exception 'Valor inválido aceito';
          exception when check_violation or not_null_violation or generated_always then rejeitados := rejeitados + 1;
          end;
        end loop;
        if rejeitados <> ${casos.length} then raise exception 'Validações incompletas'; end if;
        update public.produtos set preco_peca_centavos=2999,tamanhos=array['P','M','G'] where id=${sql(idPublicado)};
        if not exists(select 1 from public.produtos where id=${sql(idPublicado)} and pecas_por_grade=3 and preco_grade_centavos=8997)
          then raise exception 'Cálculo da grade incorreto'; end if;
        update public.produtos set preco_peca_centavos=2500,tamanhos=array['2','4','6','8','10'] where id=${sql(idPublicado)};
      end $verificar$;`);
    aprovado(`${casos.length} valores inválidos recusados no banco; peças/preço da grade calculados e não editáveis.`);
    const produto = (await ler('produtos', idReal))[0];
    assert.equal(produto.nome, 'Vestido 3 babados + laço'); assert.equal(produto.preco_peca_centavos, 2500);
    assert.equal(produto.preco_grade_centavos, 12500); assert.equal(produto.pecas_por_grade, 5);
    assert.equal(produto.estoque_grades, 10); assert.deepEqual(produto.tamanhos, ['2', '4', '6', '8', '10']);
    assert.deepEqual(produto.cores, ['Off', 'Vermelho', 'Verde']); assert.equal(produto.tema, 'Natal');
    const fotos = await ler('fotos_produtos', idReal); assert.equal(fotos.length, 3);
    for (const foto of fotos) {
      const bytes = fs.readFileSync(path.join(raiz, 'catalogo/recebidos', idReal, 'fotos', path.basename(foto.caminho)));
      const resposta = await fetch(ambiente.url + '/storage/v1/object/public/fotos-produtos/' + foto.caminho);
      assert.equal(resposta.status, 200);
      assert.match(resposta.headers.get('content-type'), foto.caminho.endsWith('.png') ? /^image\/png/ : /^image\/jpeg/);
      assert.equal(hash(Buffer.from(await resposta.arrayBuffer())), hash(bytes));
    }
    aprovado('Produto real: R$25/vestido, R$125/grade, cinco tamanhos, dez grades e três fotos públicas idênticas aos arquivos cadastrados.');
    const internos = await requisitar('/rest/v1/rpc/lista_catalogo_valida', {
      metodo: 'POST', corpo: { itens: ['2'], maximo: 30, tamanho_maximo: 20 },
    });
    assert.equal(internos.status, 404);
    aprovado('Função interna de validação não está exposta como RPC pública.');
  } finally {
    if (metadadosA && sessoes[0]) {
      const r = await requisitar('/auth/v1/user', { metodo: 'PUT', token: sessoes[0].token,
        corpo: { data: { administrador: metadadosA.administrador ?? null, papel: metadadosA.papel ?? null } } });
      assert.equal(r.status, 200);
    }
    for (const sessao of sessoes) {
      const r = await requisitar('/auth/v1/logout?scope=local', { metodo: 'POST', token: sessao.token, corpo: {} });
      assert.ok([200, 204].includes(r.status));
    }
    executarSqlLocal(`delete from public.produtos where id in (${sql(idPublicado)},${sql(idRascunho)});`);
  }
  fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261119_catalogo_local.json'), JSON.stringify({
    data: new Date().toISOString(), ambiente: 'Docker local', migracao: '20261119000200', resultado: 'aprovado',
    cenarios, fixturesRemovidas: true, sessoesDoTesteEncerradas: true,
    limites: ['Sem alteração online ou integração do catálogo na interface nesta etapa.',
      'Fotos de divulgação públicas por URL; não representam anexos privados de pedidos.',
      'Reserva transacional, pedidos oficiais e administração no site continuam pendentes.'],
  }, null, 2) + '\n');
})().catch(erro => { console.error('Falha na conferência do catálogo local:', erro.message); process.exitCode = 1; });
