// Servidor opcional de prévia local. Sem dependências e sem backend de pedidos.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

// A raiz é a pasta deste arquivo; o servidor só escuta a própria máquina.
const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 5173);
const loginLocal = process.argv.includes('--login-local');
const catalogoDemo = process.argv.includes('--catalogo-demo');
let configuracaoLogin;
if (loginLocal) {
  try {
    // A saída contém segredos: extrair só URL/chave pública, sem gravar ou imprimir.
    const resultado = JSON.parse(execFileSync(process.execPath, [
      path.join(root, 'node_modules/supabase/dist/supabase.js'),
      'status', '--output-format', 'json',
    ], {
      cwd: root, encoding: 'utf8', windowsHide: true, timeout: 20000,
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1', DO_NOT_TRACK: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    }));
    const estado = resultado.env || resultado.data?.env || resultado.result?.env || resultado;
    if (new URL(estado.API_URL).origin !== 'http://127.0.0.1:54321' ||
        !estado.PUBLISHABLE_KEY?.startsWith('sb_publishable_')) throw new Error();
    configuracaoLogin = {
      habilitada: true, ambiente: 'local', url: estado.API_URL,
      chavePublicavel: estado.PUBLISHABLE_KEY,
      // Chave pública oficial de TESTE, somente com API/servidor em loopback.
      captchaSitekey: '1x00000000000000000000AA',
      // O modo de regressão conserva o catálogo fictício, sem alterar o padrão da loja local.
      catalogoLocal: !catalogoDemo,
      pagamentosHabilitados: !catalogoDemo,
    };
  } catch {
    console.error('Supabase local indisponível. Inicie com npm.cmd run banco:iniciar antes de abrir o login local.');
    process.exit(1);
  }
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.md': 'text/plain; charset=utf-8',
};
// Uma única política de origem: o HTML público. Loopback só aparece na resposta
// do servidor --login-local; nunca é gravado no index ou no pacote de publicação.
const htmlPublico = await readFile(path.join(root, 'index.html'), 'utf8');
const metaCsp = htmlPublico.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"\s*\/>/);
if (!metaCsp) throw new Error('Política de conteúdo ausente no index.html.');
const politica = loginLocal ? metaCsp[1]
  .replaceAll('https://emzmtlpibcripzhzgrgx.supabase.co', 'http://127.0.0.1:54321')
  .replaceAll('wss://emzmtlpibcripzhzgrgx.supabase.co', 'ws://127.0.0.1:54321') : metaCsp[1];
const server = http.createServer(async (request, response) => {
  response.setHeader('Content-Security-Policy', politica + "; frame-ancestors 'none'");
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  // A prévia só entrega arquivos. Não recebe pedidos, uploads ou alterações de dados.
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' });
    response.end();
    return;
  }
  try {
    // Normaliza o caminho e bloqueia pastas ocultas e saídas da pasta do projeto.
    const requested = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if ((loginLocal || catalogoDemo) && requested === '/js/configuracao-autenticacao.js') {
      const codigo = 'window.LuaKids.configuracaoAutenticacao = Object.freeze(' +
        JSON.stringify(configuracaoLogin || { habilitada: false, catalogoDemonstrativo: true }) + ');';
      response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8',
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      response.end(request.method === 'HEAD' ? undefined : codigo);
      return;
    }
    if (
      requested.includes('\0') ||
      requested.split(/[\\/]/).some((part) => part.startsWith('.') && part !== '')
    )
      throw new Error('Forbidden');
    const filename = path.resolve(root, '.' + (requested === '/' ? '/index.html' : requested));
    if (!filename.startsWith(root + path.sep)) throw new Error('Forbidden');
    // Extensões permitidas têm um tipo explícito, evitando interpretação indevida.
    const type = types[path.extname(filename).toLowerCase()];
    if (!type) throw new Error('Forbidden');
    const data = loginLocal && filename === path.join(root, 'index.html')
      ? Buffer.from(htmlPublico.replace(metaCsp[0], metaCsp[0].replace(metaCsp[1], politica)), 'utf8')
      : await readFile(filename);
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Arquivo não encontrado.');
  }
});
server.on('error', (error) => {
  console.error('Não foi possível iniciar a prévia:', error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () =>
  console.log(
    `Lua Kids: http://127.0.0.1:${port}\nEncerre com Ctrl+C. ${loginLocal ? 'Login conectado somente ao Supabase local. Use números fictícios.' : catalogoDemo ? 'Esta prévia usa produtos e pedidos de demonstração.' : 'Catálogo público online; pedidos e painel demonstrativos. Sem Docker.'}`,
  ),
);
