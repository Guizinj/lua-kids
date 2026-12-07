/** Cabeçalhos do pacote estático, derivados da mesma CSP do index público. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
function obterCabecalhos() {
  const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8');
  const politica = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"\s*\/>/)?.[1];
  assert.ok(politica && !/unsafe-inline|unsafe-eval|localhost|127\.0\.0\.1|\*/.test(politica), 'CSP pública inválida.');
  return [
    { key: 'Content-Security-Policy', value: politica + "; frame-ancestors 'none'" },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  ];
}
module.exports = { obterCabecalhos };
