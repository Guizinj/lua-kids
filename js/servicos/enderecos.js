/** Leitura/gravação do endereço real; a identidade é fornecida pelo Auth, nunca pelo formulário. */
(() => {
  'use strict';
  const colunas = 'cliente_id,cep,cidade,uf,bairro,logradouro,numero,complemento';
  const campos = { city: 'cidade', uf: 'uf', neighborhood: 'bairro', street: 'logradouro',
    number: 'numero', complement: 'complemento' };

  /** Mantém os nomes de formulário/rascunho existentes sem alterar pedidos históricos. */
  function paraFormulario(linha) {
    if (!linha) return null;
    return { cep: linha.cep,
      ...Object.fromEntries(Object.entries(campos).map(([campo, coluna]) => [campo, linha[coluna] || ''])) };
  }

  function paraBanco(valores) {
    const cep = String(valores.cep ?? '').trim();
    if (!/^\d{5}-?\d{3}$/.test(cep)) throw new Error('Informe um CEP com oito dígitos.');
    const dados = { cep: cep.replace('-', '') };
    for (const [campo, coluna] of Object.entries(campos)) dados[coluna] = String(valores[campo] ?? '').trim();
    for (const [coluna, limite] of [['cidade', 100], ['bairro', 160], ['logradouro', 160], ['numero', 20]]) {
      if (!dados[coluna] || [...dados[coluna]].length > limite)
        throw new Error('Confira os campos obrigatórios e o tamanho dos dados do endereço.');
    }
    if (!window.LuaKids.contas.UFS.includes(dados.uf)) throw new Error('Selecione um estado válido.');
    if ([...dados.complemento].length > 160) throw new Error('Informe um complemento com até 160 caracteres.');
    dados.complemento ||= null;
    return dados;
  }

  async function consultar(cliente, id) {
    const resposta = await cliente.from('enderecos_clientes').select(colunas)
      .eq('cliente_id', id).abortSignal(AbortSignal.timeout(10000)).maybeSingle();
    if (resposta.error) throw new Error('Não foi possível recuperar seu endereço salvo. Tente novamente.');
    return paraFormulario(resposta.data);
  }

  async function salvar(cliente, id, valores) {
    const dados = paraBanco(valores);
    const atualizar = () => cliente.from('enderecos_clientes').update(dados).eq('cliente_id', id)
      .select(colunas).abortSignal(AbortSignal.timeout(10000)).maybeSingle();
    let resposta = await atualizar();
    if (!resposta.error && !resposta.data) {
      // O ID explícito vem da conta confirmada: uma troca de sessão durante a
      // requisição não pode atribuir os dados anteriores à nova conta.
      resposta = await cliente.from('enderecos_clientes').insert({ cliente_id: id, ...dados })
        .select(colunas).abortSignal(AbortSignal.timeout(10000)).single();
      if (resposta.error?.code === '23505') resposta = await atualizar();
    }
    if (resposta.error || !resposta.data)
      throw new Error('Não foi possível confirmar o salvamento do endereço. Confira sua conexão e tente novamente.');
    return paraFormulario(resposta.data);
  }

  window.LuaKids.enderecos = { consultar, salvar, paraBanco };
})();
