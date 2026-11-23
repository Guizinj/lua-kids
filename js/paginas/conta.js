/** Minha conta reúne os dados pessoais; a escolha de perfis pertence somente à demonstração. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML } = LuaKids.utilitarios;
  const { montarCaminho } = LuaKids.componentes;
  const { montarIcone } = LuaKids.icones;

  function montarMinhaConta() {
    // O acesso real conserva a edição de nome e a sessão existentes, sem criar outro cadastro.
    if (LuaKids.autenticacao.ativa) return LuaKids.acesso.montarAcesso();
    const perfil = LuaKids.armazenamento.obterEstado().profile;
    return `<div class="container bottom-space"><div class="page-heading">
      ${montarCaminho([['Minha conta']])}<h1>Minha conta</h1><p>Confira seus dados e acesse seu endereço.</p>
      </div><section class="account-sidebar painel-minha-conta" aria-label="Dados da conta demonstrativa">
        <div class="avatar">${escaparHTML(perfil.name?.charAt(0) || 'L')}</div>
        <h2>${escaparHTML(perfil.name || 'Visitante')}</h2><p>${escaparHTML(perfil.phone || '')}</p>
        <div class="notice">${perfil.id
          ? 'Este é um perfil de demonstração, sem autenticação. Use apenas dados fictícios.'
          : 'Esta é uma demonstração sem login. Escolha um perfil abaixo para consultar seus pedidos de teste.'}</div>
        <a class="button secondary full atalho-endereco" href="#/endereco">${montarIcone('location')}<span>Meu endereço</span>${montarIcone('arrow')}</a>
        <label class="field"><span>Simular outro cliente</span><select id="demo-profile">
          ${!perfil.id ? '<option value="" disabled selected>Escolha um cliente de demonstração</option>' : ''}
          ${LuaKids.pedidos.listarClientes().map(c => `<option value="${escaparHTML(c.id)}" ${perfil.id === c.id ? 'selected' : ''}>${escaparHTML(c.name)}</option>`).join('')}
        </select></label>
        <div class="acesso-acoes"><a class="text-link" href="#/pedidos">Meus pedidos</a>
          ${perfil.id ? '<button type="button" class="text-link" data-action="conta-sair">Sair do perfil</button>' : ''}
        </div>
      </section></div>`;
  }

  LuaKids.contaCliente = { montarMinhaConta };
})();
