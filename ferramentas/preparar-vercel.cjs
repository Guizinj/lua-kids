/** Distribuição estática mínima da Lua Kids. Só empacota; não publica nada. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const raiz = path.resolve(__dirname, '..');
const pacote = path.join(raiz, '.cache/vercel', randomUUID(), 'Lua-Kids-vercel');
const pastaSaida = path.join(raiz, 'deploy');
const temporario = path.join(pastaSaida, 'Lua-Kids-vercel-' + randomUUID() + '.zip');
const destino = path.join(pastaSaida, 'Lua-Kids-vercel.zip');
const arquivos = [];
function copiar(relativo) {
  const origem = path.join(raiz, relativo), entrada = fs.lstatSync(origem);
  assert.ok(!entrada.isSymbolicLink(), 'Não incluir atalhos para outros arquivos.');
  if (entrada.isDirectory()) {
    for (const nome of fs.readdirSync(origem).sort()) copiar(path.join(relativo, nome));
    return;
  }
  // Sem docs internos, mapas de fonte ou arquivos de desenvolvimento.
  if (!/\.(html|js|css|png|jpg|jpeg|webp|svg|woff2)$/i.test(relativo) &&
      !/^LICENCA-[A-Z0-9-]+\.txt$/i.test(path.basename(relativo))) return;
  const bytes = fs.readFileSync(origem), arquivo = 'site/' + relativo.replaceAll('\u005c', '/');
  const alvo = path.join(pacote, arquivo);
  fs.mkdirSync(path.dirname(alvo), { recursive: true });
  fs.writeFileSync(alvo, bytes);
  arquivos.push({ arquivo, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
}
function escrever(nome, texto) { fs.writeFileSync(path.join(pacote, nome), texto, 'utf8'); }
try {
  for (const relativo of ['index.html', 'js', 'estilos', 'recursos']) copiar(relativo);
  escrever('vercel.json', JSON.stringify({
    $schema: 'https://openapi.vercel.sh/vercel.json',
    framework: null, installCommand: '', buildCommand: '', outputDirectory: 'site',
  }, null, 2) + '\n');
  escrever('COMECE-AQUI.txt', `LUA KIDS — PACOTE PARA VERCEL

1. Extraia o ZIP inteiro. A pasta Lua-Kids-vercel contém vercel.json e site/.
2. Publique ESSA PASTA RAIZ, onde está vercel.json. Não publique o ZIP diretamente.
   Pode usar um repositório contendo apenas essa pasta ou a Vercel CLI.
3. Pela CLI, abra o terminal nessa pasta e execute: npx vercel
   Você escolherá sua conta/projeto. O comando publica; use somente quando quiser.
4. Para importar um repositório no painel, selecione a pasta como Root Directory.
   Framework Preset: Other. Output Directory: site.
   Instalação e build vazios: vercel.json já define essas opções.
   Não precisa instalar as ferramentas npm deste projeto, Docker ou Supabase CLI.

O QUE ESTÁ INCLUÍDO
Site estático em site/: HTML, JavaScript, CSS, imagens, fonte, SDK e licenças.
Catálogo/fotos vêm do Supabase online e precisam de internet/projeto ativo.
Configuração da Vercel, este guia e manifesto com hashes ficam fora da saída pública.
Não há backend próprio, banco local, node_modules, .env ou segredos neste pacote.
Chaves publicáveis/Sitekey identificam serviços; não são segredos de servidor.
O Supabase permanece hospedado separadamente; este ZIP não migra nem configura o banco.

ANTES DE TESTAR LOGIN NA VERCEL
O código atual autoriza o acesso online somente em:
https://guizinj.github.io/lua-kids/#/entrar (sem parâmetro extra)
Nos demais endereços, incluindo a Vercel, a vitrine abre com pedidos/painel
demonstrativos. Isso não comprova que o login real está funcionando na Vercel.
Quando tiver o endereço fixo da Vercel (ou domínio próprio):
- Autorizar a origem/caminho exatos em site/js/configuracao-autenticacao.js
  E na guarda de site/js/servicos/autenticacao.js. Na Vercel a raiz costuma ser /.
- Cadastrar o hostname exato no widget Turnstile do Cloudflare. Não usar
  uma liberação ampla para todos os projetos *.vercel.app.
- Revisar URLs do Supabase para esse destino e adicionar a origem exata da Vercel
  em ORIGENS_LOJA, preservando as origens que ainda estiverem em uso.
  Comprovantes já estão habilitados no GitHub Pages; a Vercel exige essa revisão.
- Publicar novamente e conferir CAPTCHA/cadastro/senha/recuperação nesse endereço.
Não colocar Auth Token da Twilio, Secret key do Turnstile ou chave secreta
do Supabase nos arquivos públicos. Não usar códigos/chaves de teste do Docker online.

Esta versão é de avaliação. Realtime e comprovantes online continuam pendentes.
Nenhuma publicação, conta, pedido ou SMS real foi feito ao gerar este ZIP.
Rotas usam #; não é necessário redirecionar todos os arquivos para index.html.

Referências oficiais:
https://vercel.com/docs/project-configuration/vercel-json
https://vercel.com/docs/cli/deploy
https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/
`);
  escrever('manifesto.json', JSON.stringify({ geradoEm: new Date().toISOString(), finalidade: 'Pacote estático Vercel, sem publicação', arquivos }, null, 2) + '\n');
  fs.mkdirSync(pastaSaida, { recursive: true });
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', ['-NoProfile', '-Command',
      'Compress-Archive -LiteralPath $env:LUA_KIDS_VERCEL_PASTA -DestinationPath $env:LUA_KIDS_VERCEL_ZIP -CompressionLevel Optimal -ErrorAction Stop'], {
      windowsHide: true, stdio: 'pipe', timeout: 60000,
      env: { ...process.env, LUA_KIDS_VERCEL_PASTA: pacote, LUA_KIDS_VERCEL_ZIP: temporario },
    });
  } else {
    execFileSync('zip', ['-qr', temporario, 'Lua-Kids-vercel'], { cwd: path.dirname(pacote), stdio: 'pipe', timeout: 60000 });
  }
  fs.renameSync(temporario, destino);
  console.log('Pacote pronto: deploy/Lua-Kids-vercel.zip');
  console.log('Site estático com vercel.json e instruções. Login na Vercel exige autorizar seu futuro domínio.');
} catch (erro) {
  console.error('Não foi possível preparar o ZIP Vercel:', erro.code || erro.message);
  process.exitCode = 1;
}
