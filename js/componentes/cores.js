/** Cores informativas, compartilhadas entre cartões, sacola e histórico da compra. */
(() => {
  'use strict';
  const { escaparHTML, normalizarTexto } = window.LuaKids.utilitarios;
  // Referências visuais para nomes sem código no catálogo real.
  // Códigos explícitos continuam prevalecendo nas amostras de uma cor.
  const CORES_REFERENCIA = Object.freeze({
    verde: '#0b6040',
    vermelho: '#c91f37',
    'vermelho cereja': '#b41636',
    off: '#ebdbc2',
    amarelo: '#f1d96a',
    branco: '#ffffff',
    areia: '#d4c3a7',
    rose: '#d9a4aa',
    creme: '#eee4d3',
    azul: '#9fbac9',
  });
  // Combinação solicitada para este modelo. Outros modelos de cor única não a herdam.
  const AMOSTRAS_POR_MODELO = Object.freeze({
    'conjunto-cereja': Object.freeze({
      unica: Object.freeze([CORES_REFERENCIA.off, CORES_REFERENCIA['vermelho cereja']]),
    }),
  });
  const AVISO_CORES =
    'As cores são sortidas e podem ser substituídas conforme a disponibilidade. Não há escolha individual.';

  /** A informação acompanha o item/snapshot; uma única foto não implica cor única. */
  function obterAvisoCores(item, compacto = false) {
    if (item.corUnica === true) return 'Modelo de cor única, conforme a foto.';
    return compacto ? 'Cores sortidas; podem variar conforme disponibilidade.' : AVISO_CORES;
  }

  /**
   * Não são botões de seleção: cada amostra tem nome legível e uma cor CSS validada.
   * Pedidos antigos sem a informação não recebem cores atuais do catálogo.
   */
  function montarCores(cores, compacto = false, corUnica = false, idModelo = '') {
    if (!Array.isArray(cores) || !cores.length) return '';
    return `<div class="cores-modelo ${compacto ? 'cores-compactas' : ''}"><span class="cores-rotulo">${corUnica ? 'Cor do modelo' : 'Cores do modelo'}</span><ul aria-label="${corUnica ? 'Cor única do modelo' : 'Cores do modelo, envio sortido'}">${cores
      .map((cor) => {
        const referencia = cor.hex || CORES_REFERENCIA[normalizarTexto(cor.name)];
        const hexadecimal = /^#[\da-f]{6}$/i.test(referencia) ? referencia : '';
        const metades = AMOSTRAS_POR_MODELO[idModelo]?.[normalizarTexto(cor.name)];
        const dividida = corUnica && Array.isArray(metades) && metades.length === 2 &&
          metades.every(codigo => /^#[\da-f]{6}$/i.test(codigo))
          ? metades : null;
        // Atributos SVG recebem exclusivamente hexadecimais validados, nunca CSS/URLs.
        const amostra = dividida
          ? `<rect width="10" height="20" fill="${dividida[0]}"/><rect x="10" width="10" height="20" fill="${dividida[1]}"/>`
          : hexadecimal ? `<rect width="20" height="20" fill="${hexadecimal}"/>` : '';
        return `<li title="${escaparHTML(cor.name)}">${amostra ? `<svg class="amostra-cor" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${amostra}</svg>` : ''}<span>${escaparHTML(cor.name)}</span></li>`;
      })
      .join('')}</ul></div>`;
  }

  /**
   * Reúne características sem consultar o catálogo em pedidos antigos.
   * A sacola e os resumos compactos omitem tamanhos aqui porque já os exibem fora dos detalhes.
   */
  function montarCaracteristicas(item, compacto = false, { mostrarTamanhos = true } = {}) {
    return `<div class="caracteristicas-item">${item.fabric ? `<p>Tecido: ${escaparHTML(item.fabric)}${item.premium ? ' · Premium' : ''}</p>` : ''}${item.tipoUnidade === 'conjunto' ? `<p>${escaparHTML(item.pecasPorUnidade)} peças por conjunto. Para o pedido mínimo, cada conjunto completo conta como 1 peça.</p>` : ''}${mostrarTamanhos ? `<p>Tamanhos: ${item.sizes.map(escaparHTML).join(' / ')} · 1 ${item.tipoUnidade === 'conjunto' ? 'conjunto' : 'unidade'} por tamanho</p>` : ''}${montarCores(item.colors, compacto, item.corUnica, item.productId || item.id)}${item.colors?.length ? `<p class="aviso-cores">${obterAvisoCores(item)}</p>` : ''}</div>`;
  }
  window.LuaKids.cores = { montarCores, montarCaracteristicas, obterAvisoCores, AVISO_CORES };
})();
