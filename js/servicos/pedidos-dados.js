/** Registro validado no banco e leitura de cópias históricas sob a sessão do cliente. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const colunas = 'id,codigo,cliente_id,solicitacao_id,nome_cliente,telefone_cliente,cep,cidade,uf,bairro,logradouro,numero_endereco,complemento,preferencia_transporte,observacoes,entrega_tipo,frete_centavos,subtotal_centavos,unidades_total,grades_total,status,reservado,criado_em,confirmado_em,preparando_em,enviado_em,entregue_em,cancelado_em,itens_pedidos_clientes(produto_id,nome,tecido,cores,tamanhos,tipo_unidade,pecas_por_unidade,premium,cor_unica,foto_caminho,preco_grade_centavos,quantidade_grades)';
  const inteiro = valor => Number.isSafeInteger(valor) && valor > 0;

  /** Adapta só o registro histórico. Não completa fotos, preços ou composição com o catálogo atual. */
  function adaptar(linha, clienteId) {
    if (linha.cliente_id !== clienteId || !/^LK-[1-9][0-9]*$/.test(linha.codigo) ||
        !inteiro(linha.subtotal_centavos) || !inteiro(linha.unidades_total) ||
        !Array.isArray(linha.itens_pedidos_clientes) || !linha.itens_pedidos_clientes.length)
      throw new Error('Não foi possível confirmar os dados do pedido. Tente novamente.');
    const items = linha.itens_pedidos_clientes.map(item => {
      if (!inteiro(item.preco_grade_centavos) || !inteiro(item.quantidade_grades) ||
          !Array.isArray(item.tamanhos) || !item.tamanhos.length || !Array.isArray(item.cores))
        throw new Error('Não foi possível confirmar os itens do pedido.');
      const url = item.foto_caminho ? LuaKids.catalogoDados.urlFoto(item.foto_caminho) : '';
      if (item.foto_caminho && (!url || !LuaKids.catalogoDados.validarUrlFoto(url))) throw new Error('Foto histórica inválida.');
      return { productId: item.produto_id, name: item.nome, fabric: item.tecido,
        colors: item.cores.map(name => ({ name })), sizes: [...item.tamanhos],
        tipoUnidade: item.tipo_unidade, pecasPorUnidade: item.pecas_por_unidade,
        premium: item.premium, corUnica: item.cor_unica, image: url,
        price: item.preco_grade_centavos, quantity: item.quantidade_grades };
    });
    if (items.reduce((total, item) => total + item.price * item.quantity, 0) !== linha.subtotal_centavos ||
        items.reduce((total, item) => total + item.sizes.length * item.quantity, 0) !== linha.unidades_total)
      throw new Error('Não foi possível conferir o total histórico do pedido.');
    return { id: linha.codigo, bancoId: linha.id, solicitacaoId: linha.solicitacao_id, real: true,
      customer: { id: LuaKids.autenticacao.chavePerfil(clienteId), name: linha.nome_cliente, phone: linha.telefone_cliente,
        cep: linha.cep, city: linha.cidade, uf: linha.uf, neighborhood: linha.bairro,
        street: linha.logradouro, number: linha.numero_endereco, complement: linha.complemento || '' },
      items, total: linha.subtotal_centavos, pieces: linha.unidades_total,
      status: linha.status, reserved: linha.reservado, createdAt: linha.criado_em,
      ...(LuaKids.autenticacao.pagamentosHabilitados ? { payment: adaptarPagamento(linha),
        cancellation: { reason: validarMotivo(linha.cancelamento_motivo) } } : {}),
      timeline: [['aguardando', linha.criado_em], ['confirmado', linha.confirmado_em], ['preparando', linha.preparando_em],
        ['enviado', linha.enviado_em], ['entregue', linha.entregue_em], ['cancelado', linha.cancelado_em]]
        .filter(([, data]) => data).map(([status, at]) => ({ status, at })),
      attachment: linha.comprovantes_pedidos ? { real: true, id: linha.comprovantes_pedidos.id,
        uploadedAt: linha.comprovantes_pedidos.criado_em, size: linha.comprovantes_pedidos.tamanho } : null,
      delivery: { type: linha.entrega_tipo === 'local' ? 'local' : 'third-party', fee: linha.frete_centavos,
        preference: linha.preferencia_transporte, notes: linha.observacoes,
        ...(linha.entregas_pedidos ? { despacho: adaptarEntrega(linha.entregas_pedidos) } : {}) } };
  }

  function adaptarEntrega(entrega) {
    if (typeof entrega.versao !== 'string' || !/^[a-f0-9-]{36}$/i.test(entrega.versao) ||
        !Number.isFinite(Date.parse(entrega.alterado_em)) ||
        ['tipo_transporte', 'responsavel', 'codigo_rastreio', 'link_rastreio', 'orientacoes'].some(c => typeof entrega[c] !== 'string'))
      throw new Error('Não foi possível conferir os dados de entrega. Atualize o pedido.');
    return { tipo: entrega.tipo_transporte, nome: entrega.responsavel, codigo: entrega.codigo_rastreio,
      link: entrega.link_rastreio, orientacoes: entrega.orientacoes, versao: entrega.versao, alteradoEm: entrega.alterado_em };
  }

  function adaptarPagamento(linha) {
    if (!['pendente', 'pago'].includes(linha.pagamento_status) ||
        !/^[a-f0-9-]{36}$/i.test(linha.pagamento_versao) ||
        (linha.pagamento_status === 'pago' ? !Number.isFinite(Date.parse(linha.pagamento_recebido_em)) : linha.pagamento_recebido_em !== null))
      throw new Error('Não foi possível conferir o pagamento. Atualize o pedido.');
    const reason = validarMotivo(linha.pagamento_correcao_motivo);
    if (reason && (linha.pagamento_status !== 'pendente' || linha.status === 'cancelado' || !Number.isFinite(Date.parse(linha.pagamento_corrigido_em))))
      throw new Error('Não foi possível conferir a correção do pagamento. Atualize o pedido.');
    return { status: linha.pagamento_status, receivedAt: linha.pagamento_recebido_em, version: linha.pagamento_versao,
      correction: reason ? { reason, at: linha.pagamento_corrigido_em } : null };
  }

  function validarMotivo(valor) {
    if (valor == null) return '';
    if (typeof valor !== 'string' || !valor.trim() || [...valor].length > 500)
      throw new Error('Não foi possível conferir o motivo informado pela loja. Atualize o pedido.');
    return valor;
  }

  async function consultar(cliente, id, { administracao = false } = {}) {
    const pedidos = [];
    for (let pagina = 0; pagina < 100; pagina++) {
      let leitura = cliente.from('pedidos_clientes').select(colunas +
        (LuaKids.autenticacao.pagamentosHabilitados ? ',pagamento_status,pagamento_recebido_em,pagamento_versao,pagamento_correcao_motivo,pagamento_corrigido_em,cancelamento_motivo' : '') +
        ',comprovantes_pedidos(id,criado_em,tamanho),entregas_pedidos(tipo_transporte,responsavel,codigo_rastreio,link_rastreio,orientacoes,versao,alterado_em)');
      if (!administracao) leitura = leitura.eq('cliente_id', id);
      const { data, error } = await leitura.order('criado_em', { ascending: false }).order('id')
        .range(pagina * 100, pagina * 100 + 99).abortSignal(AbortSignal.timeout(10000));
      if (error || !Array.isArray(data)) throw new Error('Não foi possível carregar seus pedidos. Tente novamente.');
      pedidos.push(...data.map(linha => adaptar(linha, administracao ? linha.cliente_id : id)));
      if (data.length < 100) return pedidos;
    }
    throw new Error('Não foi possível concluir a leitura dos pedidos. Tente novamente.');
  }

  function montarEntrega(valores) {
    return { ...LuaKids.enderecos.paraBanco(valores),
      preferencia_transporte: String(valores.preference || '').trim(), observacoes: String(valores.notes || '').trim() };
  }
  function montarItens(itens) {
    return itens.map(item => ({ produto_id: item.id, quantidade_grades: item.quantity,
      preco_grade_centavos: item.price, tamanhos: [...item.sizes],
      tipo_unidade: item.tipoUnidade, pecas_por_unidade: item.pecasPorUnidade }))
      .sort((a, b) => a.produto_id.localeCompare(b.produto_id));
  }

  async function registrar(cliente, parametros) {
    const { data, error } = await cliente.rpc('registrar_pedido', parametros)
      .abortSignal(AbortSignal.timeout(15000)).single();
    if (error) {
      const definitivo = ['22023', '23514', '23502', '22P02', '23503', 'PT429'].includes(error.code);
      const mensagem = error.code === 'PT429'
        ? 'Você já enviou vários pedidos. Aguarde um pouco ou fale com a loja. Sua sacola está guardada.'
        : error.code === '22023' ? error.message : definitivo
        ? 'Confira o endereço e os dados obrigatórios do pedido.'
        : 'Não foi possível confirmar o envio. Sua sacola está guardada. Confira o envio anterior antes de tentar outro pedido.';
      const falha = new Error(mensagem); falha.definitivo = definitivo;
      throw falha;
    }
    if (!data?.pedido_id || !/^LK-[1-9][0-9]*$/.test(data.codigo))
      throw new Error('Não foi possível confirmar o registro. Confira o envio anterior antes de tentar outro pedido.');
    return data.codigo;
  }
  LuaKids.pedidosDados = { consultar, registrar, montarEntrega, montarItens };
})();
