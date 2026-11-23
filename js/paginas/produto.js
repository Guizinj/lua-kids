/**
 * Detalhe do produto. A quantidade selecionada representa grades completas.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { encontrarProduto, escaparHTML, formatarDinheiro, caminhoImagem } =
    LuaKids.utilitarios;
  const { listarProdutos } = LuaKids.utilitarios;
  const fotosSelecionadas = new Map();
  const { obterEstado } = LuaKids.armazenamento;
  const { montarCaminho, montarPaginaNaoEncontrada } = LuaKids.componentes;
  const { montarIcone } = LuaKids.icones;
  const { montarCartaoProduto } = LuaKids.cartaoProduto;

  /**
   * Busca o modelo solicitado e monta foto, composição, preço por grade e controles de
   * quantidade. A alteração da sacola acontece no serviço de sacola, não nesta montagem.
   */
  function montarPaginaProduto(id) {
    const p = encontrarProduto(id);
    if (!p) return montarPaginaNaoEncontrada();
    const stock = obterEstado().stock[id] || 0;
    const favorite = LuaKids.favoritos.obterIds().includes(id);
    const imagens = p.images || [{ image: p.image, alt: p.name + ' — foto ilustrativa' }];
    const indice = Math.min(fotosSelecionadas.get(id) || 0, Math.max(0, imagens.length - 1));
    const imagem = imagens[indice] || { image: '', alt: p.name };
    const relacionados = listarProdutos().filter(other => other.id !== id).slice(0, 3);
    return /* HTML */ `<div class="container"
      ><div class="page-heading">${montarCaminho([['Catálogo', '#/catalogo'], [p.name]])}</div
      ><section class="product-detail"
        ><div
          ><div class="detail-photo ${p.real ? 'foto-produto-real' : ''}"
            ><img
              id="foto-principal-produto"
              src="${caminhoImagem(imagem.image)}"
              alt="${escaparHTML(imagem.alt)}"
              width="800"
              height="1000"
            /><button
              class="icon-button favorite-button ${favorite ? 'selected' : ''}"
              data-action="favorite"
              data-id="${id}"
              ${LuaKids.favoritos.atributosBotao()}
              aria-label="${favorite ? 'Remover dos' : 'Adicionar aos'} favoritos"
              aria-pressed="${favorite}"
              >${montarIcone('heart')}</button
            ></div
          >${imagens.length > 1 ? `<div class="fotos-produto" role="group" aria-label="Fotos do produto">${imagens.map((foto, i) => `<button type="button" data-action="produto-foto" data-id="${id}" data-indice="${i}" aria-label="Ver foto ${i + 1} de ${escaparHTML(p.name)}" aria-pressed="${indice === i}"><img src="${caminhoImagem(foto.image)}" alt="${escaparHTML(foto.alt)}" width="70" height="80"></button>`).join('')}</div>` : ''}<p class="small-print"
            >${p.real ? 'Fotos do produto fornecidas pela loja. ' + (p.corUnica ? 'Modelo de cor única.' : 'As cores são enviadas de forma sortida.') : 'Imagem gerada para demonstração. O catálogo real e as fotos serão fornecidos pela loja.'}</p
          ></div
        ><div class="detail-copy"
          ><p class="eyebrow"
            >${escaparHTML(p.category)} ·
            ${escaparHTML(p.fabric)}${p.premium ? ' · Premium' : ''}</p
          ><h1>${escaparHTML(p.name)}</h1
          ><p class="description">${escaparHTML(p.description)}</p
          ><div class="product-price"
            ><strong>${formatarDinheiro(p.price)} <small>/ grade completa</small></strong></div
          ><p class="per-piece"
            >Equivalente a ${formatarDinheiro(Math.round(p.price / p.sizes.length))} ${p.tipoUnidade === 'conjunto' ? 'por conjunto completo' : 'por unidade do modelo'}.</p
          >${p.tipoUnidade === 'conjunto' ? `<p class="small-print">${p.pecasPorUnidade} peças por conjunto. Para o pedido mínimo, cada conjunto completo conta como 1 peça.</p>` : ''}<div class="grade-box"
            ><h3>O que vem na sua grade · ${LuaKids.utilitarios.formatarUnidadesModelo(p)}</h3
            ><div class="sizes"
              >${p.sizes
                .map(
                  (size) =>
                    `<div class="size-box">${escaparHTML(size)}<small>${p.tipoUnidade === 'conjunto' ? '1 conjunto' : '1 unidade'}</small></div>`,
                )
                .join('')}</div
            ><p
              >A grade é fechada: uma unidade de cada tamanho, sem alteração da composição.</p
            ></div
          >${LuaKids.cores.montarCores(p.colors, false, p.corUnica, p.id)}<p class="aviso-cores"
            >${LuaKids.cores.obterAvisoCores(p)}</p
          ><div class="notice rose"
            ><strong>Um detalhe importante:</strong> ${p.corUnica ? 'este modelo tem cor única, conforme a foto.' : 'as cores são sortidas e não podem ser escolhidas.'}${p.real ? '' : ' A foto é ilustrativa.'}</div
          ><div class="purchase-row"
            ><div class="quantity"
              ><button
                data-action="detail-quantity"
                data-step="-1"
                aria-label="Diminuir quantidade de grades"
                >−</button
              ><output id="detail-quantity" aria-live="polite">1</output
              ><button
                data-action="detail-quantity"
                data-step="1"
                aria-label="Aumentar quantidade de grades"
                >+</button
              ></div
            ><button
              class="button"
              data-action="add-detail"
              data-id="${id}"
              ${stock < 1 ? 'disabled' : ''}
              >${montarIcone('bag')} ${stock ? 'Adicionar à sacola' : 'Indisponível'}</button
            ></div
          ><p class="detail-info"
            >${montarIcone('box')} ${stock} grades disponíveis${p.real ? '.' : ' no estoque demonstrativo.'}</p
          ><p class="detail-info"
            >${montarIcone('shield')} Pedido mínimo: 10 peças, combinando grades completas.</p
          ><hr class="form-divider" /><h3>Detalhes que fazem a diferença</h3
          ><ul class="details-list"
            >${p.details.map((detail) => `<li>${escaparHTML(detail)}</li>`).join('')}</ul
          ><a class="text-link" href="#/como-comprar"
            >Saiba como funciona a compra ${montarIcone('arrow')}</a
          ></div
        ></section
      >${relacionados.length ? `<section class="section" style="border-top:1px solid var(--line)"
        ><div class="section-heading"
          ><div
            ><h2>Para completar a sua seleção.</h2><p>Mais delicadeza para a sua loja.</p></div
          ></div
        ><div class="product-grid"
          >${relacionados.map(montarCartaoProduto).join('')}</div
        ></section
      >` : ''}</div
    >`;
  }
  function selecionarFoto(id, indice) {
    const produto = encontrarProduto(id);
    const foto = produto?.images?.[indice];
    const principal = document.querySelector('#foto-principal-produto');
    if (!foto || !principal || LuaKids.navegacao.lerRota().parts[1] !== id) return;
    principal.src = caminhoImagem(foto.image);
    principal.alt = foto.alt;
    fotosSelecionadas.set(id, indice);
    document.querySelectorAll('[data-action=produto-foto]').forEach(botao =>
      botao.setAttribute('aria-pressed', String(Number(botao.dataset.indice) === indice)));
  }
  LuaKids.produto = { montarPaginaProduto, selecionarFoto };
})();
