/** Celular + senha; código somente para confirmar cadastro ou recuperar acesso. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML } = LuaKids.utilitarios;
  const { montarCampo, montarCaminho, montarEstadoVazio } = LuaKids.componentes;
  const autenticacao = LuaKids.autenticacao;
  let ocupada = false;
  let modo = 'entrar';
  const campoCelular = () => montarCampo('celular', autenticacao.ambiente === 'online' ? 'Celular com DDD' : 'Celular com código do país', {
    attrs: 'type="tel" inputmode="tel" maxlength="22"', autocomplete: 'tel',
    placeholder: autenticacao.ambiente === 'online' ? '(81) 99999-9999' : '+12025550101' });
  const campoSenha = (nome, titulo, nova = false) => montarCampo(nome, titulo, {
    attrs: `type="password" maxlength="64"${nova ? ' minlength="10"' : ''}`,
    autocomplete: nova ? 'new-password' : 'current-password',
    hint: nova && nome === 'senha' ? 'De 10 a 64 caracteres, incluindo letras e números. Prefira uma senha exclusiva.' : '',
  });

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
    const pendente = autenticacao.obterSenhaPendente();
    let conteudo;
    if (conta.carregando) conteudo = '<p role="status">Recuperando sua conta…</p>';
    else if (pendente) conteudo = `<p>Celular confirmado: <strong>${escaparHTML(pendente.telefone)}</strong>.</p>
      <form id="formulario-senha" class="acesso-formulario">
        ${campoSenha('senha', pendente.finalidade === 'recuperacao' ? 'Nova senha' : 'Crie sua senha', true)}
        ${campoSenha('confirmacao', 'Repita a senha', true)}
        <button class="button" type="submit">Salvar senha e continuar</button>
      </form><div class="acesso-acoes"><button type="button" class="text-link" data-action="conta-sair">Cancelar e sair</button></div>`;
    else if (conta.id) conteudo = montarFormularioPerfil();
    else conteudo = `${conta.erro ? `<p role="alert">${escaparHTML(conta.erro)}</p><button class="button secondary" data-action="acesso-recuperar">Tentar recuperar conta</button>` : ''}
      ${desafio.telefone ? `<p>Código para <strong>${escaparHTML(desafio.telefone)}</strong></p>
        <form id="formulario-codigo" class="acesso-formulario">
          ${montarCampo('codigo', 'Código de seis dígitos', { attrs: 'inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6"', autocomplete: 'one-time-code' })}
          <button class="button" type="submit">Confirmar celular</button>
        </form>${LuaKids.captcha.montar()}<div class="acesso-acoes"><button type="button" class="button secondary" data-action="acesso-reenviar">Reenviar código</button>
        <button type="button" class="text-link" data-action="acesso-trocar">Usar outro número</button></div>` :
        modo === 'entrar' ? `<form id="formulario-login" class="acesso-formulario">
          ${campoCelular()}${campoSenha('senha', 'Sua senha')}${LuaKids.captcha.montar()}
          <button class="button" type="submit">Entrar</button></form>
          <div class="acesso-acoes"><button type="button" class="text-link" data-action="acesso-modo" data-modo="cadastro">Criar conta</button>
          <button type="button" class="text-link" data-action="acesso-modo" data-modo="recuperacao">Esqueci minha senha</button></div>` :
        `<p>${modo === 'recuperacao' ? 'Confirme seu celular com um código para escolher uma nova senha.' : 'Primeiro confirme seu celular com um código. Depois você criará sua senha.'}</p>
          <form id="formulario-celular" class="acesso-formulario">
          ${campoCelular()}${LuaKids.captcha.montar()}
          <button class="button" type="submit">Receber código</button></form>
          <div class="acesso-acoes"><button type="button" class="text-link" data-action="acesso-modo" data-modo="entrar">Voltar para entrar com senha</button></div>`}`;
    return `<div class="container bottom-space"><div class="page-heading">${montarCaminho([['Minha conta']])}
      <h1>${conta.id ? 'Minha conta' : 'Que bom ter você por aqui.'}</h1>
      <p>${pendente ? 'Escolha a senha que usará nos próximos acessos.' : conta.id ? 'Confira seu nome e o celular confirmado.' : 'Entre com seu celular e senha. Sem SMS a cada acesso.'}</p></div>
      <section class="panel-card painel-acesso" aria-label="Acesso à conta">
        ${autenticacao.ambiente === 'online' ? '<p class="notice">Confirme seu celular com o código recebido por SMS para criar ou recuperar sua senha. Nos próximos acessos, use celular e senha.</p>' :
          '<p class="notice">Teste local, sem envio de SMS. No primeiro acesso, clique em Criar conta e confirme com o código de teste para escolher sua senha. Clientes: +12025550101 / 246810 ou +12025550102 / 135790. Administração: +12025550103 / 112233. Use apenas dados fictícios.</p>'}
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
      if (formulario.id === 'formulario-login') {
        try {
          await autenticacao.entrarComSenha(valores.celular, valores.senha, LuaKids.captcha.obterToken());
          modo = 'entrar';
          LuaKids.navegacao.navegar(destinoDeRetorno());
        } finally { LuaKids.captcha.reiniciar(); formulario.querySelector('[name="senha"]').value = ''; }
      } else if (formulario.id === 'formulario-celular') {
        try { await autenticacao.solicitarCodigo(valores.celular, {
          finalidade: modo === 'recuperacao' ? 'recuperacao' : 'cadastro', captchaToken: LuaKids.captcha.obterToken(),
        }); } finally { LuaKids.captcha.reiniciar(); }
        LuaKids.navegacao.renderizarPagina(false);
        document.querySelector('[name="codigo"]')?.focus();
      } else if (formulario.id === 'formulario-codigo') {
        await autenticacao.confirmarCodigo(valores.codigo, { definirSenha: true });
        LuaKids.navegacao.renderizarPagina(false);
        document.querySelector('[name="senha"]')?.focus();
      } else if (formulario.id === 'formulario-senha') {
        try {
          await autenticacao.definirSenha(valores.senha, valores.confirmacao);
          modo = 'entrar';
          LuaKids.navegacao.navegar(destinoDeRetorno());
          LuaKids.avisos.mostrarAviso('Senha salva. Nos próximos acessos, entre com celular e senha.');
        } finally { formulario.querySelectorAll('input[type="password"]').forEach(campo => { campo.value = ''; }); }
      } else {
        await autenticacao.salvarNome(valores.nome);
        LuaKids.avisos.mostrarAviso('Nome salvo na sua conta.');
      }
    });
  }

  function reenviar() {
    return executar(async () => {
      const desafio = autenticacao.obterDesafio();
      try { await autenticacao.solicitarCodigo(desafio.telefone, {
        finalidade: desafio.finalidade || 'cadastro', captchaToken: LuaKids.captcha.obterToken(),
      }); } finally { LuaKids.captcha.reiniciar(); }
      LuaKids.avisos.mostrarAviso('Código solicitado novamente.');
    });
  }

  function mudarModo(novoModo) {
    if (ocupada || !['entrar', 'cadastro', 'recuperacao'].includes(novoModo)) return;
    modo = novoModo;
    autenticacao.trocarNumero();
    LuaKids.navegacao.renderizarPagina(false);
    document.querySelector('[name="celular"]')?.focus();
  }

  setInterval(atualizarReenvio, 1000);
  LuaKids.acesso = { montarAcesso, montarConvite, enviarFormulario, reenviar, atualizarReenvio, mudarModo };
})();
