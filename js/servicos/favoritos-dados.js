/** Operações de favoritos no banco com a sessão do cliente e filtros explícitos de dono. */
(() => {
  'use strict';
  const colunas = 'cliente_id,produto_id';

  async function consultar(cliente, id) {
    const ids = [];
    for (let pagina = 0; pagina < 100; pagina++) {
      const { data, error } = await cliente.from('favoritos_clientes').select(colunas)
        .eq('cliente_id', id).order('produto_id').range(pagina * 500, pagina * 500 + 499)
        .abortSignal(AbortSignal.timeout(10000));
      if (error || !Array.isArray(data)) throw new Error('Não foi possível carregar seus favoritos. Tente novamente.');
      if (data.some(linha => linha.cliente_id !== id || typeof linha.produto_id !== 'string'))
        throw new Error('Não foi possível confirmar seus favoritos. Tente novamente.');
      ids.push(...data.map(linha => linha.produto_id));
      if (data.length < 500) return [...new Set(ids)];
    }
    throw new Error('Não foi possível concluir a leitura dos favoritos. Tente novamente.');
  }

  /** Define a intenção (guardar/remover), sem alternar às cegas ou exigir UPDATE/upsert. */
  async function salvar(cliente, id, produtoId, guardar) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(produtoId) || typeof guardar !== 'boolean')
      throw new Error('Confira o modelo antes de alterar seus favoritos.');
    if (guardar) {
      const { error } = await cliente.from('favoritos_clientes')
        .insert({ cliente_id: id, produto_id: produtoId }).select(colunas)
        .abortSignal(AbortSignal.timeout(10000)).single();
      if (error && error.code !== '23505')
        throw new Error('Não foi possível guardar o favorito. Confira sua conexão e tente novamente.');
      if (error) {
        // Outra aba pode ter guardado o mesmo modelo. Confirma sob a mesma identidade.
        const resposta = await cliente.from('favoritos_clientes').select(colunas)
          .eq('cliente_id', id).eq('produto_id', produtoId)
          .abortSignal(AbortSignal.timeout(10000)).single();
        if (resposta.error || resposta.data?.cliente_id !== id)
          throw new Error('Não foi possível confirmar o favorito. Tente novamente.');
      }
    } else {
      const { error } = await cliente.from('favoritos_clientes').delete()
        .eq('cliente_id', id).eq('produto_id', produtoId).abortSignal(AbortSignal.timeout(10000));
      if (error) throw new Error('Não foi possível remover o favorito. Confira sua conexão e tente novamente.');
    }
    return guardar;
  }

  window.LuaKids.favoritosDados = { consultar, salvar };
})();
