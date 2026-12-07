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
  let gestosRegistrados = false;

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
            ${imagens.length > 1 ? `data-galeria-produto="${escaparHTML(id)}" data-indice="${indice}"` : ''}
            ><img
              id="foto-principal-produto"
              src="${caminhoImagem(imagem.image)}"
              alt="${escaparHTML(imagem.alt)}"
              width="800"
              height="1000"
              draggable="false"
            /><button
              class="icon-button favorite-button ${favorite ? 'selected' : ''}"
              data-action="favorite"
              data-id="${escaparHTML(id)}"
              ${LuaKids.favoritos.atributosBotao()}
              aria-label="${favorite ? 'Remover dos' : 'Adicionar aos'} favoritos"
              aria-pressed="${favorite}"
              >${montarIcone('heart')}</button
            >${imagens.length > 1 ? `<span class="contador-fotos-detalhe" role="status" aria-live="polite" aria-atomic="true"><span class="orientacao-gesto-fotos" aria-hidden="true">Deslize para ver mais</span><span data-contador-fotos aria-label="Foto ${indice + 1} de ${imagens.length}">${indice + 1} / ${imagens.length}</span></span>` : ''}</div
          >${imagens.length > 1 ? `<div class="fotos-produto" role="group" aria-label="Fotos do produto">${imagens.map((foto, i) => `<button type="button" data-action="produto-foto" data-id="${escaparHTML(id)}" data-indice="${i}" aria-label="Ver foto ${i + 1} de ${escaparHTML(p.name)}" aria-pressed="${indice === i}"><img src="${caminhoImagem(foto.image)}" alt="${escaparHTML(foto.alt)}" width="70" height="80"></button>`).join('')}</div>` : ''}<p class="small-print"
            >${p.real ? (p.corUnica ? 'Modelo de cor única, conforme a foto.' : 'As cores são enviadas de forma sortida, conforme a disponibilidade.') : 'Imagem gerada para demonstração. O catálogo real e as fotos serão fornecidos pela loja.'}</p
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
            ><strong>Cores:</strong> ${p.corUnica ? 'este modelo tem cor única, conforme a foto.' : 'as cores são sortidas e não podem ser escolhidas.'}${p.real ? '' : ' A foto é ilustrativa.'}</div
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
              data-id="${escaparHTML(id)}"
              ${stock < 1 ? 'disabled' : ''}
              >${montarIcone('bag')} ${stock ? 'Adicionar à sacola' : 'Indisponível'}</button
            ></div
          ><p class="detail-info"
            >${montarIcone('box')} ${stock} grades disponíveis${p.real ? '.' : ' no estoque demonstrativo.'}</p
          ><p class="detail-info"
            >${montarIcone('shield')} Pedido mínimo: 10 peças, combinando grades completas.</p
          ><hr class="form-divider" /><h3>Informações do produto</h3
          ><ul class="details-list"
            >${p.details.map((detail) => `<li>${escaparHTML(detail)}</li>`).join('')}</ul
          ><a class="text-link" href="#/como-comprar"
            >Saiba como funciona a compra ${montarIcone('arrow')}</a
          ></div
        ></section
      >${relacionados.length ? `<section class="section modelos-relacionados"
        ><div class="section-heading"
          ><div
            ><h2>Outros modelos</h2><p>Confira mais opções em grades completas.</p></div
          ></div
        ><div class="product-grid"
          >${relacionados.map(montarCartaoProduto).join('')}</div
        ></section
      >` : ''}</div
    >`;
  }
  function selecionarFoto(id, indice, direcao = 0) {
    const produto = encontrarProduto(id);
    const foto = produto?.images?.[indice];
    const principal = document.querySelector('#foto-principal-produto');
    if (!foto || !principal || LuaKids.navegacao.lerRota().parts[1] !== id) return;
    principal.src = caminhoImagem(foto.image);
    principal.alt = foto.alt;
    fotosSelecionadas.set(id, indice);
    const galeria = principal.closest('[data-galeria-produto]');
    if (galeria) {
      galeria.dataset.indice = String(indice);
      const contador = galeria.querySelector('[data-contador-fotos]');
      contador.textContent = `${indice + 1} / ${produto.images.length}`;
      contador.setAttribute('aria-label', `Foto ${indice + 1} de ${produto.images.length}`);
    }
    document.querySelectorAll('[data-action=produto-foto]').forEach(botao =>
      botao.setAttribute('aria-pressed', String(Number(botao.dataset.indice) === indice)));
    if (direcao && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      principal.getAnimations().forEach(animacao => animacao.cancel());
      principal.animate([
        { opacity: .6, transform: `translateX(${direcao * 16}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ], { duration: 180, easing: 'ease-out' });
    }
  }

  /** Só o arraste horizontal troca fotos; rolagem vertical e zoom ficam com o navegador. */
  function registrarGestos() {
    if (gestosRegistrados) return;
    gestosRegistrados = true;
    let gesto;
    function encerrar() {
      if (!gesto) return;
      const anterior = gesto;
      gesto = undefined;
      anterior.imagem.style.transform = '';
      if (anterior.galeria.hasPointerCapture(anterior.ponteiro))
        anterior.galeria.releasePointerCapture(anterior.ponteiro);
    }
    document.addEventListener('pointerdown', evento => {
      // Um segundo dedo abandona o gesto e permite o zoom por pinça.
      if (!evento.isPrimary) { encerrar(); return; }
      encerrar();
      if (evento.button !== 0 || evento.target.closest('button, a')) return;
      const galeria = evento.target.closest('[data-galeria-produto]');
      if (!galeria) return;
      gesto = { galeria, imagem: galeria.querySelector('#foto-principal-produto'),
        ponteiro: evento.pointerId, x: evento.clientX, y: evento.clientY,
        indice: Number(galeria.dataset.indice), eixo: '' };
      galeria.setPointerCapture(evento.pointerId);
    }, { passive: true });
    document.addEventListener('pointermove', evento => {
      if (!gesto || evento.pointerId !== gesto.ponteiro) return;
      const dx = evento.clientX - gesto.x, dy = evento.clientY - gesto.y;
      if (!gesto.eixo && Math.max(Math.abs(dx), Math.abs(dy)) >= 10)
        gesto.eixo = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'horizontal' : 'vertical';
      if (gesto.eixo === 'horizontal' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        gesto.imagem.style.transform = `translateX(${Math.max(-20, Math.min(20, dx * .12))}px)`;
    }, { passive: true });
    document.addEventListener('pointerup', evento => {
      if (!gesto || evento.pointerId !== gesto.ponteiro) return;
      const anterior = gesto, dx = evento.clientX - anterior.x, dy = evento.clientY - anterior.y;
      encerrar();
      const id = anterior.galeria.dataset.galeriaProduto;
      const imagens = encontrarProduto(id)?.images;
      if (!anterior.galeria.isConnected || anterior.eixo !== 'horizontal' ||
          anterior.indice !== Number(anterior.galeria.dataset.indice) || !imagens?.length ||
          Math.abs(dx) < Math.max(40, Math.min(80, anterior.galeria.clientWidth * .12)) ||
          Math.abs(dx) <= Math.abs(dy) * 1.3) return;
      const passo = dx < 0 ? 1 : -1;
      selecionarFoto(id, (anterior.indice + passo + imagens.length) % imagens.length, passo);
    }, { passive: true });
    document.addEventListener('pointercancel', encerrar, { passive: true });
    document.addEventListener('lostpointercapture', evento => {
      if (gesto?.ponteiro === evento.pointerId) encerrar();
    });
    window.addEventListener('hashchange', encerrar);
    window.addEventListener('blur', encerrar);
  }
  LuaKids.produto = { montarPaginaProduto, selecionarFoto, registrarGestos };
})();
