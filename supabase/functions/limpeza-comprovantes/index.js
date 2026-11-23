/** Tarefa do servidor, sem acesso por contas da loja ou chave publicável. */
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
const servidor = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (url, opcoes) => fetch(url, { ...opcoes, signal: AbortSignal.timeout(20000) }) },
});
const responder = (dados, status = 200) => Response.json({ tarefa: 'coleta-comprovantes', ...dados }, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
Deno.serve(async req => {
  if (req.method !== 'POST') return responder({ erro: 'Método não permitido.' }, 405);
  const segredo = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (!segredo || req.headers.has('origin')) return responder({ erro: 'Acesso exclusivo da manutenção.' }, 401);
  let execucao;
  try {
    const { data, error } = await servidor.rpc('iniciar_coleta_comprovantes', {
      p_segredo: segredo, p_execucao_id: crypto.randomUUID(),
    });
    if (error) return responder({ erro: error.code === '42501' ? 'Acesso exclusivo da manutenção.' : 'Não foi possível iniciar a coleta.' }, error.code === '42501' ? 401 : 503);
    if (data?.situacao === 'ocupada') return responder({ situacao: 'ocupada' }, 202);
    if (data?.situacao !== 'iniciada' || !Array.isArray(data.itens)) throw new Error('Contrato inválido.');
    execucao = data.id;
    const itens = data.itens;
    let sucesso = true, removidos = 0;
    if (itens.length) {
      const remocao = await servidor.storage.from('comprovantes-despacho').remove(itens.map(i => i.caminho));
      sucesso = !remocao.error;
      removidos = sucesso ? remocao.data?.length || 0 : 0;
    }
    const resultado = await servidor.rpc('finalizar_coleta_comprovantes', {
      p_execucao_id: execucao, p_sucesso: sucesso, p_removidos: removidos,
    });
    if (resultado.error) throw new Error('Conferência indisponível.');
    execucao = null;
    return responder(resultado.data, resultado.data.situacao === 'concluida' ? 200 : 503);
  } catch {
    // Sem caminho, token, conteúdo de arquivo ou mensagem interna nas respostas/logs.
    // Resposta perdida após apagar continua recuperável; o banco verifica a ausência real.
    if (execucao) try {
      await servidor.rpc('finalizar_coleta_comprovantes', { p_execucao_id: execucao, p_sucesso: false, p_removidos: 0 });
    } catch { /* A execução vence em dois minutos; a próxima rodada a recupera. */ }
    return responder({ erro: 'Coleta incompleta. A próxima execução tentará novamente.' }, 503);
  }
});
