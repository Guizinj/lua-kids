/**
 * Tela dos modelos guardados; reutiliza os mesmos cartões do catálogo.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { listarProdutos } = LuaKids.utilitarios;
  const { escaparHTML } = LuaKids.utilitarios;
  const { montarCaminho, montarEstadoVazio } = LuaKids.componentes;
  const { montarCartaoProduto } = LuaKids.cartaoProduto;

  /**
   * Monta a lista confirmada da conta ou a lista local do visitante/demonstração.
   * guardar/remover favoritos é responsabilidade do serviço correspondente.
   */
  function montarFavoritos() {
    const situacao = LuaKids.favoritos.obterSituacao();
    const conta = LuaKids.autenticacao.obterConta();
    const conectado = situacao.real && Boolean(conta.id);
    const ids = LuaKids.favoritos.obterIds();
    const favorites = listarProdutos().filter(p => ids.includes(p.id));
    const carregando = situacao.real && (conta.carregando || (conectado && situacao.carregando && !situacao.pronto));
    const mensagem = conectado ? 'Seus modelos favoritos ficam salvos na sua conta para você voltar quando quiser.'
      : 'Seus modelos favoritos ficam salvos neste navegador para você voltar quando quiser.';
    const erro = conectado && situacao.erro ? `<div class="notice" role="alert"><p>${escaparHTML(situacao.erro)}</p><button type="button" class="button secondary" data-action="favoritos-recarregar">Tentar novamente</button></div>` : '';
    const catalogo = LuaKids.catalogoDados.obterSituacao();
    const indisponivel = catalogo.ativo && !catalogo.pronto;
    return /* HTML */ `<div class="container bottom-space"
      ><div class="page-heading"
        >${montarCaminho([['Favoritos']])}<p
          >${mensagem}</p
        >${situacao.real && !conta.id && !conta.carregando ? '<p><a class="text-link" href="#/entrar?voltar=favoritos">Entre para consultar os favoritos da sua conta.</a></p>' : ''}</div
      >${LuaKids.areaCliente.montarAreaCliente('favoritos', indisponivel ? montarEstadoVazio('box',
        catalogo.carregando ? 'Carregando o catálogo…' : 'Catálogo temporariamente indisponível',
        catalogo.erro || 'Aguarde um instante para consultar os modelos.',
        catalogo.carregando ? '' : '<button class="button secondary" data-action="catalogo-recarregar">Tentar novamente</button>') : `${erro}<div class="product-grid"
        >${carregando ? '<p role="status">Carregando seus favoritos…</p>' : favorites.length
          ? favorites.map(montarCartaoProduto).join('')
          : conectado && situacao.erro ? '' : montarEstadoVazio(
              'heart',
              'Qual look vai ganhar seu coração?',
              'Toque no coração dos produtos para montar sua seleção de favoritos.',
              '<a class="button" href="#/catalogo">Conhecer a seleção</a>',
            )}</div>`)}
      </div
    >`;
  }
  LuaKids.telaFavoritos = { montarFavoritos };
})();
