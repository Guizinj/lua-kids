/** Ajuste de ACL pelo proprietário das extensões, exclusivamente no Docker Lua Kids. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {obterAmbienteLocal,raiz}=require('./apoio/supabase-local.cjs');
try {
  obterAmbienteLocal();
  const nomes=execFileSync('docker',['ps','--format','{{.Names}}'],{encoding:'utf8',windowsHide:true})
    .trim().split(/\r?\n/).filter(n=>/^supabase-lua-kids-database-/.test(n));
  assert.equal(nomes.length,1);
  for(const arquivo of ['20261121000400_restringir_extensoes_da_coleta.sql','20261121000500_permitir_disparo_privado_da_coleta.sql','20261121000600_permitir_trabalhador_http_da_coleta.sql'])
    execFileSync('docker',['exec','-i',nomes[0],'psql','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-1'],{
      input:fs.readFileSync(path.join(raiz,'supabase/migrations',arquivo),'utf8'),encoding:'utf8',windowsHide:true,
      stdio:['pipe','pipe','pipe'],timeout:30000,
    });
  console.log('Concessões das extensões locais preparadas pelo proprietário. Execute banco:migrar para aplicar/conferir o histórico; sem operação online.');
} catch {console.error('Não foi possível preparar as extensões locais. Confira Docker e a migração inicial da coleta. Nenhuma credencial é exibida.');process.exitCode=1;}
