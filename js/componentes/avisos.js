/**
 * Mensagens breves de sucesso/erro, sem interpretar o texto como HTML.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { selecionar } = LuaKids.utilitarios;

  let temporizadorAviso;
  let animacaoAviso;
  /**
   * Mostra uma mensagem acessível; erro recebe mais tempo de leitura.
   */
  function mostrarAviso(mensagem, erro = false) {
    const aviso = selecionar('#toast');
    aviso.textContent = mensagem;
    aviso.className = 'toast visible' + (erro ? ' error' : '');
    // Cada ação reinicia a entrada do mesmo aviso, mesmo com texto igual e ainda visível.
    animacaoAviso?.cancel();
    if (aviso.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animacaoAviso = aviso.animate([
        { opacity: 0, transform: 'translate(-50%, 12px) scale(.98)' },
        { opacity: 1, transform: 'translate(-50%, 0) scale(1)' },
      ], { duration: 240, easing: 'ease-out' });
    }
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => aviso.classList.remove('visible'), erro ? 6500 : 3400);
  }
  LuaKids.avisos = { mostrarAviso };
})();
