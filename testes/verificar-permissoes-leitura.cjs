/** Somente leitura de permissões e recusas anônimas. Nunca migra, cria contas ou altera pedidos. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { executarSqlLocal, obterAmbienteLocal } = require('../ferramentas/apoio/supabase-local.cjs');
const raiz = path.resolve(__dirname, '..'), online = process.argv.includes('--online');
const projeto = 'emzmtlpibcripzhzgrgx';
const nomes = ['catalogo','perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes',
  'administracao_pedidos','cancelamento_pedidos','andamento_pedidos','atualizacoes_contas','entregas_pedidos',
  'comprovantes_pedidos','pagamentos_pedidos','motivos_pedidos','reforco_seguranca'];
function consultar(sql) {
  if (!online) return JSON.parse(executarSqlLocal(sql, { somenteLeitura: true })).rows;
  try {
    return JSON.parse(execFileSync(process.execPath, [path.join(raiz,'node_modules/supabase/dist/supabase.js'),
      '--output-format','json','db','query','--remote='+projeto,'--read-only','--',sql], {
      cwd:raiz,encoding:'utf8',windowsHide:true,timeout:90000,stdio:['ignore','pipe','pipe'],
      env:{...process.env,SUPABASE_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1'},
    })).rows;
  } catch { throw new Error('Consulta somente leitura não concluída; dados e credenciais omitidos.'); }
}
(async()=>{
  let url,chave;
  if(online){const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(path.join(raiz,'js/configuracao.js'),'utf8'),c);
    const publico=c.window.LuaKids.configuracao.SUPABASE;
    assert.equal(publico.URL,'https://'+projeto+'.supabase.co');assert.ok(publico.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));
    url=publico.URL;chave=publico.CHAVE_PUBLICAVEL;
  }else{const a=obterAmbienteLocal();url=a.url;chave=a.chave;}
  const auditorias={};let indicadores=0;
  for(const nome of nomes){const sql=fs.readFileSync(path.join(raiz,'supabase/verificacoes/'+nome+'.sql'),'utf8');
    const r=consultar(sql);assert.equal(r.length,1,nome);assert.ok(Object.values(r[0]).every(v=>v===true),'Indicador recusado: '+nome);
    auditorias[nome]=r[0];indicadores+=Object.keys(r[0]).length;console.log('OK: '+nome);
  }
  const recusas=[];
  for(const tabela of ['perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','itens_pedidos_clientes','entregas_pedidos','comprovantes_pedidos','atualizacoes_contas']){
    const r=await fetch(url+'/rest/v1/'+tabela+'?select=*&limit=0',{headers:{apikey:chave},redirect:'error',signal:AbortSignal.timeout(15000)});
    assert.ok([401,403].includes(r.status),'Visitante não deve consultar '+tabela);recusas.push({tabela,status:r.status});
    await r.body?.cancel();
  }
  // Token fabricado, sem assinatura válida. O teste só tenta uma leitura sem linhas.
  const codificar=valor=>Buffer.from(JSON.stringify(valor)).toString('base64url');
  const forjado=codificar({alg:'HS256',typ:'JWT'})+'.'+codificar({role:'service_role',sub:'00000000-0000-4000-8000-000000000000',exp:Math.floor(Date.now()/1000)+3600})+'.assinatura-invalida';
  const tentativa=await fetch(url+'/rest/v1/pedidos_clientes?select=codigo&limit=0',{
    headers:{apikey:chave,Authorization:'Bearer '+forjado},redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.ok([401,403].includes(tentativa.status),'Declarar service_role sem assinatura não pode conceder acesso.');
  await tentativa.body?.cancel();
  const evidencia={data:new Date().toISOString(),resultado:'aprovado',ambiente:online?'Supabase online conhecido, somente leitura':'Docker local, somente leitura',
    auditorias,indicadores,recusas,jwtForjadoRecusado:{status:tentativa.status},escritas:0,mensagensEnviadas:0,
    limites:['Metadados e recusa anônima não substituem tentativas autenticadas A/B/administrador.','Não verifica invasão das contas dos provedores, carga, SMS ou restauração de backup.']};
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261209_permissoes_'+(online?'online':'local')+'.json'),JSON.stringify(evidencia,null,2)+'\n');
  console.log('OK: '+nomes.length+' auditorias, '+indicadores+' indicadores e '+recusas.length+' recusas anônimas; nenhuma escrita.');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
