/** Endereço único: Supabase no modo autenticado local e armazenamento na demonstração. */
(() => {
  'use strict';
  const { obterEstado } = window.LuaKids.armazenamento;
  const { montarCaminho, montarCampo } = window.LuaKids.componentes;
  const { chavePerfil, UFS } = window.LuaKids.contas;
  const enviosPendentes = new Set();

  /** Usa a conta salva, sem inferir o endereço a partir de pedidos anteriores. */
  function montarEnderecoConta() {
    const autenticacao = window.LuaKids.autenticacao;
    const conta = autenticacao.ativa ? autenticacao.obterConta() : null;
    if (conta && !conta.id)
      return window.LuaKids.acesso.montarConvite('endereco');
    const estado = obterEstado();
    const anterior = document.querySelector('#formulario-endereco');
    const preservar = conta && anterior?.dataset.conta === conta.id && anterior.dataset.sujo === 'true';
    const endereco = preservar ? Object.fromEntries(new FormData(anterior)) :
      (conta ? conta.endereco || {} : estado.addressesByCustomer[chavePerfil()] || {});
    const ocupado = conta && enviosPendentes.has(conta.id);
    return `<div class="container bottom-space"><div class="page-heading">${montarCaminho([['Minha conta', '#/conta'], ['Meu endereço']])}<h1>Meu endereço</h1><p>Salve seu endereço para preencher os próximos pedidos.${conta ? '' : ' Nesta prévia, ele fica somente neste navegador.'}</p></div><form id="formulario-endereco" class="panel-card formulario-endereco" data-conta="${conta?.id || ''}" data-sujo="${preservar ? 'true' : 'false'}" ${ocupado ? 'inert aria-busy="true"' : ''}><p class="notice">${conta ? 'Conta de teste' : 'Perfil de demonstração'}: ${window.LuaKids.utilitarios.escaparHTML(conta ? conta.nome || 'Cliente' : estado.profile.name || 'Visitante')}. Use dados fictícios.</p>${conta?.erroEndereco ? `<p class="notice">${window.LuaKids.utilitarios.escaparHTML(conta.erroEndereco)} <button type="button" class="text-link" data-action="acesso-recuperar">Tentar novamente</button></p>` : ''}<div class="form-grid">${[
      ['cep', 'CEP', 'inputmode="numeric" maxlength="9" pattern="[0-9]{5}-?[0-9]{3}"'],
      ['city', 'Cidade', 'maxlength="100"'],
    ]
      .map(([nome, rotulo, attrs]) =>
        montarCampo(nome, rotulo, { value: endereco[nome], attrs }),
      )
      .join(
        '',
      )}<label class="field"><span>Estado</span><select name="uf" required><option value="">Selecione</option>${UFS.map((uf) => `<option ${endereco.uf === uf ? 'selected' : ''}>${uf}</option>`).join('')}</select></label>${[
      ['neighborhood', 'Bairro'],
      ['street', 'Rua / avenida'],
      ['number', 'Número'],
      ['complement', 'Complemento'],
    ]
      .map(([nome, rotulo]) =>
        montarCampo(nome, rotulo, {
          value: endereco[nome],
          optional: nome === 'complement',
          full: nome === 'street',
          attrs: `maxlength="${nome === 'number' ? 20 : 160}"`,
        }),
      )
      .join(
        '',
      )}</div><div class="acoes-endereco"><button class="button" type="submit" ${ocupado ? 'disabled' : ''}>Salvar endereço</button><a class="button secondary" href="#/conta">Voltar para minha conta</a></div><p class="small-print">Alterações aqui serão usadas nas próximas compras. Endereços de pedidos anteriores permanecem como foram registrados.</p></form></div>`;
  }

  async function enviarFormulario(formulario) {
    const LuaKids = window.LuaKids;
    if (!formulario.reportValidity()) return;
    const valores = Object.fromEntries(new FormData(formulario));
    if (!LuaKids.autenticacao.ativa) {
      LuaKids.contas.salvarEndereco(valores);
      LuaKids.avisos.mostrarAviso('Endereço salvo para este perfil demonstrativo.');
      return;
    }
    const id = LuaKids.autenticacao.obterConta().id;
    if (enviosPendentes.has(id)) return;
    enviosPendentes.add(id);
    formulario.inert = true;
    formulario.setAttribute('aria-busy', 'true');
    formulario.querySelector('[type=submit]').disabled = true;
    let salvou = false;
    try {
      await LuaKids.autenticacao.salvarEndereco(valores);
      if (LuaKids.autenticacao.obterConta().id !== id) return;
      const atual = document.querySelector('#formulario-endereco');
      if (atual?.dataset.conta === id) atual.dataset.sujo = 'false';
      salvou = true;
      LuaKids.avisos.mostrarAviso('Endereço salvo na sua conta.');
    } catch (erro) {
      if (LuaKids.autenticacao.obterConta().id === id) LuaKids.avisos.mostrarAviso(erro.message, true);
    } finally {
      enviosPendentes.delete(id);
      const atual = document.querySelector('#formulario-endereco');
      if (atual?.dataset.conta === id) {
        atual.inert = false;
        atual.removeAttribute('aria-busy');
        atual.querySelector('[type=submit]').disabled = false;
        if (salvou) LuaKids.navegacao.renderizarPagina(false);
      }
    }
  }
  window.LuaKids.enderecoConta = { montarEnderecoConta, enviarFormulario };
})();
