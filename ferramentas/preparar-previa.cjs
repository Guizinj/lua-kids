/** Empacota somente arquivos públicos da loja para a apresentação em outro computador. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const raiz = path.resolve(__dirname, '..');
const pasta = path.join(raiz, '.cache/previas', randomUUID());
const destino = path.join(pasta, 'Lua-Kids');
const saida = path.join(raiz, 'previa');
const zipTemporario = path.join(saida, 'Lua-Kids-' + randomUUID() + '.zip');
const arquivoZip = path.join(saida, 'Lua-Kids-previa.zip');
const arquivos = [];

function copiar(relativo) {
  const origem = path.join(raiz, relativo), alvo = path.join(destino, relativo);
  const entrada = fs.lstatSync(origem);
  assert.ok(!entrada.isSymbolicLink(), 'A prévia não inclui atalhos para outros arquivos.');
  if (entrada.isDirectory()) {
    for (const nome of fs.readdirSync(origem).sort()) copiar(path.join(relativo, nome));
  } else if (/\.(html|js|mjs|css|jpg|jpeg|png|webp|svg|woff2|txt)$/i.test(relativo)) {
    const bytes = fs.readFileSync(origem);
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    fs.writeFileSync(alvo, bytes);
    arquivos.push({ arquivo: relativo.replaceAll('\\', '/'), bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex') });
  }
}

try {
  // Lista explícita: nunca copiar .cache, .git, .env, node_modules, banco ou ferramentas.
  for (const item of ['index.html', 'servidor.mjs', 'js', 'estilos', 'recursos']) copiar(item);
  fs.writeFileSync(path.join(destino, 'COMECE-AQUI.txt'), `LUA KIDS — PRÉVIA PARA APRESENTAÇÃO

1. Extraia o ZIP inteiro no Mac. Mantenha as pastas juntas.
2. Conecte o Mac à internet e abra index.html no navegador.
3. Você verá os três produtos e as fotos do Supabase online.

Catálogo, filtros, galeria, favoritos e sacola estão disponíveis.
No ícone de cliente, Minha conta reúne os dados, endereço e escolha de perfil demonstrativo.
Fechamento, pedidos, painel e anexos são demonstrações neste navegador.
Use nomes, telefones e endereços fictícios. Não há login por SMS nesta prévia.
Nenhum pedido, reserva de estoque ou comprovante é enviado ao banco online.
No painel, Entrega e rastreamento permite salvar o transporte e o rastreio de exemplo.
A cliente consulta os dados nos detalhes do mesmo pedido, neste navegador.
Preparar aviso pelo WhatsApp sugere um texto conforme o andamento e o transporte.
Você pode editar ou restaurar o texto antes de abrir o WhatsApp; o envio é manual.
O aviso de demonstração aparece fora do texto de atendimento, para aprovação.
Não envie mensagens de teste ao proprietário sem combinar com ele.

Não precisa de Docker, Supabase CLI ou npm install.
Os produtos/fotos precisam de internet e do projeto Supabase ativo.
Se aparecer indisponibilidade, confira a internet e clique em Tentar novamente.

Se seu navegador bloquear arquivos locais e você já tiver Node instalado:
abra o Terminal nesta pasta, execute node servidor.mjs e visite
http://127.0.0.1:5173 . Encerre com Ctrl+C.
Arquivo e endereço HTTP têm sacolas separadas; use o mesmo modo na reunião.

Para demonstrar: abra o vestido e adicione duas grades (10 vestidos/R$250).
Depois vá à sacola e ao fechamento. O pedido criado aparece no painel demo.
Confirmação, andamento e anexo alteram apenas esta demonstração.
Reiniciar demonstração, no rodapé, limpa somente os testes desta prévia.

Este pacote não contém banco Docker, segredos, contas ou pedidos deste PC.
Os dados do navegador deste PC não acompanham a cópia para o Mac.
Conferido em navegador Chromium no Windows; conferir no Mac antes da reunião.
`, 'utf8');
  fs.writeFileSync(path.join(destino, 'manifesto.json'), JSON.stringify({
    geradoEm: new Date().toISOString(), finalidade: 'Catálogo público online e demonstração sem Docker', arquivos,
  }, null, 2) + '\n');
  fs.mkdirSync(saida, { recursive: true });
  if (process.platform === 'win32') {
    // Os caminhos vão pelo ambiente, sem interpolar texto como comando PowerShell.
    execFileSync('powershell.exe', ['-NoProfile', '-Command',
      'Compress-Archive -LiteralPath $env:LUA_KIDS_PREVIA_PASTA -DestinationPath $env:LUA_KIDS_PREVIA_ZIP -CompressionLevel Optimal -ErrorAction Stop'], {
      windowsHide: true, stdio: 'pipe', timeout: 60000,
      env: { ...process.env, LUA_KIDS_PREVIA_PASTA: destino, LUA_KIDS_PREVIA_ZIP: zipTemporario },
    });
  } else {
    execFileSync('zip', ['-qr', zipTemporario, 'Lua-Kids'], { cwd: pasta, stdio: 'pipe', timeout: 60000 });
  }
  fs.renameSync(zipTemporario, arquivoZip);
  console.log('Prévia pronta: previa/Lua-Kids-previa.zip');
  console.log('Extraia no Mac e abra Lua-Kids/index.html com internet. Instruções em COMECE-AQUI.txt.');
} catch (erro) {
  console.error('Não foi possível preparar o ZIP:', erro.code || erro.message);
  process.exitCode = 1;
}
