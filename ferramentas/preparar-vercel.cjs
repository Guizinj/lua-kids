/** Gera distribuição mínima e ZIP. Não publica, migra banco ou configura domínio. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { obterCabecalhos } = require('./apoio/cabecalhos-seguranca.cjs');
const { gerarSite, conferirTexto, removerGerado } = require('./apoio/pacote-publico.cjs');
const raiz = path.resolve(__dirname, '..');
const github = process.argv.includes('--github-pages');
const nome = github ? 'Lua-Kids-github-pages' : 'Lua-Kids-vercel';
const trabalho = path.join(raiz, '.cache/publicacao', randomUUID());
const pacote = path.join(trabalho, nome);
const saida = path.join(raiz, 'deploy');
const zipTemporario = path.join(saida, nome + '-' + randomUUID() + '.zip');
const zipFinal = path.join(saida, nome + '.zip');
function escrever(arquivo, texto) {
  conferirTexto(texto, arquivo);
  fs.writeFileSync(path.join(pacote, arquivo), texto, 'utf8');
}
try {
  const arquivos = gerarSite(raiz, pacote);
  if (!github) {
    escrever('vercel.json', JSON.stringify({
      $schema: 'https://openapi.vercel.sh/vercel.json', framework: null,
      installCommand: '', buildCommand: '', outputDirectory: 'site',
      headers: [{ source: '/(.*)', headers: obterCabecalhos() }],
    }, null, 2) + '\n');
    escrever('CONFIGURACAO.md', fs.readFileSync(path.join(__dirname, 'modelos/CONFIGURACAO-DOMINIO.md'), 'utf8'));
  }
  escrever('COMECE-AQUI.txt', github ? `LUA KIDS — PACOTE PARA TESTES NO GITHUB PAGES

Publique somente o conteúdo de site/ na raiz do GitHub Pages já autorizado.
Mantenha index.html, js/, estilos/ e recursos/ juntos. Aguarde a publicação
e recarregue com Ctrl+F5. Este pacote não aplica migrações nem publica sozinho.
Não substituir uma versão atualizada por ZIP antigo.
Só site/ é público; instruções e manifesto são arquivos de entrega.
` : `LUA KIDS — DISTRIBUIÇÃO PARA A VERCEL

site/              Arquivos públicos da loja.
vercel.json        Configuração de saída e cabeçalhos para a Vercel.
CONFIGURACAO.md    Configurações e conferências antes de liberar para clientes.
manifesto.json    Relação e hashes dos arquivos gerados.

Publique esta pasta como projeto estático na Vercel, com saída site/.
Não envie a pasta completa de desenvolvimento. Não precisa de npm install.
Para outra hospedagem, envie somente site/ e configure os cabeçalhos no servidor.
Endereço de teste: https://lua-kids.vercel.app/
Login exige configuração dos serviços e republicação deste pacote: leia CONFIGURACAO.md.
Não há publicação automática, alteração de banco ou envio de mensagens ao gerar.
Esta pasta é gerada novamente a cada execução; mantenha as alterações no código de origem.
`);
  escrever('manifesto.json', JSON.stringify({
    gerador: 'lua-kids-pacote-publico', geradoEm: new Date().toISOString(),
    finalidade: github ? 'Teste no GitHub Pages' : 'Distribuição estática para Vercel; conferir CONFIGURACAO.md', arquivos,
  }, null, 2) + '\n');
  fs.mkdirSync(saida, { recursive: true });
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', ['-NoProfile', '-Command',
      'Compress-Archive -LiteralPath $env:LUA_KIDS_PUBLICACAO_PASTA -DestinationPath $env:LUA_KIDS_PUBLICACAO_ZIP -CompressionLevel Optimal -ErrorAction Stop'], {
      windowsHide: true, stdio: 'pipe', timeout: 60000,
      env: { ...process.env, LUA_KIDS_PUBLICACAO_PASTA: pacote, LUA_KIDS_PUBLICACAO_ZIP: zipTemporario },
    });
  } else {
    execFileSync('zip', ['-qr', zipTemporario, nome], { cwd: trabalho, stdio: 'pipe', timeout: 60000 });
  }
  if (!github) {
    const publicacao = path.join(raiz, 'publicacao');
    removerGerado(raiz, publicacao, 'publicacao');
    fs.renameSync(pacote, publicacao);
  }
  fs.renameSync(zipTemporario, zipFinal);
  console.log(github ? 'ZIP de testes: deploy/' + nome + '.zip' : 'Distribuição: publicacao/ | ZIP: deploy/' + nome + '.zip');
  console.log('Nenhuma publicação ou alteração no banco.');
} catch (erro) {
  console.error('Geração interrompida:', erro.code || erro.message);
  process.exitCode = 1;
} finally {
  removerGerado(raiz, trabalho, 'temporario');
  if (fs.existsSync(zipTemporario)) fs.unlinkSync(zipTemporario);
}
