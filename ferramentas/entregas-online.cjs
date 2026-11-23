/** Aplica somente entregas ao desenvolvimento online conhecido, sem importar dados locais. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process'),{createHash,randomUUID}=require('node:crypto');
const raiz=path.resolve(__dirname,'..'),projeto='emzmtlpibcripzhzgrgx',origem='https://'+projeto+'.supabase.co';
const pasta=path.join(raiz,'.cache/entregas-online'),arquivoEvidencia=path.join(raiz,'supabase/evidencias/20261123_entregas_online.json');
const anteriores=JSON.parse(fs.readFileSync(path.join(raiz,'supabase/evidencias/20261122_comprovantes_online.json'),'utf8'));
const novas=['20261123000000_criar_entregas_pedidos.sql','20261123000100_conferir_porta_rastreamento.sql','20261123000200_sinalizar_conflito_entrega.sql'];
const nomes=[...anteriores.migracoes.map(m=>m.nome),...novas],versoes=nomes.map(n=>n.slice(0,14));
assert.equal(nomes.length,15);assert.equal(anteriores.projeto,projeto);
const hash=b=>createHash('sha256').update(b).digest('hex');
const contexto={window:{}};vm.runInNewContext(fs.readFileSync(path.join(raiz,'js/configuracao.js'),'utf8'),contexto);
const publico=contexto.window.LuaKids.configuracao.SUPABASE;assert.equal(publico.URL,origem);assert.equal(publico.AMBIENTE,'desenvolvimento');
const evidencia=fs.existsSync(arquivoEvidencia)?JSON.parse(fs.readFileSync(arquivoEvidencia,'utf8')):{projeto,ambiente:'Supabase online de desenvolvimento',resultado:'em preparação',simulacoes:[],chamadasDiretas:[],limites:[
 'Nenhum cliente, pedido, entrega ou administrador criado/importado; Auth/Verify/CAPTCHA permanecem inalterados.',
 'A/B/admin autenticados no projeto hospedado aguardam ativar o login; a evidência local não comprova autorização online.',
 'Somente três migrações de entregas; cinco migrações anteriores de Realtime/coleta seguem pendentes online.',
 'Não publica o frontend nem ativa o login; a prévia estática continua demonstrativa.',
]};
const salvar=()=>{evidencia.atualizadoEm=new Date().toISOString();fs.writeFileSync(arquivoEvidencia,JSON.stringify(evidencia,null,2)+'\n');};
function cli(args){try{return JSON.parse(execFileSync(process.execPath,[path.join(raiz,'node_modules/supabase/dist/supabase.js'),'--output-format','json',...args],{cwd:raiz,encoding:'utf8',windowsHide:true,timeout:90000,stdio:['ignore','pipe','pipe'],env:{...process.env,SUPABASE_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1'}}));}catch{throw Error('CLI não concluiu; dados de conexão e credenciais omitidos.');}}
const consultar=q=>cli(['db','query','--remote='+projeto,'--read-only','--',q]).rows;
function estado(){return consultar(`select
 (select jsonb_agg(version order by version) from supabase_migrations.schema_migrations) as versoes,
 (select jsonb_agg(tablename order by tablename) from pg_tables where schemaname='public') as publicas,
 (select jsonb_agg(tablename order by tablename) from pg_tables where schemaname='privado') as privadas,
 (select count(*) from auth.users) as contas`)[0];}
function conferirEscopo(e){
 assert.ok(e.versoes.length>=12&&e.versoes.length<=15);assert.deepEqual(e.versoes,versoes.slice(0,e.versoes.length));assert.equal(e.contas,0,'Há contas online: revisar antes de continuar.');
 const publicas=[...anteriores.depois.publicas],privadas=[...anteriores.depois.privadas];
 if(e.versoes.length>12){publicas.push('entregas_pedidos');privadas.push('alteracoes_entregas_pedidos');}
 assert.deepEqual(e.publicas,publicas.sort());assert.deepEqual(e.privadas,privadas.sort());
 const tabelas=[...e.publicas.filter(t=>!['produtos','fotos_produtos'].includes(t)).map(t=>'public.'+t),...e.privadas.map(t=>'privado.'+t)];
 const r=consultar('select '+tabelas.map(t=>`(select count(*) from ${t}) as ${t.replace('.','_')}`).join(','))[0];
 assert.ok(Object.values(r).every(n=>n===0),'Há dados de negócio online: revisar antes de continuar.');return r;
}
const patrimonio=()=>consultar(`select
 (select md5(jsonb_agg(to_jsonb(p) order by id)::text) from public.produtos p) as produtos,
 (select md5(jsonb_agg(to_jsonb(f) order by produto_id,ordem)::text) from public.fotos_produtos f) as fotos,
 (select md5(jsonb_agg(to_jsonb(b) order by id)::text) from storage.buckets b) as buckets,
 (select md5(jsonb_agg(to_jsonb(o) order by id)::text) from storage.objects o) as objetos`)[0];
function preparar(){
 const local=JSON.parse(fs.readFileSync(path.join(raiz,'supabase/evidencias/20261123_entregas_locais.json'),'utf8'));assert.equal(local.resultado,'aprovado');assert.equal(local.dadosAnterioresPreservados,true);
 const destino=path.join(pasta,'supabase/migrations');fs.mkdirSync(destino,{recursive:true});assert.ok(fs.readdirSync(destino).every(n=>nomes.includes(n)));
 evidencia.migracoes=nomes.map((nome,i)=>{const a='supabase/migrations/'+nome,b=fs.readFileSync(path.join(raiz,a)),sha256=hash(b);assert.equal(sha256,i<12?anteriores.migracoes[i].sha256:local.sha256[a],'SQL diverge do conjunto testado.');fs.writeFileSync(path.join(destino,nome),b);return{nome,sha256};});
 fs.writeFileSync(path.join(pasta,'supabase/config.toml'),'project_id = "lua-kids-entregas-online"\n[db.seed]\nenabled = false\nsql_paths = []\n');
}
function simular(){
 preparar();const e=estado();conferirEscopo(e);
 if(!evidencia.antes){evidencia.antes=e;evidencia.patrimonioAntes=patrimonio();salvar();}
 assert.deepEqual(patrimonio(),evidencia.patrimonioAntes);
 const r=cli(['db','push','--workdir',pasta,'--remote='+projeto,'--skip-vault','--dry-run']);
 assert.equal(r.target.project_ref,projeto);assert.deepEqual(r.migrations||[],nomes.slice(e.versoes.length));assert.deepEqual(r.seeds||[],[]);assert.deepEqual(r.roles||[],[]);
 evidencia.simulacoes.push({data:new Date().toISOString(),migracoes:r.migrations||[],upToDate:r.upToDate});salvar();return r;
}
async function pedir(rota,{metodo='GET',corpo,token}={}){
 const r=await fetch(origem+rota,{method:metodo,headers:{apikey:publico.CHAVE_PUBLICAVEL,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:corpo===undefined?undefined:JSON.stringify(corpo),redirect:'error',signal:AbortSignal.timeout(20000)});
 const texto=await r.text();let dados;try{dados=texto?JSON.parse(texto):null;}catch{throw Error('Resposta inesperada; conteúdo omitido.');}
 evidencia.chamadasDiretas.push({data:new Date().toISOString(),metodo,rota:rota.split('?')[0],status:r.status,codigo:dados?.code||null,credencial:token?'JWT inválido de teste':'chave publicável, sem sessão'});salvar();return{status:r.status,dados};
}
async function conferir(){
 const e=estado();conferirEscopo(e);assert.deepEqual(e.versoes,versoes);assert.deepEqual(patrimonio(),evidencia.patrimonioAntes);
 evidencia.auditoria=consultar(fs.readFileSync(path.join(raiz,'supabase/verificacoes/entregas_pedidos.sql'),'utf8'))[0];assert.ok(Object.values(evidencia.auditoria).every(x=>x===true));
 const id=randomUUID();
 for(const metodo of['GET','POST','PATCH','DELETE']){
  const r=await pedir('/rest/v1/entregas_pedidos'+(['PATCH','DELETE'].includes(metodo)?'?pedido_id=eq.'+id:''),{metodo,corpo:['POST','PATCH'].includes(metodo)?{pedido_id:id,tipo_transporte:'correios'}:undefined});assert.ok([401,403].includes(r.status));assert.equal(r.dados.code,'42501');
 }
 const r=await pedir('/rest/v1/rpc/salvar_entrega_pedido',{metodo:'POST',corpo:{p_administrador_id:id,p_pedido_id:id,p_dados:{tipo:'correios'},p_versao_base:null}});assert.ok([401,403].includes(r.status));assert.equal(r.dados.code,'42501');
 assert.equal((await pedir('/rest/v1/entregas_pedidos?select=*',{token:'token-invalido-de-teste'})).status,401);
 assert.equal((await pedir('/rest/v1/alteracoes_entregas_pedidos?select=*')).status,404);
 for(const rota of['pedidos_clientes','itens_pedidos_clientes'])assert.ok([401,403].includes((await pedir('/rest/v1/'+rota+'?select=*&limit=1')).status));
 const auth=await pedir('/auth/v1/settings');assert.equal(auth.status,200);assert.equal(auth.dados.external.phone,false);evidencia.telefoneAuthDesativado=true;
 const catalogo=await pedir('/rest/v1/produtos?select=id,fotos_produtos(caminho)&order=id');assert.equal(catalogo.status,200);assert.equal(catalogo.dados.length,3);assert.equal(catalogo.dados.flatMap(p=>p.fotos_produtos).length,6);
 evidencia.depois=estado();evidencia.contagensFinais=conferirEscopo(evidencia.depois);evidencia.patrimonioDepois=patrimonio();assert.deepEqual(evidencia.patrimonioDepois,evidencia.patrimonioAntes);
 evidencia.versoesPendentes=fs.readdirSync(path.join(raiz,'supabase/migrations')).filter(n=>/^\d{14}_.*\.sql$/.test(n)&&!nomes.includes(n)).sort();
 simular();evidencia.resultado='preparação online aprovada para estrutura/metadados e recusa de visitante; clientes autenticados pendentes';salvar();
 console.log('Entregas preparadas online: 15 migrações, tabelas vazias, catálogo preservado e chamadas diretas recusadas sem login.');
}
(async()=>{
 const acao=process.argv[2]||'simular';assert.ok(['simular','migrar','conferir'].includes(acao));
 if(acao==='simular'){const r=simular();console.log('Simulação conferida: '+(r.migrations||[]).length+' migração(ões) de entregas pendente(s).');}
 if(acao==='migrar'){
  const plano=simular();if((plano.migrations||[]).length){const r=cli(['db','push','--workdir',pasta,'--remote='+projeto,'--skip-vault','--yes']);assert.equal(r.target.project_ref,projeto);}
  evidencia.aplicacao={data:new Date().toISOString(),migracoes:plano.migrations||[],semSeeds:true,semDadosImportados:true};salvar();await conferir();
 }
 if(acao==='conferir')await conferir();
})().catch(erro=>{evidencia.resultado='interrompido';evidencia.falha=erro.message;salvar();console.error(erro.message);process.exitCode=1;});
