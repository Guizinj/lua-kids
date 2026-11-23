/** Acesso por celular/código e edição da ficha; usa os estilos existentes da loja. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML } = LuaKids.utilitarios;
  const { montarCampo, montarCaminho, montarEstadoVazio } = LuaKids.componentes;
  const autenticacao = LuaKids.autenticacao;
  let ocupada = false;

  function destinoDeRetorno() {
    const destino = LuaKids.navegacao.lerRota().params.get('voltar');
    return ['finalizar', 'pedidos', 'endereco', 'favoritos', 'conta'].includes(destino) ? destino : 'pedidos';
  }

  function montarConvite(destino = 'pedidos') {
    const conta = autenticacao.obterConta();
    return `<div class="container section">${montarEstadoVazio('user',
      conta.carregando ? 'Recuperando sua conta…' : 'Entre para continuar',
      conta.erro || 'Sua sacola continua guardada enquanto você entra.',
      conta.carregando ? '' : `<a class="button" href="#/entrar?voltar=${destino}">Entrar com celular</a>`)}</div>`;
  }

  function montarFormularioPerfil() {
    const conta = autenticacao.obterConta();
    return `<form id="formulario-perfil" class="acesso-formulario">
      <p><strong>Celular confirmado</strong><br>${escaparHTML(conta.telefone)}</p>
      ${montarCampo('nome', 'Como podemos chamar você?', { value: conta.nome,
        autocomplete: 'name', attrs: 'maxlength="120" minlength="1"' })}
      <button class="button" type="submit">Salvar nome</button>
      <div class="acesso-acoes"><a class="button secondary" href="#/endereco">Meu endereço</a>
        <button type="button" class="text-link" data-action="conta-sair">Sair da conta</button></div>
      <a class="text-link" href="#/${destinoDeRetorno()}">Continuar</a>
    </form>`;
  }

  function montarAcesso() {
    if (!autenticacao.ativa && LuaKids.catalogoDados.ambiente === 'online')
      return `<div class="container section">${montarEstadoVazio('user',
        'Login por celular em preparação',
        'Nesta apresentação, os pedidos e o painel são simulados neste navegador.',
        '<a class="button" href="#/catalogo">Explorar o catálogo</a>')}</div>`;
    if (!autenticacao.ativa) return `<div class="container section">${montarEstadoVazio('user',
      'Login disponível na etapa de teste local',
      'Esta prévia continua usando perfis demonstrativos.', '<a class="button" href="#/pedidos">Voltar</a>')}</div>`;
    const conta = autenticacao.obterConta();
    const desafio = autenticacao.obterDesafio();
    let conteudo;
    if (conta.carregando) conteudo = '<p role="status">Recuperando sua conta…</p>';
    else if (conta.id) conteudo = montarFormularioPerfil();
    else conteudo = `${conta.erro ? `<p role="alert">${escaparHTML(conta.erro)}</p><button class="button secondary" data-action="acesso-recuperar">Tentar recuperar conta</button>` : ''}
      ${desafio.telefone ? `<p>Código para <strong>${escaparHTML(desafio.telefone)}</strong></p>
        <form id="formulario-codigo" class="acesso-formulario">
          ${montarCampo('codigo', 'Código de seis dígitos', { attrs: 'inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6"', autocomplete: 'one-time-code' })}
          <button class="button" type="submit">Confirmar e entrar</button>
        </form><div class="acesso-acoes"><button type="button" class="button secondary" data-action="acesso-reenviar">Reenviar código</button>
        <button type="button" class="text-link" data-action="acesso-trocar">Usar outro número</button></div>` :
        `<form id="formulario-celular" class="acesso-formulario">
          ${montarCampo('celular', 'Celular com código do país', { attrs: 'type="tel" inputmode="tel" maxlength="22"', autocomplete: 'tel', placeholder: '+12025550101' })}
          <button class="button" type="submit">Receber código</button></form>`}`;
    return `<div class="container bottom-space"><div class="page-heading">${montarCaminho([['Minha conta']])}
      <h1>${conta.id ? 'Minha conta' : 'Que bom ter você por aqui.'}</h1>
      <p>${conta.id ? 'Confira seu nome e o celular confirmado.' : 'Entre com seu celular e um código, sem senha.'}</p></div>
      <section class="panel-card painel-acesso" aria-label="Acesso à conta">
        <p class="notice">Teste local, sem envio de SMS. Clientes: +12025550101 / 246810 ou +12025550102 / 135790. Administração: +12025550103 / 112233. Use apenas dados fictícios.</p>
        ${conta.somenteMemoria ? '<p class="notice">O navegador não permite salvar a sessão. Você precisará entrar novamente ao fechar esta página.</p>' : ''}
        <div id="acesso-mensagem" role="status" aria-live="polite"></div>${conteudo}
      </section></div>`;
  }

  function atualizarReenvio() {
    const botao = document.querySelector('[data-action="acesso-reenviar"]');
    if (!botao) return;
    const { reenviarEm } = autenticacao.obterDesafio();
    botao.disabled = ocupada || reenviarEm > 0;
    botao.textContent = reenviarEm ? `Reenviar em ${reenviarEm}s` : 'Reenviar código';
  }

  /** Mantém o erro ao lado do formulário sem apagar o celular digitado. */
  async function executar(acao) {
    if (ocupada) return;
    ocupada = true;
    const formularios = document.querySelectorAll('.painel-acesso input, .painel-acesso button');
    formularios.forEach(campo => { campo.disabled = true; });
    const mensagem = document.querySelector('#acesso-mensagem');
    if (mensagem) mensagem.textContent = '';
    try { await acao(); }
    catch (erro) {
      const destino = document.querySelector('#acesso-mensagem');
      if (destino) { destino.textContent = erro.message; destino.setAttribute('role', 'alert'); }
      else LuaKids.avisos.mostrarAviso(erro.message, true);
    } finally {
      ocupada = false;
      formularios.forEach(campo => { campo.disabled = false; });
      atualizarReenvio();
    }
  }

  function enviarFormulario(formulario) {
    if (!formulario.reportValidity()) return;
    const valores = Object.fromEntries(new FormData(formulario));
    return executar(async () => {
      if (formulario.id === 'formulario-celular') {
        await autenticacao.solicitarCodigo(valores.celular);
        LuaKids.navegacao.renderizarPagina(false);
        document.querySelector('[name="codigo"]')?.focus();
      } else if (formulario.id === 'formulario-codigo') {
        const destino = destinoDeRetorno();
        await autenticacao.confirmarCodigo(valores.codigo);
        LuaKids.navegacao.navegar(destino);
      } else {
        await autenticacao.salvarNome(valores.nome);
        LuaKids.avisos.mostrarAviso('Nome salvo na sua conta.');
      }
    });
  }

  function reenviar() {
    return executar(async () => {
      await autenticacao.solicitarCodigo(autenticacao.obterDesafio().telefone);
      LuaKids.avisos.mostrarAviso('Código solicitado novamente.');
    });
  }

  setInterval(atualizarReenvio, 1000);
  LuaKids.acesso = { montarAcesso, montarConvite, enviarFormulario, reenviar, atualizarReenvio };
})();
