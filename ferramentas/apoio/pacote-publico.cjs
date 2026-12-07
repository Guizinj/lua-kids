/** Distribuição por lista permitida; nunca percorre a raiz inteira do projeto. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const entradas = ['index.html', 'js', 'estilos', 'recursos'];
const segredo = /sb_secret_[A-Za-z0-9_-]{16,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{16,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:TWILIO_AUTH_TOKEN|SUPABASE_SERVICE_ROLE_KEY|TURNSTILE_SECRET_KEY)\s*[:=]\s*["'][A-Za-z0-9_-]{16,}/i;

function conferirTexto(texto, arquivo) {
  // Informar somente o nome do arquivo; nunca o trecho que contém o segredo.
  assert.ok(!segredo.test(texto), 'Possível credencial privada em ' + arquivo + '. Pacote interrompido.');
}
function gerarSite(raiz, destino) {
  const arquivos = [];
  function copiar(relativo) {
    const origem = path.join(raiz, relativo), entrada = fs.lstatSync(origem);
    assert.ok(!entrada.isSymbolicLink(), 'Atalhos não são permitidos no pacote.');
    assert.ok(!path.basename(relativo).startsWith('.'), 'Arquivo oculto não permitido no pacote.');
    if (entrada.isDirectory()) {
      for (const nome of fs.readdirSync(origem).sort()) copiar(path.join(relativo, nome));
      return;
    }
    if (!/\.(html|js|css|png|jpg|jpeg|webp|svg|woff2)$/i.test(relativo) &&
        !/^LICENCA-[A-Z0-9-]+\.txt$/i.test(path.basename(relativo))) return;
    const bytes = fs.readFileSync(origem);
    if (/\.(html|js|css|svg|txt)$/i.test(relativo)) conferirTexto(bytes.toString('utf8'), relativo);
    const arquivo = 'site/' + relativo.split(path.sep).join('/');
    const alvo = path.join(destino, arquivo);
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    fs.writeFileSync(alvo, bytes);
    arquivos.push({ arquivo, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  for (const relativo of entradas) copiar(relativo);
  const html = fs.readFileSync(path.join(destino, 'site/index.html'), 'utf8');
  for (const [, referencia] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (/^(?:https?:|#)/.test(referencia)) continue;
    const recurso = path.resolve(destino, 'site', referencia.split(/[?#]/)[0]);
    assert.ok(recurso.startsWith(path.resolve(destino, 'site') + path.sep) && fs.statSync(recurso).isFile(),
      'Recurso ausente ou fora do site.');
  }
  return arquivos;
}
function removerGerado(raiz, alvo, tipo) {
  const resolvido = path.resolve(alvo), base = path.resolve(raiz);
  const permitido = tipo === 'publicacao'
    ? resolvido === path.join(base, 'publicacao')
    : resolvido.startsWith(path.join(base, '.cache', 'publicacao') + path.sep);
  assert.ok(permitido, 'Remoção fora da pasta gerada bloqueada.');
  if (!fs.existsSync(resolvido)) return;
  assert.ok(!fs.lstatSync(resolvido).isSymbolicLink(), 'Não remover pasta gerada que seja um atalho.');
  if (tipo === 'publicacao') {
    const manifesto = JSON.parse(fs.readFileSync(path.join(resolvido, 'manifesto.json'), 'utf8'));
    assert.equal(manifesto.gerador, 'lua-kids-pacote-publico', 'A pasta não pertence ao gerador.');
  }
  fs.rmSync(resolvido, { recursive: true, force: true });
}
module.exports = { gerarSite, conferirTexto, removerGerado };
