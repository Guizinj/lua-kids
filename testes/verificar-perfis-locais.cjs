const { comCaptchaLocal } = require('./apoio/captcha-local.cjs');
/**
 * Confere permissões de perfis diretamente pela API do Supabase local.
 * Somente números fictícios A/B, chave pública e sessões individuais.
 * Não acessa a nuvem, não envia SMS e não imprime tokens ou credenciais.
 * A migração precisa estar aplicada. Aguarde 60 s entre testes que pedem OTP.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const raiz = path.resolve(__dirname, '..');

/** Obtém somente os valores locais necessários; nenhum segredo é utilizado. */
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
    throw new Error('Não foi possível ler o Supabase local. Inicie com npm.cmd run banco:iniciar.');
  }
  const endereco = new URL(estado.API_URL);
  assert.equal(endereco.origin, 'http://127.0.0.1:54321');
  const chave = estado.PUBLISHABLE_KEY || estado.ANON_KEY;
  assert.equal(typeof chave, 'string');
  return { endereco, chave };
}

async function verificarPerfis() {
  const { endereco, chave } = obterConfiguracaoLocal();
  const sessoes = [];

  async function consultar(caminho, { metodo = 'GET', corpo, token } = {}) {
    const resposta = await fetch(new URL(caminho, endereco), {
      method: metodo,
      headers: {
        apikey: chave,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(comCaptchaLocal(caminho, corpo)),
      redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    const texto = await resposta.text();
    return { status: resposta.status, dados: texto ? JSON.parse(texto) : null };
  }

  /** Exige erro de autorização do banco; não aceita falha de rede como proteção. */
  function exigirPermissaoNegada(resposta, descricao) {
    assert.ok([401, 403].includes(resposta.status), `${descricao}: HTTP ${resposta.status}.`);
    assert.equal(resposta.dados.code, '42501', `${descricao}: deve ser recusa de permissão/RLS.`);
  }

  async function consultarFicha(sessao, id = sessao.id) {
    const resposta = await consultar('/rest/v1/perfis_clientes?select=*&id=eq.' + id, {
      token: sessao.token,
    });
    assert.equal(resposta.status, 200);
    return resposta.dados;
  }

  try {
    exigirPermissaoNegada(await consultar('/rest/v1/perfis_clientes?select=*'),
      'Visitante não pode ler fichas');
    exigirPermissaoNegada(await consultar('/rest/v1/perfis_clientes', {
      metodo: 'POST', corpo: { nome: 'Visitante fictício' },
    }), 'Visitante não pode criar ficha');
    console.log('OK: visitante sem sessão não pode ler nem criar fichas (permissão negada pelo banco).');

    for (const cliente of [
      { nome: 'Cliente de teste A', telefone: '+12025550101', codigo: '246810' },
      { nome: 'Cliente de teste B', telefone: '+12025550102', codigo: '135790' },
    ]) {
      const envio = await consultar('/auth/v1/otp', {
        metodo: 'POST', corpo: { phone: cliente.telefone, channel: 'sms', create_user: true },
      });
      assert.equal(envio.status, 200, 'OTP de teste deve funcionar. Se repetiu, aguarde 60 segundos.');
      const confirmacao = await consultar('/auth/v1/verify', {
        metodo: 'POST', corpo: { phone: cliente.telefone, token: cliente.codigo, type: 'sms' },
      });
      assert.equal(confirmacao.status, 200);
      sessoes.push({ nome: cliente.nome, id: confirmacao.dados.user.id,
        token: confirmacao.dados.access_token, tokenRenovacao: confirmacao.dados.refresh_token });
    }
    assert.notEqual(sessoes[0].id, sessoes[1].id);

    for (const [indice, sessao] of sessoes.entries()) {
      const outra = sessoes[1 - indice];
      exigirPermissaoNegada(await consultar('/rest/v1/perfis_clientes', {
        metodo: 'POST', token: sessao.token, corpo: { id: outra.id, nome: 'Ficha forjada' },
      }), 'Não pode criar ficha em nome de outro cliente');

      const anterior = await consultarFicha(sessao);
      const gravacao = await consultar('/rest/v1/perfis_clientes' +
        (anterior.length ? '?id=eq.' + sessao.id : ''), {
        metodo: anterior.length ? 'PATCH' : 'POST',
        token: sessao.token, corpo: { nome: sessao.nome },
      });
      assert.equal(gravacao.status, anterior.length ? 200 : 201);
      assert.equal(gravacao.dados[0].id, sessao.id);
      assert.equal(gravacao.dados[0].nome, sessao.nome);

      const atualizacao = await consultar('/rest/v1/perfis_clientes?id=eq.' + sessao.id, {
        metodo: 'PATCH', token: sessao.token, corpo: { nome: sessao.nome + ' atualizado' },
      });
      assert.equal(atualizacao.status, 200);
      assert.equal(atualizacao.dados[0].nome, sessao.nome + ' atualizado');
      console.log(`OK: cliente ${indice ? 'B' : 'A'} cria/consulta/atualiza a própria ficha; ID é da sessão.`);
    }

    for (const [indice, sessao] of sessoes.entries()) {
      const outra = sessoes[1 - indice];
      const nomeEsperado = outra.nome + ' atualizado';
      const listagem = await consultar('/rest/v1/perfis_clientes?select=*', { token: sessao.token });
      assert.equal(listagem.status, 200);
      assert.deepEqual(listagem.dados.map(ficha => ficha.id), [sessao.id]);
      assert.deepEqual(await consultarFicha(sessao, outra.id), []);
      const ataque = await consultar('/rest/v1/perfis_clientes?id=eq.' + outra.id, {
        metodo: 'PATCH', token: sessao.token, corpo: { nome: 'Nome adulterado' },
      });
      assert.equal(ataque.status, 200);
      assert.deepEqual(ataque.dados, []);
      assert.equal((await consultarFicha(outra))[0].nome, nomeEsperado);

      for (const corpo of [{ id: outra.id }, { criado_em: '2000-01-01T00:00:00Z' }]) {
        exigirPermissaoNegada(await consultar('/rest/v1/perfis_clientes?id=eq.' + sessao.id, {
          metodo: 'PATCH', token: sessao.token, corpo,
        }), 'Não pode alterar identidade nem data de criação');
      }
      exigirPermissaoNegada(await consultar('/rest/v1/perfis_clientes?id=eq.' + sessao.id, {
        metodo: 'DELETE', token: sessao.token,
      }), 'Cliente não pode excluir ficha');

      for (const nome of ['', ' '.repeat(3), 'A'.repeat(121)]) {
        const invalido = await consultar('/rest/v1/perfis_clientes?id=eq.' + sessao.id, {
          metodo: 'PATCH', token: sessao.token, corpo: { nome },
        });
        assert.equal(invalido.status, 400);
        assert.equal(invalido.dados.code, '23514');
      }
      console.log(`OK: cliente ${indice ? 'B' : 'A'} não lista/lê/altera a ficha alheia, não troca ID/data, não exclui; nomes inválidos rejeitados.`);
    }

    // Metadados são editáveis pelo usuário e não podem conceder administração.
    const clienteA = sessoes[0];
    const metadados = await consultar('/auth/v1/user', {
      metodo: 'PUT', token: clienteA.token, corpo: { data: { administrador: true } },
    });
    assert.equal(metadados.status, 200);
    try {
      // Renova para que a tentativa use JWT com o metadado forjado atualizado.
      const renovacao = await consultar('/auth/v1/token?grant_type=refresh_token', {
        metodo: 'POST', corpo: { refresh_token: clienteA.tokenRenovacao },
      });
      assert.equal(renovacao.status, 200);
      clienteA.token = renovacao.dados.access_token;
      clienteA.tokenRenovacao = renovacao.dados.refresh_token;
      assert.equal(renovacao.dados.user.user_metadata.administrador, true);
      assert.deepEqual(await consultarFicha(clienteA, sessoes[1].id), []);
      const tentativa = await consultar('/rest/v1/perfis_clientes?id=eq.' + sessoes[1].id, {
        metodo: 'PATCH', token: clienteA.token, corpo: { nome: 'Tentativa de administrador' },
      });
      assert.equal(tentativa.status, 200);
      assert.deepEqual(tentativa.dados, []);
      assert.equal((await consultarFicha(sessoes[1]))[0].nome, sessoes[1].nome + ' atualizado');
      const coluna = await consultar('/rest/v1/perfis_clientes?id=eq.' + clienteA.id, {
        metodo: 'PATCH', token: clienteA.token, corpo: { administrador: true },
      });
      assert.equal(coluna.status, 400);
      assert.equal(coluna.dados.code, 'PGRST204');
      console.log('OK: autodeclarar administrador em metadados ou no corpo da ficha não libera dados alheios.');
    } finally {
      const limpeza = await consultar('/auth/v1/user', {
        metodo: 'PUT', token: clienteA.token, corpo: { data: { administrador: null } },
      });
      assert.equal(limpeza.status, 200);
    }

    const semFiltro = await consultar('/rest/v1/perfis_clientes', {
      metodo: 'PATCH', token: clienteA.token, corpo: { nome: null },
    });
    assert.equal(semFiltro.status, 400);
    assert.equal(semFiltro.dados.code, '21000');

    // O ambiente recusa UPDATE sem WHERE; um filtro amplo ainda exige RLS.
    const ausente = await consultar('/rest/v1/perfis_clientes?id=not.is.null', {
      metodo: 'PATCH', token: clienteA.token, corpo: { nome: null },
    });
    assert.equal(ausente.status, 200,
      `Nome ausente: HTTP ${ausente.status}, ${ausente.dados?.code}: ${ausente.dados?.message}`);
    assert.equal(ausente.dados.length, 1);
    assert.equal(ausente.dados[0].nome, null);
    const restauracao = await consultar('/rest/v1/perfis_clientes?id=not.is.null', {
      metodo: 'PATCH', token: clienteA.token, corpo: { nome: clienteA.nome },
    });
    assert.equal(restauracao.status, 200);
    assert.equal((await consultarFicha(sessoes[1]))[0].nome, sessoes[1].nome + ' atualizado');
    console.log('OK: nome pode estar ausente; filtro amplo afeta somente a própria ficha. UPDATE sem filtro é recusado pelo ambiente.');
    console.log('Limites: somente perfis locais. Pedidos, anexos, acesso administrativo, SMS real e interface continuam pendentes.');
  } finally {
    for (const sessao of sessoes) {
      const saida = await consultar('/auth/v1/logout?scope=local', {
        metodo: 'POST', token: sessao.token, corpo: {},
      });
      assert.ok([200, 204].includes(saida.status), 'Sessões de teste devem ser encerradas.');
    }
  }
}

verificarPerfis().catch(erro => {
  console.error('Falha no teste de perfis locais:', erro.message);
  process.exitCode = 1;
});
