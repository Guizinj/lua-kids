const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/**
 * Testa endereço único/RLS pela API local com sessões A/B e chave publicável.
 * Sem nuvem, SMS, credencial administrativa ou cópia dos endereços da loja demo.
 * Aguardar 60 segundos entre execuções que solicitem OTP para as mesmas contas.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');
const tabela = '/rest/v1/enderecos_clientes';
const enderecos = [
  { cep: '55000001', cidade: 'Cidade de teste A', uf: 'PE', bairro: 'Bairro fictício A',
    logradouro: 'Rua de teste A', numero: '12A', complemento: null },
  { cep: '55000002', cidade: 'Cidade de teste B', uf: 'PE', bairro: 'Bairro fictício B',
    logradouro: 'Rua de teste B', numero: 'S/N', complemento: 'Complemento fictício B' },
];

function obterConfiguracaoLocal() {
  let estado;
  try {
    const saida = execFileSync(process.execPath, [
      path.join(raiz, 'node_modules', 'supabase', 'dist', 'supabase.js'),
      'status', '--output-format', 'json',
    ], {
      cwd: raiz,
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
      encoding: 'utf8', timeout: 20000, windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const resultado = JSON.parse(saida);
    estado = resultado.env || resultado.data?.env || resultado.result?.env || resultado;
  } catch {
    throw new Error('Inicie o Supabase local com npm.cmd run banco:iniciar.');
  }
  assert.equal(new URL(estado.API_URL).origin, 'http://127.0.0.1:54321');
  const chave = estado.PUBLISHABLE_KEY || estado.ANON_KEY;
  assert.equal(typeof chave, 'string');
  return { origem: estado.API_URL, chave };
}

async function verificarEnderecos() {
  const { origem, chave } = obterConfiguracaoLocal();
  const sessoes = [];
  const cenarios = [];
  let validacoesRejeitadas = 0;

  function aprovado(descricao) {
    cenarios.push(descricao);
    console.log('OK: ' + descricao);
  }

  async function consultar(caminho, { metodo = 'GET', corpo, sessao } = {}) {
    const resposta = await fetch(new URL(caminho, origem), {
      method: metodo,
      headers: {
        apikey: chave, 'Content-Type': 'application/json', Prefer: 'return=representation',
        ...(sessao ? { Authorization: 'Bearer ' + sessao.token } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(comCaptchaLocal(caminho, corpo)),
      redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    const texto = await resposta.text();
    return { status: resposta.status, dados: texto ? JSON.parse(texto) : null };
  }

  function negado(resposta, descricao) {
    assert.ok([401, 403].includes(resposta.status), `${descricao}: HTTP ${resposta.status}.`);
    assert.equal(resposta.dados?.code, '42501', descricao + ': esperada recusa por permissão/RLS.');
  }

  async function ler(sessao, id = sessao.id) {
    const resposta = await consultar(tabela + '?select=*&cliente_id=eq.' + id, { sessao });
    assert.equal(resposta.status, 200);
    return resposta.dados;
  }

  async function atualizar(sessao, corpo, filtro = '?cliente_id=eq.' + sessao.id) {
    return consultar(tabela + filtro, { metodo: 'PATCH', sessao, corpo });
  }

  try {
    for (const [metodo, corpo] of [
      ['GET', undefined], ['POST', enderecos[0]], ['PATCH', { cidade: 'Cidade adulterada' }], ['DELETE', undefined],
    ]) {
      negado(await consultar(tabela + (metodo === 'POST' ? '' : '?cliente_id=not.is.null'), {
        metodo, corpo,
      }), 'Visitante sem acesso: ' + metodo);
    }
    aprovado('Visitante não consulta, cria, altera ou exclui endereços pela API.');

    for (const conta of [
      { telefone: '+12025550101', codigo: '246810' },
      { telefone: '+12025550102', codigo: '135790' },
    ]) {
      const envio = await consultar('/auth/v1/otp', {
        metodo: 'POST', corpo: { phone: conta.telefone, channel: 'sms', create_user: true },
      });
      assert.equal(envio.status, 200, 'OTP local deve funcionar; aguarde 60 s se solicitou outro recentemente.');
      const confirmacao = await consultar('/auth/v1/verify', {
        metodo: 'POST', corpo: { phone: conta.telefone, token: conta.codigo, type: 'sms' },
      });
      assert.equal(confirmacao.status, 200);
      sessoes.push({ id: confirmacao.dados.user.id, token: confirmacao.dados.access_token,
        renovacao: confirmacao.dados.refresh_token, metadados: confirmacao.dados.user.user_metadata || {} });
    }
    assert.notEqual(sessoes[0].id, sessoes[1].id);

    for (const [indice, sessao] of sessoes.entries()) {
      const outra = sessoes[1 - indice];
      negado(await consultar(tabela, { metodo: 'POST', sessao,
        corpo: { ...enderecos[indice], cliente_id: outra.id } }), 'Criação com proprietário forjado');
      const anterior = await ler(sessao);
      assert.ok(anterior.length <= 1);
      const gravacao = anterior.length
        ? await atualizar(sessao, enderecos[indice])
        : await consultar(tabela, { metodo: 'POST', sessao, corpo: enderecos[indice] });
      assert.equal(gravacao.status, anterior.length ? 200 : 201);
      assert.equal(gravacao.dados.length, 1);
      assert.equal(gravacao.dados[0].cliente_id, sessao.id);
      assert.ok(gravacao.dados[0].criado_em);
      for (const [campo, valor] of Object.entries(enderecos[indice]))
        assert.equal(gravacao.dados[0][campo], valor);
      sessao.dataCriacao = gravacao.dados[0].criado_em;

      const duplicado = await consultar(tabela, {
        metodo: 'POST', sessao, corpo: enderecos[indice],
      });
      assert.equal(duplicado.status, 409);
      assert.equal(duplicado.dados.code, '23505');
      aprovado(`Cliente ${indice ? 'B' : 'A'} grava/lê endereço próprio, com data/identidade do banco; segundo endereço é recusado.`);
    }

    for (const [indice, sessao] of sessoes.entries()) {
      const outra = sessoes[1 - indice];
      const listagem = await consultar(tabela + '?select=*', { sessao });
      assert.equal(listagem.status, 200);
      assert.deepEqual(listagem.dados.map(linha => linha.cliente_id), [sessao.id]);
      assert.deepEqual(await ler(sessao, outra.id), []);
      const ataque = await atualizar(sessao, { cidade: 'Cidade adulterada' }, '?cliente_id=eq.' + outra.id);
      assert.equal(ataque.status, 200);
      assert.deepEqual(ataque.dados, []);
      assert.equal((await ler(outra))[0].cidade, enderecos[1 - indice].cidade);

      const amplo = await atualizar(sessao, { cidade: 'Cidade de teste atualizada' }, '?cliente_id=not.is.null');
      assert.equal(amplo.status, 200);
      assert.deepEqual(amplo.dados.map(linha => linha.cliente_id), [sessao.id]);
      assert.equal((await ler(outra))[0].cidade, enderecos[1 - indice].cidade);
      assert.equal((await atualizar(sessao, enderecos[indice])).status, 200);

      for (const corpo of [{ cliente_id: outra.id }, { criado_em: '2000-01-01T00:00:00Z' }])
        negado(await atualizar(sessao, corpo), 'Identidade/data não editáveis');
      negado(await consultar(tabela, { metodo: 'POST', sessao,
        corpo: { ...enderecos[indice], criado_em: '2000-01-01T00:00:00Z' } }), 'Data de criação não informada pelo cliente');
      negado(await consultar(tabela + '?cliente_id=eq.' + sessao.id, {
        metodo: 'DELETE', sessao,
      }), 'Exclusão não concedida ao cliente');
      assert.equal((await ler(sessao))[0].criado_em, sessao.dataCriacao);
      aprovado(`Cliente ${indice ? 'B' : 'A'} não lista/lê/altera dados alheios, não troca identidade/data e não exclui; filtro amplo respeita RLS.`);
    }

    const clienteA = sessoes[0];
    const casosInvalidos = {
      cep: ['', '123', '55000-001', 'ABCDEFGH', '55000001\n', null],
      cidade: ['', ' ', '\t', ' Cidade', 'Cidade ', 'A'.repeat(101), null],
      uf: ['', 'XX', 'pe', 'PE ', null],
      bairro: ['', ' ', '\n', ' Bairro', 'B'.repeat(161), null],
      logradouro: ['', ' ', '\t', 'Rua ', 'R'.repeat(161), null],
      numero: ['', ' ', '\t', ' 12', '1'.repeat(21), null],
      complemento: ['', ' ', '\t', ' Apto', 'C'.repeat(161)],
    };
    for (const [campo, valores] of Object.entries(casosInvalidos)) {
      for (const valor of valores) {
        const resposta = await atualizar(clienteA, { [campo]: valor });
        assert.equal(resposta.status, 400, 'Valor inválido deve ser recusado: ' + campo);
        assert.equal(resposta.dados.code, valor === null ? '23502' : '23514', 'Validação no banco: ' + campo);
        validacoesRejeitadas++;
      }
    }
    const depoisInvalidos = (await ler(clienteA))[0];
    for (const [campo, valor] of Object.entries(enderecos[0])) assert.equal(depoisInvalidos[campo], valor);
    aprovado(`${validacoesRejeitadas} valores inválidos recusados pelo banco sem sobrescrever o endereço válido.`);

    const limites = { cep: '00000000', cidade: 'C'.repeat(100), uf: 'DF', bairro: 'B'.repeat(160),
      logradouro: 'R'.repeat(160), numero: 'N'.repeat(20), complemento: 'C'.repeat(160) };
    const maximos = await atualizar(clienteA, limites);
    assert.equal(maximos.status, 200);
    for (const [campo, valor] of Object.entries(limites)) assert.equal(maximos.dados[0][campo], valor);
    assert.equal((await atualizar(clienteA, enderecos[0])).status, 200);
    aprovado('Limites válidos aceitos; número com letra/S/N e complemento ausente preservados.');

    const metadados = await consultar('/auth/v1/user', { metodo: 'PUT', sessao: clienteA,
      corpo: { data: { administrador: true, papel: 'administrador' } } });
    assert.equal(metadados.status, 200);
    try {
      const renovacao = await consultar('/auth/v1/token?grant_type=refresh_token', {
        metodo: 'POST', corpo: { refresh_token: clienteA.renovacao },
      });
      assert.equal(renovacao.status, 200);
      clienteA.token = renovacao.dados.access_token;
      clienteA.renovacao = renovacao.dados.refresh_token;
      assert.equal(renovacao.dados.user.user_metadata.administrador, true);
      const claims = JSON.parse(Buffer.from(clienteA.token.split('.')[1], 'base64url').toString('utf8'));
      assert.equal(claims.user_metadata.papel, 'administrador');
      assert.deepEqual(await ler(clienteA, sessoes[1].id), []);
      const tentativa = await atualizar(clienteA, { cidade: 'Cidade adulterada' }, '?cliente_id=eq.' + sessoes[1].id);
      assert.equal(tentativa.status, 200);
      assert.deepEqual(tentativa.dados, []);
      negado(await consultar(tabela, { metodo: 'POST', sessao: clienteA,
        corpo: { ...enderecos[0], cliente_id: sessoes[1].id } }), 'Metadados não autorizam endereço de outro cliente');
      assert.equal((await ler(sessoes[1]))[0].cidade, enderecos[1].cidade);
      const colunaForjada = await atualizar(clienteA, { administrador: true });
      assert.equal(colunaForjada.status, 400);
      assert.equal(colunaForjada.dados.code, 'PGRST204');
      aprovado('Metadados administrativos forjados, inclusive em JWT renovado, não concedem acesso alheio.');
    } finally {
      const restauracao = await consultar('/auth/v1/user', { metodo: 'PUT', sessao: clienteA,
        corpo: { data: { administrador: clienteA.metadados.administrador ?? null,
          papel: clienteA.metadados.papel ?? null } } });
      assert.equal(restauracao.status, 200, 'Restaurar metadados após a tentativa.');
    }
  } finally {
    for (const sessao of sessoes) {
      const saida = await consultar('/auth/v1/logout?scope=local', { metodo: 'POST', sessao, corpo: {} });
      assert.ok([200, 204].includes(saida.status), 'Encerrar somente as sessões deste teste.');
    }
  }

  const relatorio = { ambiente: 'local', tabela: 'enderecos_clientes',
    migracao: '20261119000100', cenarios, validacoesRejeitadas,
    sessoesDeTesteEncerradas: true,
    limites: 'Sem interface, nuvem, pedidos reais, SMS, CAPTCHA ou validação de existência física do endereço.' };
  fs.mkdirSync(path.join(raiz, '.cache'), { recursive: true });
  fs.writeFileSync(path.join(raiz, '.cache', 'teste-enderecos-locais.json'), JSON.stringify(relatorio, null, 2) + '\n');
  console.log('Teste de endereços concluído somente no Supabase local; sem interface ou publicação online.');
}

verificarEnderecos().catch(erro => {
  console.error('Falha no teste de endereços locais:', erro.message);
  process.exitCode = 1;
});
