/** Sessão real do Supabase, isolada dos perfis e pedidos demonstrativos. */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const configuracao = LuaKids.configuracaoAutenticacao;
  const local = Boolean(configuracao?.habilitada && configuracao.ambiente === 'local' &&
    location.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(location.hostname) &&
    configuracao.url === 'http://127.0.0.1:54321');
  const online = Boolean(configuracao?.habilitada && configuracao.ambiente === 'online' &&
    ((location.origin === 'https://guizinj.github.io' && /^\/lua-kids\/(?:index\.html)?$/.test(location.pathname)) ||
    (location.origin === 'https://lua-kids.vercel.app' && /^\/(?:index\.html)?$/.test(location.pathname))) &&
    configuracao.url === 'https://emzmtlpibcripzhzgrgx.supabase.co' &&
    configuracao.chavePublicavel === LuaKids.configuracao.SUPABASE.CHAVE_PUBLICAVEL &&
    configuracao.captchaSitekey === '0x4AAAAAAGgB7b6gsuwvwMOL');
  const ativa = local || online;
  const ambiente = online ? 'online' : local ? 'local' : '';
  let pagamentosHabilitados = local && configuracao.pagamentosHabilitados === true;
  let consultaContrato;
  const chavePerfil = id => 'auth-' + (online ? 'online' : 'local') + ':' + id;
  const telefonePermitido = telefone => local ? numerosDeTeste.includes(telefone) : online && /^\+55[1-9]\d9\d{8}$/.test(telefone);
  const numerosDeTeste = ['+12025550101', '+12025550102', '+12025550103', '+12025550104'];
  let cliente;
  let conta = { carregando: ativa, id: '', nome: '', telefone: '', erro: '', somenteMemoria: false };
  let versao = 0;
  let geracaoConta = 0;
  let temporizadorEvento;
  let desafio = { telefone: '', proximoEnvio: 0, ocupado: false };
  const ouvintes = new Set();
  const chaveDesafio = 'lua-kids:desafio-' + (online ? 'online' : 'local') + ':v1';
  const chaveSenhaPendente = 'lua-kids:senha-pendente-' + (online ? 'online' : 'local') + ':v1';
  let senhaPendente = null;

  function avisar() { for (const ouvinte of ouvintes) ouvinte(); }
  const obterConta = () => ({ ...conta, endereco: conta.endereco ? { ...conta.endereco } : null });
  const obterDesafio = () => ({ ...desafio,
    reenviarEm: Math.max(0, Math.ceil((desafio.proximoEnvio - Date.now()) / 1000)) });
  const obterSenhaPendente = () => senhaPendente && conta.id === senhaPendente.id ? { ...senhaPendente } : null;
  /** Transição online: consulta sem linhas, sob a sessão atual. Não infere contrato por falha de rede. */
  async function conferirContratoPedidos() {
    if (!online || configuracao.pagamentosHabilitados !== true || pagamentosHabilitados) return;
    if (consultaContrato) return consultaContrato;
    consultaContrato = (async () => {
      const { data, error } = await cliente.from('pedidos_clientes')
        .select('pagamento_status,pagamento_recebido_em,pagamento_versao,pagamento_correcao_motivo,pagamento_corrigido_em,cancelamento_motivo')
        .limit(0).abortSignal(AbortSignal.timeout(10000));
      // Somente coluna ausente caracteriza o banco anterior. 401/403/rede nunca liberam operações.
      if (error?.code === '42703') return;
      if (error || !Array.isArray(data) || data.length)
        throw new Error('Não foi possível conferir a atualização dos pedidos. Confira a conexão e tente novamente.');
      pagamentosHabilitados = true;
    })();
    try { await consultaContrato; } finally { consultaContrato = null; }
  }
  function guardarSenhaPendente(valor) {
    senhaPendente = valor;
    // Apenas indicação de tela. Autorização continua sendo a sessão validada no Auth.
    try {
      if (valor) sessionStorage.setItem(chaveSenhaPendente, JSON.stringify(valor));
      else sessionStorage.removeItem(chaveSenhaPendente);
    } catch { /* Nenhuma senha é persistida. */ }
  }
  function acompanhar(ouvinte) { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte); }

  /** Mantém rascunhos separados e nunca usa o perfil local como identidade da sessão. */
  function projetarConta(novaConta, preservarRascunho = true, enderecoSalvo = null) {
    novaConta = { endereco: null, erroEndereco: '', ...novaConta };
    const anterior = conta;
    if (anterior.id !== novaConta.id) ++geracaoConta;
    const mudou = anterior.id !== novaConta.id || anterior.nome !== novaConta.nome ||
      anterior.telefone !== novaConta.telefone ||
      JSON.stringify(anterior.endereco) !== JSON.stringify(novaConta.endereco) ||
      anterior.erroEndereco !== novaConta.erroEndereco || Boolean(enderecoSalvo) ||
      LuaKids.armazenamento.obterEstado().profile.id !== (novaConta.id ? chavePerfil(novaConta.id) : '');
    if (mudou) {
      const formulario = document.querySelector('#checkout-form');
      let rascunho;
      if (preservarRascunho && formulario && formulario.dataset.enviado !== 'true') {
        rascunho = Object.fromEntries(new FormData(formulario));
        rascunho.saveAddress = formulario.elements.saveAddress.checked;
      }
      // Outra aba pode ter gravado um pedido enquanto a consulta ao perfil aguardava.
      LuaKids.armazenamento.sincronizarEstadoPersistido();
      LuaKids.armazenamento.alterarEstado(estado => {
        if (rascunho) estado.draftsByCustomer[anterior.id ? chavePerfil(anterior.id) : 'visitante'] = rascunho;
        const chave = chavePerfil(novaConta.id);
        if (enderecoSalvo && novaConta.id && estado.draftsByCustomer[chave])
          Object.assign(estado.draftsByCustomer[chave], enderecoSalvo);
        LuaKids.contas.projetarPerfil(estado, novaConta.id ? {
          id: chavePerfil(novaConta.id), name: novaConta.nome, phone: novaConta.telefone,
        } : {});
      });
    }
    conta = { ...novaConta, somenteMemoria: anterior.somenteMemoria };
    if (JSON.stringify(anterior) !== JSON.stringify(conta)) avisar();
  }

  /** Mensagens controladas: não imprime resposta, credenciais ou detalhes internos. */
  function traduzirErro(erro) {
    if (erro?.status === 429 || /rate_limit/.test(erro?.code || ''))
      return new Error('Muitas tentativas. Aguarde um pouco antes de tentar novamente.');
    if (['otp_expired', 'otp_disabled', 'validation_failed'].includes(erro?.code))
      return new Error('Código inválido ou expirado. Confira ou solicite outro código.');
    if (erro?.code === 'invalid_credentials') return new Error('Celular ou senha incorretos. Confira e tente novamente.');
    if (erro?.code === 'phone_not_confirmed') return new Error('Confirme seu celular em Criar conta antes de entrar.');
    if (erro?.code === 'captcha_failed') return new Error('Refaça a verificação de segurança e tente novamente.');
    if (erro?.code === 'weak_password') return new Error('Use uma senha com pelo menos 10 caracteres, incluindo letras e números.');
    if (erro?.code === 'same_password') return new Error('Escolha uma senha diferente da anterior.');
    return new Error('Não foi possível concluir. Confira sua conexão e tente novamente.');
  }

  /** A identidade é consultada no Auth; a ficha vem do banco protegido por RLS. */
  async function atualizarSessao() {
    const atual = ++versao;
    try {
      const { data: sessao, error: erroSessao } = await cliente.auth.getSession();
      if (erroSessao) throw erroSessao;
      if (!sessao.session) {
        if (atual === versao) projetarConta({ carregando: false, id: '', nome: '', telefone: '', erro: '' });
        return;
      }
      const { data, error } = await cliente.auth.getUser();
      if (error) throw error;
      if (!data.user?.phone_confirmed_at || !telefonePermitido('+' + data.user.phone))
        throw new Error('Celular da conta não confirmado ou incompatível com este ambiente.');
      await conferirContratoPedidos();
      let ficha = await cliente.from('perfis_clientes').select('id,nome').eq('id', data.user.id).maybeSingle();
      if (ficha.error) throw ficha.error;
      if (!ficha.data) {
        ficha = await cliente.from('perfis_clientes').insert({ id: data.user.id }).select('id,nome').single();
        // Outra aba pode ter criado a ficha durante a consulta.
        if (ficha.error?.code === '23505')
          ficha = await cliente.from('perfis_clientes').select('id,nome').eq('id', data.user.id).single();
        if (ficha.error) throw ficha.error;
      }
      let endereco = null, erroEndereco = '';
      try { endereco = await LuaKids.enderecos.consultar(cliente, data.user.id); }
      catch (erro) { erroEndereco = erro.message; }
      if (atual === versao) projetarConta({ carregando: false, id: data.user.id,
        nome: ficha.data.nome || '', telefone: '+' + data.user.phone, erro: '', endereco, erroEndereco });
    } catch {
      if (atual === versao) projetarConta({ carregando: false, id: '', nome: '', telefone: '',
        erro: 'Não foi possível recuperar sua conta. Confira sua conexão e tente novamente.' });
    }
  }

  async function inicializar() {
    if (!ativa || cliente) return;
    // A projeção só muda após recuperar a sessão; abrir outra aba não grava visitante.
    try {
      const salvo = JSON.parse(sessionStorage.getItem(chaveDesafio) || 'null');
      if (salvo && telefonePermitido(salvo.telefone))
        desafio = { ...desafio, telefone: salvo.telefone, proximoEnvio: Number(salvo.proximoEnvio) || 0,
          finalidade: ['cadastro', 'recuperacao'].includes(salvo.finalidade) ? salvo.finalidade : 'cadastro' };
      const pendente = JSON.parse(sessionStorage.getItem(chaveSenhaPendente) || 'null');
      if (pendente?.id && telefonePermitido(pendente.telefone) &&
          ['cadastro', 'recuperacao'].includes(pendente.finalidade)) senhaPendente = pendente;
    } catch { /* O desafio pode recomeçar sem armazenamento; o servidor mantém seus limites. */ }
    const memoria = new Map();
    let armazenamento = {
      getItem: chave => localStorage.getItem(chave),
      setItem: (chave, valor) => localStorage.setItem(chave, valor),
      removeItem: chave => localStorage.removeItem(chave),
    };
    try {
      localStorage.setItem('lua-kids:sonda-auth', '1');
      localStorage.removeItem('lua-kids:sonda-auth');
    } catch {
      conta.somenteMemoria = true;
      armazenamento = { getItem: chave => memoria.get(chave) ?? null,
        setItem: (chave, valor) => memoria.set(chave, valor), removeItem: chave => memoria.delete(chave) };
    }
    cliente = window.supabase.createClient(configuracao.url, configuracao.chavePublicavel, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false,
        storageKey: online ? 'lua-kids:auth:online:emzmtlpibcripzhzgrgx:v1' : 'lua-kids:auth:local:v1', storage: armazenamento },
    });
    cliente.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') {
        ++versao;
        guardarSenhaPendente(null);
        projetarConta({ carregando: false, id: '', nome: '', telefone: '', erro: '' });
        return;
      }
      if (evento === 'INITIAL_SESSION' || evento === 'TOKEN_REFRESHED' ||
          (evento === 'SIGNED_IN' && desafio.ocupado)) return;
      // Não aguardar chamadas ao SDK dentro deste callback: ele usa trava de sessão.
      clearTimeout(temporizadorEvento);
      temporizadorEvento = setTimeout(atualizarSessao, 0);
    });
    await atualizarSessao();
  }

  function validarTelefone(telefone) {
    let digitos = String(telefone).replace(/\D/g, '');
    if (online && digitos.length === 11) digitos = '55' + digitos;
    const normalizado = '+' + digitos;
    if (!telefonePermitido(normalizado))
      throw new Error(local ? 'Confira o número de celular e tente novamente.' :
        'Informe um celular brasileiro com DDD e nove dígitos, por exemplo: (81) 99999-9999.');
    return normalizado;
  }

  async function solicitarCodigo(telefone, { finalidade = 'cadastro', captchaToken } = {}) {
    if (!cliente) throw new Error('Aguarde a inicialização do login.');
    const normalizado = validarTelefone(telefone);
    if (!['cadastro', 'recuperacao'].includes(finalidade)) throw new Error('Escolha cadastro ou recuperação.');
    if (desafio.ocupado) throw new Error('Aguarde a solicitação atual.');
    if (desafio.telefone === normalizado && obterDesafio().reenviarEm)
      throw new Error('Aguarde o contador antes de solicitar outro código.');
    desafio.ocupado = true;
    try {
      const { error } = await cliente.auth.signInWithOtp({ phone: normalizado,
        options: { channel: 'sms', shouldCreateUser: finalidade === 'cadastro', captchaToken } });
      if (error) throw traduzirErro(error);
      desafio = { telefone: normalizado, finalidade, proximoEnvio: Date.now() + 60000, ocupado: true };
      try { sessionStorage.setItem(chaveDesafio, JSON.stringify(desafio)); } catch { /* Apenas experiência. */ }
    } finally { desafio.ocupado = false; }
  }

  async function confirmarCodigo(codigo, { definirSenha = false } = {}) {
    if (!cliente || !desafio.telefone) throw new Error('Solicite um código primeiro.');
    if (!/^\d{6}$/.test(codigo)) throw new Error('Informe os seis dígitos do código.');
    if (desafio.ocupado) throw new Error('Aguarde a solicitação atual.');
    desafio.ocupado = true;
    try {
      const { data, error } = await cliente.auth.verifyOtp({ phone: desafio.telefone, token: codigo, type: 'sms' });
      if (error) throw traduzirErro(error);
      if (definirSenha) guardarSenhaPendente({ id: data.user.id, telefone: desafio.telefone,
        finalidade: desafio.finalidade || 'cadastro' });
      await atualizarSessao();
      if (!conta.id || conta.id !== data.user.id)
        throw new Error(conta.erro || 'A conta mudou. Confira o acesso antes de continuar.');
    } finally { desafio.ocupado = false; }
  }

  /** Entrada comum não solicita código nem envia SMS. */
  async function entrarComSenha(telefone, senha, captchaToken) {
    if (!cliente) throw new Error('Aguarde a inicialização do login.');
    const phone = validarTelefone(telefone);
    if (!senha) throw new Error('Informe sua senha.');
    if (desafio.ocupado) throw new Error('Aguarde a solicitação atual.');
    desafio.ocupado = true;
    try {
      const { data, error } = await cliente.auth.signInWithPassword({ phone, password: senha, options: { captchaToken } });
      if (error) throw traduzirErro(error);
      guardarSenhaPendente(null);
      trocarNumero();
      await atualizarSessao();
      if (!conta.id || conta.id !== data.user.id || conta.telefone !== phone)
        throw new Error(conta.erro || 'A conta mudou. Confira o acesso antes de continuar.');
    } finally { desafio.ocupado = false; }
  }

  /** A senha vai apenas ao Auth. Token fixado impede uma troca de aba de alterar outra conta. */
  async function definirSenha(senha, confirmacao) {
    const pendente = obterSenhaPendente(), id = conta.id, geracao = geracaoConta;
    if (!cliente || !pendente) throw new Error('Confirme seu celular antes de criar a senha.');
    if (typeof senha !== 'string' || senha.length < 10 || senha.length > 64 ||
        !/[a-zA-Z]/.test(senha) || !/[0-9]/.test(senha))
      throw new Error('Use de 10 a 64 caracteres, com letras e números.');
    if (new TextEncoder().encode(senha).length > 72)
      throw new Error('Sua senha ficou longa demais. Tente uma senha mais curta.');
    if (senha !== confirmacao) throw new Error('As senhas não são iguais. Confira os dois campos.');
    if (desafio.ocupado) throw new Error('Aguarde a solicitação atual.');
    desafio.ocupado = true;
    try {
      const { data, error } = await cliente.auth.getSession();
      if (error || data.session?.user.id !== id) throw new Error('Sua sessão mudou. Confirme o celular novamente.');
      const token = data.session.access_token;
      const identidade = await cliente.auth.getUser(token);
      if (identidade.error || identidade.data.user?.id !== id || !identidade.data.user.phone_confirmed_at ||
          '+' + identidade.data.user.phone !== pendente.telefone || conta.id !== id || geracao !== geracaoConta)
        throw new Error('A conta mudou. Confirme seu celular novamente.');
      const resposta = await fetch(configuracao.url + '/auth/v1/user', { method: 'PUT',
        headers: { apikey: configuracao.chavePublicavel, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: senha }), signal: AbortSignal.timeout(15000) });
      if (!resposta.ok) {
        const erro = await resposta.json().catch(() => ({}));
        throw traduzirErro({ status: resposta.status, code: erro.error_code });
      }
      if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso antes de continuar.');
      guardarSenhaPendente(null);
      trocarNumero();
      avisar();
    } finally { desafio.ocupado = false; }
  }

  async function salvarNome(nome) {
    const id = conta.id;
    const texto = String(nome).trim();
    if (!id || conta.erro) throw new Error('Entre novamente para salvar seu nome.');
    if (!texto || texto.length > 120) throw new Error('Informe um nome com até 120 caracteres.');
    const { data, error } = await cliente.from('perfis_clientes').update({ nome: texto })
      .eq('id', id).select('id,nome').single();
    if (error) throw traduzirErro(error);
    if (conta.id !== id) throw new Error('A conta mudou. Confira o acesso antes de continuar.');
    ++versao;
    projetarConta({ ...conta, nome: data.nome });
  }

  async function sair() {
    const { error } = await cliente.auth.signOut({ scope: 'local' });
    if (error) throw traduzirErro(error);
    ++versao;
    guardarSenhaPendente(null);
    trocarNumero();
    projetarConta({ carregando: false, id: '', nome: '', telefone: '', erro: '' });
  }

  async function salvarEndereco(valores) {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro) throw new Error('Entre na sua conta para salvar o endereço.');
    const { data, error } = await cliente.auth.getUser();
    if (error) throw traduzirErro(error);
    if (data.user?.id !== id || conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou ou saiu. Confira o acesso antes de salvar.');
    const endereco = await LuaKids.enderecos.salvar(cliente, id, valores);
    if (conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou ou saiu. Confira o acesso antes de continuar.');
    ++versao; // Uma consulta anterior não deve reaplicar o endereço desatualizado.
    projetarConta({ ...conta, endereco, erroEndereco: '' }, true, endereco);
    return { ...endereco };
  }

  function trocarNumero() {
    desafio.telefone = '';
    try { sessionStorage.removeItem(chaveDesafio); } catch { /* Não altera limites do servidor. */ }
  }

  function restaurarProjecao() {
    if (ativa) projetarConta({ ...conta }, false);
  }

  async function consultarFavoritos() {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro) throw new Error('Entre na sua conta para consultar os favoritos.');
    const ids = await LuaKids.favoritosDados.consultar(cliente, id);
    if (conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou. Confira o acesso antes de continuar.');
    return ids;
  }

  async function salvarFavorito(produtoId, guardar) {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro) throw new Error('Entre na sua conta para salvar os favoritos.');
    const { data, error } = await cliente.auth.getUser();
    if (error || data.user?.id !== id || conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou ou saiu. Confira o acesso antes de salvar.');
    const selecionado = await LuaKids.favoritosDados.salvar(cliente, id, produtoId, guardar);
    if (conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou ou saiu. Confira o acesso antes de continuar.');
    return selecionado;
  }

  async function consultarPedidos() {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro) throw new Error('Entre na sua conta para consultar os pedidos.');
    await conferirContratoPedidos();
    const pedidos = await LuaKids.pedidosDados.consultar(cliente, id);
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso antes de continuar.');
    return pedidos;
  }

  async function registrarPedido(parametros) {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro || parametros.p_cliente_id !== id)
      throw new Error('Confira sua conta antes de registrar o pedido.');
    const { data, error } = await cliente.auth.getUser();
    if (error || data.user?.id !== id || conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou ou saiu. Sua sacola está guardada.');
    await conferirContratoPedidos();
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso antes de registrar o pedido.');
    const codigo = await LuaKids.pedidosDados.registrar(cliente, parametros);
    if (conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou durante o envio. Confira o envio anterior ao entrar novamente na conta.');
    return codigo;
  }

  async function consultarAcessoAdministrativo() {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro) throw new Error('Entre na conta administrativa.');
    const { data, error } = await cliente.rpc('consultar_acesso_administrativo').abortSignal(AbortSignal.timeout(10000));
    if (error || typeof data !== 'boolean') throw new Error('Não foi possível conferir o acesso administrativo. Tente novamente.');
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso.');
    return data;
  }

  async function consultarPedidosAdministrativos() {
    const id = conta.id, geracao = geracaoConta;
    if (!await consultarAcessoAdministrativo()) throw new Error('Acesso exclusivo de administrador.');
    await conferirContratoPedidos();
    const pedidos = await LuaKids.pedidosDados.consultar(cliente, id, { administracao: true });
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso.');
    return pedidos;
  }

  async function alterarPedidoAdministrativo(pedidoId, administradorId, operacao, novoStatus, motivo) {
    const cancelar = operacao === 'cancelar', avancar = operacao === 'avancar';
    if (avancar && !['preparando', 'enviado', 'entregue'].includes(novoStatus)) throw new Error('Etapa de andamento inválida.');
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || id !== administradorId || conta.erro) throw new Error('Confira a conta administrativa.');
    const { data: identidade, error: erroIdentidade } = await cliente.auth.getUser();
    if (erroIdentidade || identidade.user?.id !== id || conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou. Confira o acesso antes de continuar.');
    const contratoAnterior = pagamentosHabilitados;
    await conferirContratoPedidos();
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso antes de continuar.');
    if (contratoAnterior !== pagamentosHabilitados)
      throw new Error('Os pedidos foram atualizados. Confira o pedido novamente antes de confirmar esta ação.');
    const { data, error } = await cliente.rpc(avancar ? 'avancar_pedido' : cancelar ? 'cancelar_pedido' : 'confirmar_pedido',
      { p_administrador_id: id, p_pedido_id: pedidoId, ...(avancar ? { p_status: novoStatus } : {}),
        ...(cancelar && pagamentosHabilitados ? { p_motivo: motivo || '' } : {}) })
      .abortSignal(AbortSignal.timeout(15000)).single();
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou durante a operação. Confira o resultado no painel da conta administrativa.');
    if (error) throw new Error(['22023','42501','PT409'].includes(error.code) ? error.message
      : 'Não foi possível conferir o resultado. Atualize o painel antes de tentar novamente; repetir a operação não duplica movimentos de estoque.');
    if (data?.pedido_id !== pedidoId || data.status !== (avancar ? novoStatus : cancelar ? 'cancelado' : 'confirmado') ||
        cancelar && typeof data.devolveu_estoque !== 'boolean' || avancar && !Number.isFinite(Date.parse(data.alterado_em)))
      throw new Error('Atualize o painel para conferir o resultado.');
    return data;
  }
  const confirmarPedidoAdministrativo = (pedidoId, administradorId) => alterarPedidoAdministrativo(pedidoId, administradorId, 'confirmar');
  const cancelarPedidoAdministrativo = (pedidoId, administradorId, motivo) => alterarPedidoAdministrativo(pedidoId, administradorId, 'cancelar', undefined, motivo);
  const avancarPedidoAdministrativo = (pedidoId, administradorId, status) => alterarPedidoAdministrativo(pedidoId, administradorId, 'avancar', status);

  async function salvarEntregaAdministrativa(pedidoId, administradorId, dados, versaoBase) {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro || id !== administradorId) throw new Error('Confira a conta administrativa.');
    const identidade = await cliente.auth.getUser();
    if (identidade.error || identidade.data.user?.id !== id || conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou. Confira o acesso antes de salvar a entrega.');
    const { data, error } = await cliente.rpc('salvar_entrega_pedido', {
      p_administrador_id: id, p_pedido_id: pedidoId, p_dados: dados, p_versao_base: versaoBase || null,
    }).abortSignal(AbortSignal.timeout(15000)).single();
    if (conta.id !== id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o resultado no painel da conta administrativa.');
    if (error) {
      const erro = new Error(['22023', '42501', '40001', 'PT409'].includes(error.code) ? error.message :
        'Não foi possível conferir o resultado. Atualize o pedido antes de repetir o salvamento da entrega.');
      erro.conflito = ['40001', 'PT409'].includes(error.code);
      throw erro;
    }
    if (data?.pedido_id !== pedidoId || typeof data.versao !== 'string' || !Number.isFinite(Date.parse(data.alterado_em)))
      throw new Error('Atualize o pedido para conferir os dados de entrega.');
    return data;
  }

  async function registrarPagamentoAdministrativo(pedidoId, administradorId, acao, versaoBase, operacaoId, motivo = '') {
    const id = conta.id, geracao = geracaoConta;
    if (!pagamentosHabilitados || !cliente || !id || conta.erro || id !== administradorId)
      throw new Error('Confira o acesso administrativo e atualize o pedido antes de continuar.');
    const identidade = await cliente.auth.getUser();
    if (identidade.error || identidade.data.user?.id !== id || conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou. Confira o acesso antes de registrar o pagamento.');
    const { data, error } = await cliente.rpc('registrar_pagamento_pedido', {
      p_administrador_id: id, p_pedido_id: pedidoId, p_acao: acao,
      p_versao_base: versaoBase, p_operacao_id: operacaoId, p_motivo: motivo,
    }).abortSignal(AbortSignal.timeout(15000)).single();
    if (conta.id !== id || geracao !== geracaoConta)
      throw new Error('A conta mudou. Confira o resultado na conta administrativa.');
    if (error) throw new Error(['22023', '42501', 'PT409', '40001'].includes(error.code) ? error.message :
      'Não foi possível conferir o resultado. Atualize o pedido antes de tentar novamente.');
    if (data?.pedido_id !== pedidoId || data.pagamento_status !== (acao === 'receber' ? 'pago' : 'pendente') ||
        typeof data.pagamento_versao !== 'string' || acao === 'receber' && !Number.isFinite(Date.parse(data.pagamento_recebido_em)))
      throw new Error('Atualize o pedido para conferir o pagamento.');
    return data;
  }

  /** Arquivo trafega pela função autenticada. JWT/SDK continuam privados a este módulo. */
  async function solicitarComprovante(metodo, pedidoId, referencia, { arquivo, base, contaEsperada } = {}) {
    if (configuracao.comprovantesHabilitados === false) throw new Error('O envio de comprovantes ainda está em preparação. Fale com a loja pelo WhatsApp.');
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro || contaEsperada && contaEsperada !== id) throw new Error('Confira sua conta antes de continuar.');
    const { data, error } = await cliente.auth.getSession();
    if (error || !data.session || id !== conta.id || geracao !== geracaoConta) throw new Error('Sua sessão mudou. Entre novamente.');
    const parametros = new URLSearchParams({ pedido: pedidoId, id: referencia });
    if (base) parametros.set('base', base);
    const config = LuaKids.configuracaoAutenticacao;
    const resposta = await fetch(config.url + '/functions/v1/comprovantes?' + parametros, {
      method: metodo, headers: { apikey: config.chavePublicavel, Authorization: 'Bearer ' + data.session.access_token,
        ...(arquivo ? { 'Content-Type': arquivo.type } : {}) }, body: arquivo,
      cache: 'no-store', signal: AbortSignal.timeout(30000),
    });
    if (id !== conta.id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o resultado ao entrar na conta correspondente.');
    if (!resposta.ok) {
      const dados = await resposta.json().catch(() => ({}));
      throw new Error(typeof dados.erro === 'string' ? dados.erro : 'Não foi possível conferir o comprovante. Atualize o pedido e tente novamente.');
    }
    const resultado = metodo === 'GET' ? await resposta.blob() : await resposta.json();
    if (id !== conta.id || geracao !== geracaoConta) throw new Error('A conta mudou. Confira o acesso.');
    if (metodo === 'GET' ? resultado.type !== 'image/jpeg' || resultado.size > 1048576 : resultado.concluido !== true)
      throw new Error('Não foi possível conferir o comprovante. Atualize o pedido.');
    return resultado;
  }

  /** O canal entrega só avisos da conta. JWT e cliente SDK permanecem privados. */
  function acompanharAtualizacoes(aoMudar, aoEstado) {
    const id = conta.id, geracao = geracaoConta;
    if (!cliente || !id || conta.erro) throw new Error('Confira sua conta para acompanhar os pedidos.');
    let encerrado = false;
    const vigente = () => !encerrado && id === conta.id && geracao === geracaoConta;
    const canal = cliente.channel('conta-' + id + '-' + crypto.randomUUID(), {
      config: { postgres_changes_options: { wait: true, timeout: 15000 } },
    });
    for (const evento of ['INSERT', 'UPDATE']) canal.on('postgres_changes', {
      event: evento, schema: 'public', table: 'atualizacoes_contas', filter: 'usuario_id=eq.' + id,
    }, aviso => { if (vigente() && aviso.new?.usuario_id === id) aoMudar(); });
    canal.subscribe(estado => { if (vigente()) aoEstado(estado); });
    return () => {
      encerrado = true;
      cliente.removeChannel(canal).catch(() => { /* A próxima conexão refaz a leitura. */ });
    };
  }

  LuaKids.autenticacao = { ativa, ambiente, get pagamentosHabilitados() { return pagamentosHabilitados; }, registrarPagamentoAdministrativo, chavePerfil, inicializar, obterConta, obterDesafio, acompanhar, acompanharAtualizacoes,
    solicitarCodigo, confirmarCodigo, entrarComSenha, definirSenha, obterSenhaPendente,
    salvarNome, salvarEndereco, sair, atualizarSessao, trocarNumero,
    restaurarProjecao, consultarFavoritos, salvarFavorito, consultarPedidos, registrarPedido,
    consultarAcessoAdministrativo, consultarPedidosAdministrativos, confirmarPedidoAdministrativo, cancelarPedidoAdministrativo, avancarPedidoAdministrativo, salvarEntregaAdministrativa, solicitarComprovante };
})();
