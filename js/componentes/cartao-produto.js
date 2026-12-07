/**
 * Cartão reutilizado na vitrine, no catálogo e nos favoritos.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML, formatarDinheiro, caminhoImagem } = LuaKids.utilitarios;
  const { obterEstado } = LuaKids.armazenamento;
  const { montarIcone } = LuaKids.icones;
  const fotosSelecionadas = new Map();

  /** Modelos com uma foto continuam usando o mesmo cartão, sem controles desnecessários. */
  function obterFotos(produto) {
    return produto.images?.length ? produto.images : [{
      image: produto.image,
      alt: produto.name + (produto.real ? '' : ' — imagem ilustrativa'),
    }];
  }

  /**
   * Recebe um produto do catálogo e monta seu cartão. Consulta favoritos e estoque atuais;
   * preço é por grade e a quantidade vendida é explicitamente ilustrativa.
   */
  function montarCartaoProduto(p) {
    const favorite = LuaKids.favoritos.obterIds().includes(p.id);
    const stock = obterEstado().stock[p.id] || 0;
    const fotos = obterFotos(p);
    const indice = Math.min(fotosSelecionadas.get(p.id) || 0, fotos.length - 1);
    const foto = fotos[indice];
    return /* HTML */ `<article class="product-card" data-produto="${escaparHTML(p.id)}"
      ><div class="product-photo ${p.real ? 'foto-produto-real' : ''}"
        ><a href="#/produto/${encodeURIComponent(p.id)}"
          ><img
            src="${caminhoImagem(foto.image)}"
            alt="${escaparHTML(foto.alt || p.name)}"
            loading="lazy"
            width="600"
            height="750" /></a
        >${p.tag ? `<span class="product-tag">${escaparHTML(p.tag)}</span>` : ''}<button
          class="icon-button favorite-button ${favorite ? 'selected' : ''}"
          data-action="favorite"
          data-id="${escaparHTML(p.id)}"
          ${LuaKids.favoritos.atributosBotao()}
          aria-label="${favorite ? 'Remover' : 'Adicionar'} ${escaparHTML(p.name)} ${favorite
            ? 'dos'
            : 'aos'} favoritos"
          aria-pressed="${favorite}"
          >${montarIcone('heart')}</button
        >${fotos.length > 1 ? `<button type="button" class="icon-button seta-foto-card anterior"
          data-action="card-foto" data-id="${escaparHTML(p.id)}" data-step="-1"
          aria-label="Foto anterior de ${escaparHTML(p.name)}">${montarIcone('seta-esquerda')}</button>
        <button type="button" class="icon-button seta-foto-card proxima"
          data-action="card-foto" data-id="${escaparHTML(p.id)}" data-step="1"
          aria-label="Próxima foto de ${escaparHTML(p.name)}">${montarIcone('seta-direita')}</button>
        <span class="contador-fotos-card" role="status" aria-live="polite" aria-atomic="true"><span class="visually-hidden">Foto </span><span data-foto-atual>${indice + 1}</span> / ${fotos.length}</span>` : ''}</div
      ><p class="product-category"
        >${escaparHTML(p.category)}${p.premium
          ? '<span class="premium-dot"></span> Premium'
          : ''}</p
      ><h3 class="product-title"><a href="#/produto/${encodeURIComponent(p.id)}">${escaparHTML(p.name)}</a></h3
      ><p class="product-meta"
        >Grade ${LuaKids.utilitarios.formatarUnidadesModelo(p)} · ${escaparHTML(p.sizes.join(' / '))}</p
      >${LuaKids.cores.montarCores(p.colors, true, p.corUnica, p.id)}<p class="aviso-cores"
        >${LuaKids.cores.obterAvisoCores(p, true)}</p
      ><div class="product-price"
        ><strong>${formatarDinheiro(p.price)} <small>/ grade</small></strong
        ><button
          class="add-button"
          data-action="add"
          data-id="${escaparHTML(p.id)}"
          aria-label="Adicionar uma grade de ${escaparHTML(p.name)} à sacola"
          ${stock < 1 ? 'disabled' : ''}
          >${montarIcone('plus')}</button
        ></div
      ><p class="product-sold"
        >${montarIcone('bag')}
        ${stock < 1
          ? 'Indisponível no momento'
          : p.real ? `${stock} grades disponíveis` : `${obterEstado().sold[p.id] || 0} grades vendidas · exemplo`}</p
      ></article
    >`;
  }
  /** Troca só imagem/legenda, preservando foco, rolagem, favoritos e sacola. */
  function trocarFoto(botao) {
    const produto = LuaKids.utilitarios.encontrarProduto(botao.dataset.id);
    const passo = Number(botao.dataset.step);
    if (!produto || ![-1, 1].includes(passo)) return;
    const fotos = obterFotos(produto);
    if (fotos.length < 2) return;
    const atual = Math.min(fotosSelecionadas.get(produto.id) || 0, fotos.length - 1);
    const indice = (atual + passo + fotos.length) % fotos.length;
    fotosSelecionadas.set(produto.id, indice);
    // O mesmo modelo pode aparecer no carrossel e na grade da página inicial.
    document.querySelectorAll('.product-card').forEach(cartao => {
      if (cartao.dataset.produto !== produto.id) return;
      const imagem = cartao.querySelector('.product-photo > a > img');
      const contador = cartao.querySelector('[data-foto-atual]');
      if (imagem) { imagem.src = caminhoImagem(fotos[indice].image); imagem.alt = fotos[indice].alt || produto.name; }
      if (contador) contador.textContent = String(indice + 1);
    });
  }
  LuaKids.cartaoProduto = { montarCartaoProduto, trocarFoto };
})();
