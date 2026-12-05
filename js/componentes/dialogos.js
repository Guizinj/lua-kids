/**
 * Diálogo HTML de confirmação/aviso, independente de window.confirm.
 * O navegador controla o foco modal; Voltar, Escape e o fundo nunca confirmam a ação.
 */
(() => {
  'use strict';
  const { escaparHTML } = window.LuaKids.utilitarios;
  let confirmarAcao = null;

  /** Fecha outros painéis antes de abrir um diálogo, evitando modais empilhados. */
  function fecharTodos() {
    confirmarAcao = null;
    document.querySelectorAll('dialog[open]').forEach((dialogo) => dialogo.close());
  }

  /**
   * Recebe texto controlado e uma ação opcional. O botão de confirmar só executa
   * uma vez, mesmo em toques repetidos; um erro é tratado pelo controlador de eventos.
   */
  function abrir({ titulo, texto, confirmar = 'Entendi', acao = null, perigo = false, pedirMotivo = false,
    rotuloMotivo = 'Motivo da correção', orientacaoMotivo = 'Obrigatório, até 500 caracteres. O motivo fica no histórico privado da loja.' }) {
    fecharTodos();
    const dialogo = document.querySelector('#dialogo-aviso');
    confirmarAcao = acao;
    dialogo.addEventListener('close', () => { if (!dialogo.open) confirmarAcao = null; }, { once: true });
    dialogo.innerHTML = `<h2 id="titulo-dialogo-aviso">${escaparHTML(titulo)}</h2><p>${escaparHTML(texto)}</p>${pedirMotivo ? `<label for="dialogo-motivo">${escaparHTML(rotuloMotivo)}</label><textarea id="dialogo-motivo" maxlength="500" required rows="3"></textarea><p class="small-print">${escaparHTML(orientacaoMotivo)}</p>` : ''}<div class="dialog-actions">${acao ? '<button class="button secondary" data-action="dialogo-voltar" autofocus>Voltar</button>' : ''}<button class="button ${perigo ? 'danger' : ''}" data-action="dialogo-confirmar" ${acao ? '' : 'autofocus'}>${escaparHTML(confirmar)}</button></div>`;
    dialogo.showModal();
  }

  /** Descarta a referência antes de chamar o serviço para não repetir movimentações. */
  function confirmar() {
    if (!document.querySelector('#dialogo-aviso').open) { confirmarAcao = null; return; }
    const motivo = document.querySelector('#dialogo-motivo');
    if (motivo) {
      motivo.setCustomValidity(motivo.value.trim() ? '' : 'Informe o motivo da correção.');
      if (!motivo.reportValidity()) return;
    }
    const acao = confirmarAcao;
    confirmarAcao = null;
    document.querySelector('#dialogo-aviso').close();
    if (acao) acao(motivo?.value.trim());
  }

  function voltar() {
    confirmarAcao = null;
    document.querySelector('#dialogo-aviso').close();
  }

  window.LuaKids.dialogos = { abrir, confirmar, voltar, fecharTodos };
})();
