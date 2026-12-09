/** Promoção restrita da nova migração de segurança. Padrão: simular, sem escrita online. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{createHash,randomUUID}=require('node:crypto');
const {executarSqlLocal}=require('./apoio/supabase-local.cjs');
const raiz=path.resolve(__dirname,'..'),projeto='emzmtlpibcripzhzgrgx';
const nova='20261209000000_reforcar_sessoes_e_limitar_pedidos.sql';
const arquivo=path.join(raiz,'supabase/evidencias/20261209_reforco_seguranca_online.json');
const pasta=path.join(raiz,'.cache/seguranca-online'),ler=n=>fs.readFileSync(path.join(raiz,n),'utf8');
const hash=b=>createHash('sha256').update(b).digest('hex');
const antigas=JSON.parse(ler('supabase/evidencias/20261205_pagamentos_online.json')).migracoes;
assert.equal(antigas.length,18);
const evidencia=fs.existsSync(arquivo)?JSON.parse(fs.readFileSync(arquivo)): {projeto};
function cli(args){
 try{return JSON.parse(execFileSync(process.execPath,[path.join(raiz,'node_modules/supabase/dist/supabase.js'),'--output-format','json',...args],{
  cwd:raiz,encoding:'utf8',windowsHide:true,timeout:90000,stdio:['ignore','pipe','pipe'],
  env:{...process.env,SUPABASE_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1'},
 }));}catch{throw new Error('Operação online não concluída; credenciais e resposta bruta omitidas.');}
}
const consultar=s=>cli(['db','query','--remote='+projeto,'--read-only','--',s]).rows;
const salvar=()=>{evidencia.atualizadoEm=new Date().toISOString();fs.writeFileSync(arquivo,JSON.stringify(evidencia,null,2)+'\n')};
function patrimonio(){
 const tabelas=consultar("select schemaname||'.'||tablename as nome from pg_tables where schemaname in ('public','privado') order by 1").map(r=>r.nome);
 assert.ok(tabelas.length>10&&tabelas.every(t=>/^[a-z_]+\.[a-z_]+$/.test(t)));
 const todas=[...tabelas,'auth.users','auth.sessions','storage.objects','storage.buckets'];
 const resultado=consultar('select '+todas.map((t,i)=>`(select md5(coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text)::text,'[]')) from ${t} r) t${i}`).join(','))[0];
 const sequencia=consultar('select last_value::text,is_called from public.pedidos_clientes_numero_seq')[0];
 return {tabelas:Object.fromEntries(todas.map((t,i)=>[t,resultado['t'+i]])),sequencia};
}
function versoes(){return consultar('select version from supabase_migrations.schema_migrations order by version').map(r=>r.version);}
function provasLocais(){
 const e=JSON.parse(ler('supabase/evidencias/20261209_reforco_seguranca_local.json'));
 assert.equal(e.resultado,'aprovado');assert.equal(e.dadosAnterioresPreservados,true);
 assert.equal(e.sha256['supabase/migrations/'+nova],hash(ler('supabase/migrations/'+nova)),'Migração difere da testada.');
 const r=JSON.parse(executarSqlLocal(ler('supabase/verificacoes/reforco_seguranca.sql'),{somenteLeitura:true})).rows;
 assert.equal(r.length,1);assert.ok(Object.values(r[0]).every(v=>v===true),'Conferência local recusada.');
 return e;
}
function simular(){
 provasLocais();
 const destino=path.join(pasta,'preparacao-'+randomUUID()),migracoes=path.join(destino,'supabase/migrations');
 fs.mkdirSync(migracoes,{recursive:true});
 const nomes=[...antigas.map(m=>m.nome),nova].sort();
 for(const nome of nomes){
  const bytes=fs.readFileSync(path.join(raiz,'supabase/migrations',nome));
  if(nome!==nova)assert.equal(hash(bytes),antigas.find(m=>m.nome===nome).sha256,'Migração antiga divergente.');
  fs.writeFileSync(path.join(migracoes,nome),bytes);
 }
 fs.writeFileSync(path.join(destino,'supabase/config.toml'),'project_id = "lua-kids-seguranca-online"\n[db.seed]\nenabled = false\nsql_paths = []\n');
 const aplicadas=versoes(),atuais=antigas.map(m=>m.nome.slice(0,14)).sort();
 const concluida=aplicadas.includes(nova.slice(0,14));
 assert.deepEqual(aplicadas,concluida?[...atuais,nova.slice(0,14)].sort():atuais,'Histórico online fora do escopo.');
 const plano=cli(['db','push','--workdir',destino,'--remote='+projeto,'--skip-vault','--include-all','--dry-run']);
 assert.equal(plano.target.project_ref,projeto);assert.deepEqual(plano.migrations||[],concluida?[]:[nova]);
 assert.deepEqual(plano.seeds||[],[]);assert.deepEqual(plano.roles||[],[]);
 evidencia.simulacao={data:new Date().toISOString(),migracoes:plano.migrations||[],seeds:[],roles:[],sha256:hash(ler('supabase/migrations/'+nova))};
 evidencia.limites=['Não publica o frontend ou configura Vercel/domínio.','Não altera configurações do Auth, CAPTCHA, SMS, bucket, contas ou administradores.','Aplica apenas a migração nova; não aplica as quatro migrações de coleta ausentes online.'];
 salvar();return {destino,plano};
}
function conferir(){
 const esperadas=[...antigas.map(m=>m.nome.slice(0,14)),nova.slice(0,14)].sort();assert.deepEqual(versoes(),esperadas);
 const auditorias={};
 for(const nome of ['reforco_seguranca','perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','administracao_pedidos','cancelamento_pedidos','andamento_pedidos','atualizacoes_contas','entregas_pedidos','comprovantes_pedidos','pagamentos_pedidos','motivos_pedidos','catalogo']){
  const r=consultar(ler('supabase/verificacoes/'+nome+'.sql'));assert.equal(r.length,1);
  assert.ok(Object.values(r[0]).every(v=>v===true),'Auditoria online recusada: '+nome);auditorias[nome]=r[0];
 }
 const q="select p.oid::regprocedure::text as assinatura,md5(pg_get_functiondef(p.oid)) as definicao from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('consultar_sessao_ativa','consultar_sessao_comprovante','consultar_acesso_administrativo','registrar_pedido','confirmar_pedido','avancar_pedido') order by 1";
 assert.deepEqual(consultar(q),JSON.parse(executarSqlLocal(q,{somenteLeitura:true})).rows,'Funções online diferem das testadas localmente.');
 evidencia.auditorias=auditorias;evidencia.resultado='reforço de sessão e limites aplicado e auditado; publicação Vercel pendente';
 evidencia.migracoesOnline=esperadas.length;salvar();
}
async function executar(modo){
 assert.ok(['simular','aplicar','conferir'].includes(modo),'Use simular, aplicar ou conferir.');
 if(modo==='conferir'){conferir();console.log('Reforço online conferido; frontend/Vercel são uma publicação separada.');return;}
 const {destino,plano}=simular();
 if(modo==='simular'){console.log('Simulação aprovada: '+plano.migrations.length+' migração de segurança, sem seed, Auth, SMS ou roles.');return;}
 if(plano.migrations.length){
  // Somente definições para recuperação: nenhum cadastro, pedido, senha ou token é salvo no backup.
  const funcoes=consultar("select p.oid::regprocedure::text as assinatura,pg_get_functiondef(p.oid) as definicao from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('consultar_sessao_comprovante','consultar_acesso_administrativo','registrar_pedido','confirmar_pedido','avancar_pedido') order by 1");
  const politicas=consultar("select schemaname,tablename,policyname,qual,with_check from pg_policies where schemaname='public' and tablename in ('perfis_clientes','enderecos_clientes','favoritos_clientes','pedidos_clientes','itens_pedidos_clientes','comprovantes_pedidos') order by tablename,policyname");
  assert.equal(funcoes.length,5);assert.equal(politicas.length,12);
  const backup=path.join(pasta,'definicoes-anteriores-'+randomUUID()+'.json');
  fs.writeFileSync(backup,JSON.stringify({projeto,data:new Date().toISOString(),funcoes,politicas},null,2));
  evidencia.backup={arquivo:path.relative(raiz,backup).replaceAll('\\','/'),sha256:hash(fs.readFileSync(backup))};
  evidencia.patrimonioAntes=patrimonio();salvar();
  const r=cli(['db','push','--workdir',destino,'--remote='+projeto,'--skip-vault','--include-all','--yes']);
  assert.equal(r.target.project_ref,projeto);
  evidencia.aplicacao={data:new Date().toISOString(),migracoes:[nova]};salvar();
  evidencia.patrimonioDepois=patrimonio();
  evidencia.dadosAnterioresPreservados=JSON.stringify(evidencia.patrimonioAntes)===JSON.stringify(evidencia.patrimonioDepois);salvar();
  assert.equal(evidencia.dadosAnterioresPreservados,true,'Houve atividade ou divergência de dados durante a aplicação; conferir antes de continuar.');
 }
 conferir();console.log('Reforço aplicado no Supabase conhecido e auditado. Dados, contas, sessões e numeração preservados. Publicação Vercel pendente.');
}
if(require.main===module)executar(process.argv[2]||'simular').catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={executar};
