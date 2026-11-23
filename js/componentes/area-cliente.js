/** Abas compartilhadas entre pedidos e favoritos; dados pessoais ficam em Minha conta. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;

  function montarAreaCliente(aba, conteudo) {
    const estado = LuaKids.armazenamento.obterEstado();
    const banco = LuaKids.pedidosConta?.ativo;
    const pedidos = banco ? LuaKids.pedidosConta.obterLista() : estado.orders.filter(p => p.customer.id === estado.profile.id);
    const atributos = destino => destino === aba ? 'class="chip active" aria-current="page"' : 'class="chip"';
    return `<section>
        <nav class="account-tabs" aria-label="Pedidos e favoritos">
          <a ${atributos('pedidos')} href="#/pedidos">Meus pedidos (${pedidos.length})</a>
          <a ${atributos('favoritos')} href="#/favoritos">Favoritos (${LuaKids.favoritos.obterIds().length})</a>
        </nav>${conteudo}
      </section>`;
  }

  LuaKids.areaCliente = { montarAreaCliente };
})();
