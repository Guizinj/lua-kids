/** Confere a entrega gerada e as barreiras contra incluir arquivos privados. Sem rede/banco. */
const fs = require('node:fs'), path = require('node:path');
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const { gerarSite, conferirTexto, removerGerado } = require('../ferramentas/apoio/pacote-publico.cjs');
const { obterCabecalhos } = require('../ferramentas/apoio/cabecalhos-seguranca.cjs');
const raiz = path.resolve(__dirname, '..'), pacote = path.join(raiz, 'publicacao');
const temporario = path.join(raiz, '.cache/publicacao', randomUUID());
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function listar(pasta, prefixo = '') {
  return fs.readdirSync(pasta).sort().flatMap(nome => {
    const caminho = path.join(pasta, nome), entrada = fs.lstatSync(caminho);
    assert.ok(!entrada.isSymbolicLink());
    return entrada.isDirectory() ? listar(caminho, prefixo + nome + '/') : [prefixo + nome];
  });
}
try {
  assert.deepEqual(fs.readdirSync(pacote).sort(), ['COMECE-AQUI.txt', 'CONFIGURACAO.md', 'manifesto.json', 'site', 'vercel.json']);
  const manifesto = JSON.parse(fs.readFileSync(path.join(pacote, 'manifesto.json')));
  assert.equal(manifesto.gerador, 'lua-kids-pacote-publico');
  assert.deepEqual(listar(path.join(pacote, 'site')).map(f => 'site/' + f).sort(), manifesto.arquivos.map(a => a.arquivo).sort());
  for (const a of manifesto.arquivos) {
    assert.match(a.arquivo, /^site\/(?:index\.html|(?:js|estilos|recursos)\/)/);
    assert.ok(!/\.\.|(?:^|\/)(?:\.git|\.env|node_modules|supabase|testes|ferramentas|catalogo)(?:\/|$)/i.test(a.arquivo));
    const bytes = fs.readFileSync(path.join(pacote, a.arquivo));
    assert.equal(hash(bytes), a.sha256);
    assert.equal(hash(fs.readFileSync(path.join(raiz, a.arquivo.slice(5)))), a.sha256, 'Pacote desatualizado: ' + a.arquivo);
    if (/\.(html|js|css|svg|txt)$/.test(a.arquivo)) conferirTexto(bytes.toString('utf8'), a.arquivo);
  }
  const vercel = JSON.parse(fs.readFileSync(path.join(pacote, 'vercel.json')));
  assert.equal(vercel.outputDirectory, 'site');
  assert.equal(vercel.installCommand, ''); assert.equal(vercel.buildCommand, '');
  assert.deepEqual(vercel.headers, [{ source: '/(.*)', headers: obterCabecalhos() }]);
  console.log('OK: todos os arquivos da entrega correspondem às fontes; somente site/ é saída pública, com cinco cabeçalhos.');

  const origem = path.join(temporario, 'origem'), destino = path.join(temporario, 'saida');
  fs.mkdirSync(origem, { recursive: true });
  for (const pasta of ['js', 'estilos', 'recursos', 'supabase', 'testes']) fs.mkdirSync(path.join(origem, pasta));
  fs.writeFileSync(path.join(origem, 'index.html'), '<script src="js/app.js"></script>');
  fs.writeFileSync(path.join(origem, 'js/app.js'), 'window.aplicacao = true;');
  for (const arquivo of ['.env', 'supabase/backup.json', 'testes/fixture.json', 'clientes.csv'])
    fs.writeFileSync(path.join(origem, arquivo), 'fixture privada que não pode entrar na entrega');
  gerarSite(origem, destino);
  assert.deepEqual(listar(destino), ['site/index.html', 'site/js/app.js']);
  const valorFicticio = 'sb_secret_' + 'x'.repeat(32);
  fs.writeFileSync(path.join(origem, 'js/app.js'), 'window.chave = "' + valorFicticio + '";');
  assert.throws(() => gerarSite(origem, path.join(temporario, 'invalido')), /Possível credencial privada/);
  const jwtFicticio = 'eyJ' + 'a'.repeat(30) + '.' + 'b'.repeat(30) + '.' + 'c'.repeat(30);
  for (const texto of [jwtFicticio, '-----BEGIN PRIVATE KEY-----', 'TWILIO_AUTH_TOKEN="' + 'x'.repeat(32) + '"'])
    assert.throws(() => conferirTexto(texto, 'fixture.js'), /Possível credencial privada/);
  assert.throws(() => removerGerado(raiz, raiz, 'publicacao'), /Remoção fora/);
  assert.throws(() => removerGerado(raiz, path.join(raiz, 'supabase'), 'temporario'), /Remoção fora/);
  console.log('OK: arquivos privados excluídos; credenciais fictícias detectadas sem impressão; remoção fora da saída bloqueada.');
  fs.writeFileSync(path.join(raiz, 'supabase/evidencias/20261207_pacote_publicacao.json'), JSON.stringify({
    data: new Date().toISOString(), resultado: 'aprovado', arquivosPublicos: manifesto.arquivos.length,
    arquivosCorrespondemAsFontes: true, cabecalhos: 5, fixturesPrivadasExcluidas: true,
    credenciaisFicticiasBloqueadas: true, remocaoForaDaSaidaBloqueada: true, redeBancoMensagens: false,
    limites: ['Busca por padrões conhecidos, sem garantia de detectar todo dado sensível.', 'Fluxos autenticados no endereço novo exigem configuração e conferência manual; regressão dos comprovantes permanece pendente.'],
  }, null, 2) + '\n');
} finally {
  removerGerado(raiz, temporario, 'temporario');
}
