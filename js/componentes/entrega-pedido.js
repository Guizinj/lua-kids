/** Formulário administrativo e consulta de entrega; dados oficiais passam pela operação do banco. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML } = LuaKids.utilitarios;
  const { montarCampo } = LuaKids.componentes;

  function montar(pedido, administrador) {
    const dados = LuaKids.despachos.obter(pedido);
    const tipos = LuaKids.despachos.tipos;
    const ocupado = pedido.real && (LuaKids.administracao.obterSituacao().ocupado || LuaKids.comprovantesConta?.obterSituacao().ocupado);
    const corpo = administrador ? `<form id="formulario-entrega-pedido" data-pedido="${escaparHTML(pedido.id)}" data-real="${pedido.real ? 'sim' : 'nao'}" data-versao="${escaparHTML(pedido.delivery.despacho?.versao || '')}">
      <fieldset class="campos-entrega" ${ocupado ? 'disabled' : ''}>
      <legend class="visually-hidden">Dados da entrega do pedido</legend>
      <label class="field"><span>Transporte escolhido</span><select name="tipo" ${dados.tipo === 'local' ? 'disabled' : ''}>
        ${Object.entries(tipos).filter(([tipo]) => dados.tipo === 'local' ? tipo === 'local' : tipo !== 'local')
          .map(([tipo, rotulo]) => `<option value="${tipo}" ${dados.tipo === tipo ? 'selected' : ''}>${rotulo}</option>`).join('')}
      </select><small>${dados.tipo === 'local' ? 'Entrega gratuita da loja em Caruaru/PE.' : 'Confirme com a cliente; o transporte é por conta dela.'}</small></label>
      ${montarCampo('nome', 'Responsável ou empresa', { optional: true, value: dados.nome, attrs: 'maxlength="120"' })}
      ${montarCampo('codigo', 'Código de rastreio', { optional: true, value: dados.codigo, attrs: 'maxlength="120"' })}
      ${montarCampo('link', 'Link de rastreamento', { optional: true, value: dados.link,
        attrs: 'type="url" maxlength="2048" inputmode="url"', placeholder: 'https://…' })}
      <label class="field"><span>Orientações para recebimento (opcional)</span><textarea name="orientacoes" rows="3" maxlength="1000">${escaparHTML(dados.orientacoes)}</textarea></label>
      <p class="small-print">Salve os dados antes de preparar o aviso. O site não consulta o transporte automaticamente.</p>
      <button class="button secondary" type="submit">Salvar dados de entrega</button>
      </fieldset>
      <p class="resultado-entrega" data-despacho-resultado role="status" aria-live="polite"></p>
    </form>` : `<dl class="dados-entrega">
      <div><dt>Transporte</dt><dd>${escaparHTML(tipos[dados.tipo])}</dd></div>
      ${dados.nome ? `<div><dt>Responsável ou empresa</dt><dd>${escaparHTML(dados.nome)}</dd></div>` : ''}
      ${dados.codigo ? `<div><dt>Código de rastreio</dt><dd>${escaparHTML(dados.codigo)}</dd></div>` : ''}
      ${dados.orientacoes ? `<div><dt>Orientações para recebimento</dt><dd>${escaparHTML(dados.orientacoes)}</dd></div>` : ''}
    </dl>${dados.link ? `<a class="button secondary" data-link-rastreamento href="${escaparHTML(dados.link)}" target="_blank" rel="noopener noreferrer">Acompanhar entrega ${LuaKids.icones.montarIcone('arrow')}</a>` : ''}
    ${!dados.nome && !dados.codigo && !dados.link && !dados.orientacoes
      ? `<p class="small-print">${dados.tipo === 'local' ? 'O horário da entrega será combinado com a loja.' : 'As informações de envio aparecerão aqui quando a loja registrar.'}</p>` : ''}`;
    return `<section class="panel-card entrega-pedido"><h2>Entrega e rastreamento</h2>${corpo}</section>`;
  }

  async function enviarFormulario(formulario) {
    const codigo = formulario.dataset.pedido, real = formulario.dataset.real === 'sim';
    const conta = real ? LuaKids.autenticacao.obterConta().id : '';
    const valores = Object.fromEntries(new FormData(formulario));
    const resultadoAtual = () => {
      const atual = document.querySelector('#formulario-entrega-pedido');
      return atual?.dataset.pedido === codigo && (!real || LuaKids.autenticacao.obterConta().id === conta)
        ? atual.querySelector('[data-despacho-resultado]') : null;
    };
    try {
      if (real) {
        const pedido = LuaKids.administracao.obterPedido(codigo);
        if (!pedido || !LuaKids.administracao.ativo) throw new Error('Confira o acesso administrativo antes de salvar.');
        const dados = LuaKids.despachos.preparar(pedido, valores);
        await LuaKids.administracao.salvarEntrega(codigo, dados, conta, formulario.dataset.versao);
      } else LuaKids.despachos.salvar(codigo, valores);
      const resultado = resultadoAtual();
      if (resultado) {
        resultado.textContent = real ? 'Dados de entrega salvos no pedido.' : 'Dados de entrega salvos nesta demonstração.';
        resultado.className = 'resultado-entrega notice green';
        if (real) LuaKids.avisos.mostrarAviso('Dados de entrega salvos no pedido.');
      }
    } catch (erro) {
      const resultado = resultadoAtual();
      if (resultado) {
        resultado.textContent = erro.message;
        resultado.className = 'resultado-entrega notice';
        if (real) LuaKids.avisos.mostrarAviso(erro.message, true);
        // Em falha de rede conserva a edição; conflito mantém a versão recém-lida do banco.
        if (real && !erro.conflito) {
          for (const [campo, valor] of Object.entries(valores)) {
            const entrada = resultado.closest('form').elements.namedItem(campo);
            if (entrada && !entrada.disabled) entrada.value = valor;
          }
        }
      }
    }
  }

  LuaKids.entregaPedido = { montar, enviarFormulario };
})();
