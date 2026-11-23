/** Comprovantes privados: autenticação atual, autorização no banco e imagem regravada. */
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { ImageMagick, MagickImageInfo, MagickFormat, ResourceLimits, initializeImageMagick } from 'npm:@imagemagick/magick-wasm@0.0.46';

const bucket = 'comprovantes-despacho', limite = 1048576;
const uuid = valor => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(valor || '');
const origens = (Deno.env.get('ORIGENS_LOJA') || 'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:5202').split(',').map(s => s.trim());
const url = Deno.env.get('SUPABASE_URL'), publica = Deno.env.get('SUPABASE_ANON_KEY');
const servidor = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
let inicializacao;
const falhar = (mensagem, status = 400) => { throw Object.assign(new Error(mensagem), { status }); };
const digest = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(v => v.toString(16).padStart(2, '0')).join('');

async function limparObsoletos() {
  const { data, error } = await servidor.rpc('limpar_comprovantes');
  if (error || !data?.length) return;
  const remocao = await servidor.storage.from(bucket).remove(data.map(r => r.caminho));
  if (!remocao.error) await servidor.rpc('limpar_comprovantes', { p_ids: data.map(r => r.id) });
  // Falha não torna arquivo antigo acessível: não há acesso direto ao bucket nem ponteiro ativo.
}
async function lerCorpo(req) {
  const declarado = Number(req.headers.get('content-length'));
  if (declarado > limite) falhar('A imagem deve ter até 1 MB.', 413);
  if (!req.body) falhar('Selecione uma imagem.');
  const leitor = req.body.getReader(), partes = []; let tamanho = 0;
  for (;;) {
    const { done, value } = await leitor.read(); if (done) break;
    tamanho += value.length;
    if (tamanho > limite) { await leitor.cancel(); falhar('A imagem deve ter até 1 MB.', 413); }
    partes.push(value);
  }
  if (!tamanho) falhar('Selecione uma imagem.');
  const bytes = new Uint8Array(tamanho); let posicao = 0;
  for (const parte of partes) { bytes.set(parte, posicao); posicao += parte.length; }
  return bytes;
}
async function validarImagem(bytes, tipo) {
  // Escolhe um decodificador raster explícito; nunca autodetectar SVG, PDF ou outros formatos.
  const assinatura = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? ['image/jpeg', MagickFormat.Jpeg]
    : bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10' ? ['image/png', MagickFormat.Png]
    : new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP' ? ['image/webp', MagickFormat.WebP] : null;
  if (!assinatura || assinatura[0] !== tipo) falhar('Use uma imagem JPG, PNG ou WebP válida.');
  inicializacao ||= (async () => {
    await initializeImageMagick(await Deno.readFile(new URL('./magick.wasm', import.meta.url)));
    ResourceLimits.width = 4096n; ResourceLimits.height = 4096n; ResourceLimits.area = 8388608n;
    // O decodificador usa imagens internas temporárias, mesmo para um JPEG único.
    ResourceLimits.memory = 134217728n; ResourceLimits.disk = 0n; ResourceLimits.listLength = 8n;
    ResourceLimits.time = 5n; ResourceLimits.maxProfileSize = 1048576n;
  })();
  await inicializacao;
  try {
    const info = MagickImageInfo.create(bytes, { format: assinatura[1] });
    if (!info.width || !info.height || info.width > 4096 || info.height > 4096 || info.width * info.height > 8388608)
      falhar('Reduza a resolução da imagem para até 4096 pixels e 8 megapixels.');
    const imagem = ImageMagick.read(bytes, assinatura[1], img => {
      img.autoOrient(); img.strip(); img.quality = 82;
      return img.write(MagickFormat.Jpeg, dados => Uint8Array.from(dados));
    });
    if (imagem.length > limite) falhar('Reduza a resolução da imagem e tente novamente.');
    return imagem;
  } catch (erro) {
    if (erro.status) throw erro;
    falhar('Não foi possível ler essa imagem. Envie outra foto JPG, PNG ou WebP.');
  }
}

Deno.serve(async req => {
  const origem = req.headers.get('origin');
  const headers = { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin',
    ...(origem && origens.includes(origem) ? { 'Access-Control-Allow-Origin': origem,
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS' } : {}) };
  const json = (dados, status = 200) => Response.json(dados, { status, headers });
  let parametros, iniciada = false;
  try {
    if (origem && !origens.includes(origem)) falhar('Origem não permitida.', 403);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (!['GET', 'POST', 'DELETE'].includes(req.method)) falhar('Método não permitido.', 405);
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) falhar('Entre na sua conta.', 401);
    const { data: identidade, error: erroAuth } = await servidor.auth.getUser(token);
    if (erroAuth || !identidade?.user?.id) falhar('Sua sessão terminou. Entre novamente.', 401);
    const cliente = createClient(url, publica, { global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false } });
    const conferirSessao = async () => {
      const { data, error } = await cliente.rpc('consultar_sessao_comprovante');
      if (error || data !== true) falhar('Sua sessão terminou. Entre novamente.', 401);
    };
    await conferirSessao();
    const consulta = new URL(req.url).searchParams, pedido = consulta.get('pedido'), id = consulta.get('id');
    if (!uuid(pedido) || !uuid(id)) falhar('Referência de comprovante inválida.');
    if (req.method === 'GET') {
      const ler = () => cliente.from('comprovantes_pedidos').select('id,caminho,sha256').eq('pedido_id', pedido).eq('id', id).maybeSingle();
      const { data: registro, error } = await ler();
      if (error) falhar('Não foi possível conferir o comprovante.', 503);
      if (!registro) falhar('Comprovante não encontrado ou sem acesso.', 404);
      const { data: arquivo, error: erroArquivo } = await servidor.storage.from(bucket).download(registro.caminho);
      if (erroArquivo) falhar('Não foi possível carregar o comprovante. Tente novamente.', 503);
      const bytes = new Uint8Array(await arquivo.arrayBuffer());
      const { data: atual, error: erroAtual } = await ler();
      const { error: erroSessao } = await servidor.auth.getUser(token);
      if (erroSessao || erroAtual || !atual || atual.sha256 !== registro.sha256) falhar('Comprovante indisponível. Atualize o pedido.', 403);
      await conferirSessao();
      if (await digest(bytes) !== registro.sha256) falhar('Arquivo inconsistente. Avise a loja.', 503);
      return new Response(bytes, { headers: { ...headers, 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline; filename="despacho.jpg"' } });
    }
    const { data: admin, error: erroAdmin } = await cliente.rpc('consultar_acesso_administrativo');
    if (erroAdmin || admin !== true) falhar('Acesso exclusivo de administrador.', 403);
    const base = consulta.get('base');
    if (base !== null && !uuid(base)) falhar('Versão de comprovante inválida.');
    parametros = { p_administrador_id: identidade.user.id, p_pedido_id: pedido, p_operacao_id: id, p_versao_base: base };
    const operar = async (acao, extras = {}) => {
      const { data, error } = await servidor.rpc('operar_comprovante', { ...parametros, p_acao: acao, ...extras });
      if (error) falhar(['22023', '42501', '55P03', 'P0001'].includes(error.code) ? error.message : 'Não foi possível conferir o envio. Atualize o pedido.',
        error.code === '42501' ? 403 : error.code === 'P0001' ? 429 : error.code === '55P03' ? 409 : error.code === '22023' ? 400 : 503);
      return data;
    };
    const inicio = await operar(req.method === 'POST' ? 'anexar' : 'remover');
    if (inicio.estado === 'concluida') return json({ concluido: true });
    iniciada = true;
    if (req.method === 'POST') {
      const bytes = await validarImagem(await lerCorpo(req), req.headers.get('content-type'));
      const caminho = pedido + '/' + id + '.jpg';
      const { error } = await servidor.storage.from(bucket).upload(caminho, bytes,
        { contentType: 'image/jpeg', cacheControl: '0', upsert: false });
      if (error) falhar('Não foi possível guardar o arquivo. Atualize o pedido antes de tentar novamente.', 503);
      await conferirSessao();
      await operar('concluir', { p_tamanho: bytes.length, p_sha256: await digest(bytes) });
    } else await operar('concluir');
    iniciada = false;
    await limparObsoletos();
    return json({ concluido: true });
  } catch (erro) {
    if (iniciada && parametros) {
      await servidor.rpc('operar_comprovante', { ...parametros, p_acao: 'falhar' });
      await limparObsoletos();
    }
    // Nunca devolver erros internos, caminhos privilegiados ou credenciais.
    return json({ erro: erro.status ? erro.message : 'Não foi possível conferir o comprovante. Atualize o pedido.' }, erro.status || 503);
  }
});
