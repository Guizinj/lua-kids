/** Catálogo público online ou do Docker; leitura independente do login. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const acesso = LuaKids.configuracaoAutenticacao;
  const local = Boolean(acesso?.habilitada && acesso.catalogoLocal === true &&
    acesso.ambiente === 'local' && location.protocol === 'http:' &&
    ['127.0.0.1', 'localhost'].includes(location.hostname) &&
    acesso.url === 'http://127.0.0.1:54321');
  const publico = LuaKids.configuracao.SUPABASE;
  const online = Boolean(!local && !acesso?.catalogoDemonstrativo && publico?.CATALOGO_PUBLICO &&
    (!acesso?.habilitada || acesso.ambiente === 'online'));
  const ativo = local || online;
  const ambiente = local ? 'local' : online ? 'online' : 'demonstracao';
  const configuracao = local ? acesso : { url: publico?.URL, chavePublicavel: publico?.CHAVE_PUBLICAVEL };
  // Configuração inválida mostra indisponibilidade; nunca troca silenciosamente por exemplos.
  const origem = local ? acesso.url : online && /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(configuracao.url || '')
    ? configuracao.url.replace(/\/$/, '') : '';
  let produtos = [], carregando = false, pronto = false, erro = '', consulta;
  const listar = () => ativo ? produtos : LuaKids.demonstracao.produtos;
  const obterSituacao = () => ({ ativo, ambiente, carregando, pronto, erro });

  /** Só admite fotos públicas deste bucket/origem; rejeita URLs e caminhos arbitrários. */
  function urlFoto(caminho) {
    if (!origem || typeof caminho !== 'string' || caminho.includes('..') ||
        !/^[a-z0-9][a-z0-9/._-]+\.(jpg|jpeg|png|webp)$/.test(caminho)) return '';
    return origem + '/storage/v1/object/public/fotos-produtos/' + caminho;
  }
  function validarUrlFoto(url) {
    const prefixo = origem + '/storage/v1/object/public/fotos-produtos/';
    return typeof url === 'string' && url.startsWith(prefixo) && urlFoto(url.slice(prefixo.length)) === url;
  }
  function adaptar(linha) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(linha.id) || typeof linha.nome !== 'string' ||
        !Array.isArray(linha.tamanhos) || !linha.tamanhos.length ||
        !linha.tamanhos.every(t => typeof t === 'string') || !Array.isArray(linha.cores) ||
        !linha.cores.every(c => typeof c === 'string') ||
        typeof linha.premium !== 'boolean' || typeof linha.cor_unica !== 'boolean' ||
        (linha.cor_unica && linha.cores.length !== 1) ||
        !Number.isSafeInteger(linha.preco_grade_centavos) || linha.preco_grade_centavos <= 0 ||
        linha.pecas_por_grade !== linha.tamanhos.length ||
        !Number.isSafeInteger(linha.pecas_por_unidade) ||
        !((linha.tipo_unidade === 'peca' && linha.pecas_por_unidade === 1) ||
          (linha.tipo_unidade === 'conjunto' && linha.pecas_por_unidade >= 2)) ||
        !Number.isInteger(linha.estoque_grades) || linha.estoque_grades < 0)
      throw new Error('Dados incompletos no catálogo.');
    const imagens = (linha.fotos_produtos || []).slice().sort((a, b) => a.ordem - b.ordem)
      .map(foto => {
        if (!foto.caminho?.startsWith(linha.id + '/') || !urlFoto(foto.caminho))
          throw new Error('Caminho de foto inválido.');
        return { image: urlFoto(foto.caminho), alt: String(foto.texto_alternativo || linha.nome) };
      });
    return { id: linha.id, name: linha.nome, category: linha.categoria, fabric: linha.tecido,
      theme: linha.tema || '', description: linha.descricao || '', premium: linha.premium,
      corUnica: linha.cor_unica,
      price: linha.preco_grade_centavos, sizes: [...linha.tamanhos],
      tipoUnidade: linha.tipo_unidade, pecasPorUnidade: linha.pecas_por_unidade,
      colors: linha.cores.map(name => ({ name })), stock: linha.estoque_grades,
      image: imagens[0]?.image || '', images: imagens, real: true, tag: linha.tema || (linha.premium ? 'Tecido premium' : ''),
      details: ['Grade fechada: uma unidade de cada tamanho',
        linha.cor_unica ? 'Modelo de cor única, conforme a foto' : 'Cores enviadas de forma sortida',
        ...(linha.premium ? ['Tecido premium informado pela loja'] : []),
        ...(linha.tema ? ['Tema: ' + linha.tema] : [])] };
  }

  /** Nunca usa os exemplos como alternativa para uma falha de conexão. */
  async function carregar() {
    if (!ativo) return true;
    if (consulta) return consulta;
    carregando = true;
    consulta = (async () => {
      try {
        if (!origem || !configuracao.chavePublicavel?.startsWith('sb_publishable_'))
          throw new Error('Configuração pública indisponível.');
        const linhas = [];
        for (let pagina = 0; ; pagina++) {
          if (pagina >= 100) throw new Error('Catálogo acima do limite de leitura.');
          const parametros = new URLSearchParams({ select: 'id,nome,categoria,tecido,tema,descricao,cores,tamanhos,tipo_unidade,pecas_por_unidade,premium,cor_unica,pecas_por_grade,preco_grade_centavos,estoque_grades,fotos_produtos(caminho,texto_alternativo,ordem)',
            order: 'criado_em.desc,id.asc', limit: '100', offset: String(pagina * 100) });
          const resposta = await fetch(origem + '/rest/v1/produtos?' + parametros,
            { method: 'GET', headers: { apikey: configuracao.chavePublicavel }, cache: 'no-store',
              signal: AbortSignal.timeout(10000), redirect: 'error' });
          if (!resposta.ok) throw new Error('Consulta indisponível.');
          const lote = await resposta.json();
          if (!Array.isArray(lote)) throw new Error('Resposta inválida.');
          linhas.push(...lote.map(adaptar));
          if (lote.length < 100) break;
        }
        produtos = linhas;
        pronto = true;
        erro = '';
        return true;
      } catch {
        pronto = false;
        erro = ambiente === 'online'
          ? 'Não foi possível carregar o catálogo. Confira sua conexão com a internet e tente novamente.'
          : 'Não foi possível carregar o catálogo. Confira a conexão com o ambiente local e tente novamente.';
        return false;
      } finally { carregando = false; consulta = null; }
    })();
    return consulta;
  }
  function montarIndisponivel() {
    const situacao = obterSituacao();
    return `<div class="container section">${LuaKids.componentes.montarEstadoVazio('box',
      situacao.carregando ? 'Carregando o catálogo…' : 'Catálogo temporariamente indisponível',
      situacao.carregando ? 'Aguarde um instante para consultar os modelos.' : situacao.erro,
      situacao.carregando ? '' : '<button class="button secondary" data-action="catalogo-recarregar">Tentar novamente</button>')}</div>`;
  }
  LuaKids.catalogoDados = { ativo, ambiente, listar, obterSituacao, carregar, montarIndisponivel, urlFoto, validarUrlFoto };
})();
