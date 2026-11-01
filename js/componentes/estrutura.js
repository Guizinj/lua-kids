/**
 * Cabeçalho e rodapé. Atualizar seus contadores não reconstrói as telas.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { selecionar, escaparHTML } = LuaKids.utilitarios;
  const { obterEstado } = LuaKids.armazenamento;
  const { calcularTotaisSacola } = LuaKids.sacola;
  const { montarMarca } = LuaKids.componentes;
  const { montarIcone } = LuaKids.icones;
  const { WHATSAPP_LOJA } = LuaKids.configuracao;

  /** A caixinha usa links e botão comuns, com abertura nativa por clique ou teclado. */
  function montarOpcoesConta() {
    const perfil = obterEstado().profile;
    return `<details class="conta-cabecalho" id="conta-cabecalho">
      <summary class="header-account" aria-label="Opções da minha conta" aria-controls="opcoes-conta" aria-expanded="false">
        ${montarIcone('user')}<span><small>Área demonstrativa</small>${perfil.id ? 'Minha conta' : 'Visitante'}</span>
      </summary>
      <nav class="opcoes-conta" id="opcoes-conta" aria-label="Opções da conta">
        <p class="identificacao-conta"><strong>${escaparHTML(perfil.name || 'Visitante')}</strong><small>${perfil.id ? 'Perfil de demonstração' : 'Escolha um perfil em Meus pedidos'}</small></p>
        <a href="#/pedidos" data-nav="pedidos">${montarIcone('bag')}<span>Meus pedidos</span></a>
        ${perfil.id ? `<button type="button" data-action="conta-sair">${montarIcone('logout')}<span>Sair</span></button>` : ''}
      </nav>
    </details>`;
  }

  /** Fechar com Escape devolve o foco ao ícone; navegar ou clicar fora preserva o destino. */
  function fecharMenuConta(devolverFoco = false) {
    const conta = selecionar('#conta-cabecalho');
    if (!conta?.open) return;
    conta.open = false;
    const botao = conta.querySelector('summary');
    botao.setAttribute('aria-expanded', 'false');
    if (devolverFoco) botao.focus({ preventScroll: true });
  }

  /**
   * Atualiza a marca, a busca e os contadores de sacola/favoritos. Pode ser chamado após
   * mudar a sacola sem reconstruir a página inteira.
   */
  function renderizarCabecalho() {
    const flutuante = selecionar('#whatsapp-flutuante');
    flutuante.href = 'https://wa.me/' + WHATSAPP_LOJA;
    flutuante.innerHTML = montarIcone('chat');
    const count = calcularTotaisSacola().grades;
    selecionar('#header').innerHTML =
      `<div class="container header-main"><button class="icon-button botao-menu" data-action="menu-abrir" aria-label="Abrir menu de categorias" aria-controls="menu-lateral" aria-expanded="false">${montarIcone('menu')}</button>${montarMarca()}
    <form class="header-search" id="header-search" role="search"><label class="visually-hidden" for="search">O que você procura?</label><input type="search" id="search" name="q" placeholder="Buscar produtos ou tecidos" autocomplete="off"><button class="icon-button" type="submit" aria-label="Buscar produtos">${montarIcone('search')}</button></form>
    <div class="header-actions"><a class="icon-button" href="#/favoritos" aria-label="Favoritos">${montarIcone('heart')}${obterEstado().favorites.length ? `<span class="count-badge">${obterEstado().favorites.length}</span>` : ''}</a>${montarOpcoesConta()}<button class="icon-button" data-action="cart-open" aria-label="Abrir sacola, ${count} grades">${montarIcone('bag')}<span class="count-badge">${count}</span></button></div>
    </div><nav class="container header-nav" aria-label="Navegação principal"><a href="#/" data-nav="inicio">Início</a><a href="#/catalogo" data-nav="catalogo">Catálogo</a><a href="#/como-comprar" data-nav="como-comprar">Como comprar</a></nav>`;
  }

  /**
   * Monta os links de navegação e atendimento e a ação de reiniciar somente a demonstração.
   * Nenhuma mensagem é enviada automaticamente.
   */
  function renderizarRodape() {
    selecionar('#footer').innerHTML =
      `<div class="container"><div class="footer-grid"><div>${montarMarca()}<p>Moda infantil com delicadeza em cada detalhe. Uma seleção para encantar os pequenos e completar a sua loja.</p></div><div><p class="footer-title">A sua próxima compra</p><div class="footer-links"><a href="#/catalogo">Explorar o catálogo</a><a href="#/como-comprar">Como funcionam as grades</a><a href="#/pedidos">Acompanhar meus pedidos</a><a href="#/favoritos">Meus favoritos</a></div></div><div><p class="footer-title">Vamos conversar?</p><div class="footer-links"><a href="https://wa.me/${WHATSAPP_LOJA}" target="_blank" rel="noopener noreferrer">WhatsApp · (81) 98116-4812</a><span>Caruaru · Pernambuco</span><span>Entrega grátis em Caruaru/PE</span><a href="#/painel">Painel de acompanhamento · demo</a></div></div></div><div class="footer-bottom"><span>Lua Kids © ${new Date().getFullYear()} · Prévia com conteúdo ilustrativo</span><span>Dados salvos somente neste navegador · <button type="button" data-action="reset">Reiniciar demonstração</button></span></div></div>`;
  }
  LuaKids.estrutura = { renderizarCabecalho, renderizarRodape, fecharMenuConta };
})();
