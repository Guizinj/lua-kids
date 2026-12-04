/** Comprovantes da sessão: imagem somente em memória, sem URL pública ou armazenamento local. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids, ouvintes = new Set();
  let geracao = 0, contaId = '', imagem = null, ocupado = false, erro = '', canal, seletor;
  const avisar = () => { for (const ouvinte of ouvintes) ouvinte(); };
  const acompanhar = ouvinte => { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte); };
  const obterSituacao = () => ({ ocupado });
  const obter = (codigo, admin) => (admin ? LuaKids.administracao : LuaKids.pedidosConta).obterPedido(codigo);
  function limpar() {
    ++geracao;
    if (imagem?.url) URL.revokeObjectURL(imagem.url);
    imagem = null; erro = ''; ocupado = false;
  }
  /** O foco retorna do seletor antes de change. A consulta pode continuar sem destruir o input. */
  function abrirSeletor(campo) {
    if (campo.disabled || ocupado) return;
    const conta = LuaKids.autenticacao.obterConta().id;
    campo.dataset.contaUpload = conta;
    seletor = { campo, conta, rota: location.hash };
  }
  function preservarSeletor() {
    if (!seletor) return false;
    if (seletor.conta !== LuaKids.autenticacao.obterConta().id || seletor.rota !== location.hash ||
        !seletor.campo.isConnected || !LuaKids.administracao.obterSituacao().acesso) {
      seletor = null; return false;
    }
    return true;
  }
  function fecharSeletor(campo) {
    if (seletor?.campo === campo) { seletor = null; avisar(); }
  }
  function inicializar() {
    if (!LuaKids.pedidosConta.ativo) return;
    LuaKids.autenticacao.acompanhar(() => {
      const atual = LuaKids.autenticacao.obterConta().id;
      if (atual !== contaId) { contaId = atual; limpar(); avisar(); }
    });
    const conferirImagem = () => {
      if (!imagem) return;
      const servico = imagem.admin ? LuaKids.administracao : LuaKids.pedidosConta;
      const situacao = servico.obterSituacao();
      if (situacao.erro || imagem.admin && !situacao.acesso ||
          servico.obterPedido(imagem.codigo)?.attachment?.id !== imagem.id) {
        URL.revokeObjectURL(imagem.url); imagem = null;
      }
    };
    LuaKids.pedidosConta.acompanhar(conferirImagem);
    LuaKids.administracao.acompanhar(conferirImagem);
    window.addEventListener('hashchange', () => { limpar(); avisar(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { limpar(); avisar(); } });
    try { canal = new BroadcastChannel('lua-kids:pedidos-' + LuaKids.autenticacao.ambiente + ':v1'); } catch { /* Foco/recarga consulta o banco. */ }
  }
  async function carregar(codigo, admin) {
    if (ocupado) return;
    const pedido = obter(codigo, admin), atual = LuaKids.autenticacao.obterConta().id;
    if (!pedido?.attachment || !atual) throw new Error('Atualize o pedido para conferir o comprovante.');
    limpar(); const g = geracao, anexoId = pedido.attachment.id;
    ocupado = true; avisar();
    try {
      const arquivo = await LuaKids.autenticacao.solicitarComprovante('GET', pedido.bancoId, anexoId);
      if (g !== geracao || atual !== LuaKids.autenticacao.obterConta().id || obter(codigo, admin)?.attachment?.id !== anexoId) return;
      imagem = { id: anexoId, pedidoId: pedido.bancoId, codigo, admin, url: URL.createObjectURL(arquivo) };
    } catch (falha) { if (g === geracao) erro = falha.message; }
    finally { if (g === geracao) { ocupado = false; avisar(); } }
  }
  /** Fecha a prévia e descarta sua URL temporária; abrir novamente consulta o serviço. */
  function recolher() {
    if (ocupado) return;
    limpar(); avisar();
  }
  async function alterar(codigo, arquivo, contaEsperada, versaoEsperada) {
    if (ocupado || LuaKids.administracao.obterSituacao().ocupado) throw new Error('Aguarde a operação atual.');
    const pedido = obter(codigo, true), atual = LuaKids.autenticacao.obterConta().id;
    if (!pedido || !LuaKids.administracao.obterSituacao().acesso || !atual || atual !== contaEsperada)
      throw new Error('Confira a conta administrativa e o pedido.');
    if (versaoEsperada !== undefined && (pedido.attachment?.id || '') !== versaoEsperada)
      throw new Error('O comprovante mudou durante a escolha. Confira o pedido e selecione a imagem novamente.');
    if (arquivo && (!['image/jpeg','image/png','image/webp'].includes(arquivo.type) || !arquivo.size || arquivo.size > 1048576))
      throw new Error('Use uma imagem JPG, PNG ou WebP de até 1 MB.');
    limpar(); const g = geracao;
    ocupado = true; avisar();
    try {
      await LuaKids.autenticacao.solicitarComprovante(arquivo ? 'POST' : 'DELETE', pedido.bancoId, crypto.randomUUID(),
        { arquivo, base: pedido.attachment?.id, contaEsperada });
    } finally {
      if (g === geracao && atual === LuaKids.autenticacao.obterConta().id) {
        // Mesmo após resposta perdida, descarta leituras iniciadas antes da escrita.
        await LuaKids.administracao.recarregar();
        if (g === geracao && atual === LuaKids.autenticacao.obterConta().id) {
          LuaKids.pedidosConta.recarregar();
          try { canal?.postMessage('pedido-atualizado'); } catch { /* O banco é a fonte do resultado. */ }
          ocupado = false; avisar();
        }
      }
    }
    return g === geracao && atual === LuaKids.autenticacao.obterConta().id;
  }
  function montar(pedido, admin) {
    if (LuaKids.configuracaoAutenticacao?.comprovantesHabilitados === false)
      return '<p class="small-print">O envio de comprovantes ainda está em preparação. Fale com a loja pelo WhatsApp.</p>';
    const { escaparHTML: e } = LuaKids.utilitarios;
    if (imagem && (imagem.pedidoId !== pedido.bancoId || imagem.id !== pedido.attachment?.id)) {
      URL.revokeObjectURL(imagem.url); imagem = null;
    }
    const desabilitado = ocupado || LuaKids.administracao.obterSituacao().ocupado ? 'disabled' : '';
    const nome = 'despacho-' + pedido.id + '.jpg';
    return `${erro ? `<p class="notice" role="alert">${e(erro)}</p>` : ''}${ocupado ? '<p role="status">Conferindo comprovante…</p>' : ''}${pedido.attachment
      ? `${imagem ? `<img class="attachment-preview" src="${imagem.url}" alt="Comprovante de despacho do pedido ${e(pedido.id)}"><p><button type="button" class="text-link" data-action="comprovante-recolher" ${desabilitado}>Recolher comprovante</button></p><p><a class="text-link" href="${imagem.url}" download="${e(nome)}">Baixar comprovante</a></p>`
        : `<button class="button secondary small" data-action="comprovante-ver" data-id="${e(pedido.id)}" data-admin="${admin ? 'sim' : 'nao'}" ${desabilitado}>Ver comprovante</button>`}<p class="small-print">Anexado em ${e(LuaKids.utilitarios.formatarData(pedido.attachment.uploadedAt))}.</p>`
      : '<p class="small-print">O comprovante de despacho aparecerá aqui quando a loja anexar a imagem.</p>'}
      ${admin ? `${!['aguardando','cancelado'].includes(pedido.status) ? `<hr class="form-divider"><label class="upload" for="dispatch-file">${LuaKids.icones.montarIcone('upload')}${pedido.attachment ? 'Substituir' : 'Anexar'} foto do despacho<small>JPG, PNG ou WebP · até 1 MB · acesso privado</small></label><input id="dispatch-file" type="file" accept="image/jpeg,image/png,image/webp" data-order="${e(pedido.id)}" data-real="sim" data-comprovante-id="${e(pedido.attachment?.id || '')}" ${desabilitado} aria-label="Foto do comprovante de despacho">` : ''}
        ${pedido.attachment ? `<button class="text-link" data-action="comprovante-remover" data-id="${e(pedido.id)}" ${desabilitado}>Remover anexo</button>` : ''}` : ''}`;
  }
  LuaKids.comprovantesConta = { acompanhar, inicializar, obterSituacao, carregar, recolher, alterar, montar,
    abrirSeletor, preservarSeletor, fecharSeletor };
})();
