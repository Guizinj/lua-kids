/** A loja só exibe conteúdo em sua própria janela. Complementa os cabeçalhos HTTP. */
(() => {
  'use strict';
  if (window.self === window.top) {
    document.documentElement.removeAttribute('hidden');
    return;
  }
  // O HTML já nasce oculto: bloquear este script também mantém a página fechada.
  document.documentElement.setAttribute('hidden', '');
  window.stop();
})();
