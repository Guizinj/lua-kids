/** Coleta periódica real: permissão, exclusão física, falhas, prazos e Cron, somente Docker. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const {createClient}=require('@supabase/supabase-js');
const {obterAmbienteLocal,executarSqlLocal,literalSql:sql,raiz}=require('../ferramentas/apoio/supabase-local.cjs');
const pausa=ms=>new Promise(r=>setTimeout(r,ms));
const rodada=randomUUID(),marcador='Teste limpeza '+rodada,modelo='teste-limpeza-'+rodada,jobTeste='lua-kids-teste-coleta-'+rodada;
const tabelas=['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes',
 'public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','public.comprovantes_pedidos',
 'privado.administradores','privado.reservas_pedidos','privado.cancelamentos_pedidos','privado.andamentos_pedidos','privado.operacoes_comprovantes'];
const consulta=q=>JSON.parse(executarSqlLocal(q,{somenteLeitura:true})).rows;
const alterar=q=>executarSqlLocal(`do $teste$ begin ${q} end $teste$;`);
const capturar=()=>Object.fromEntries(Object.entries(consulta('select jsonb_build_object('+tabelas.map(t=>sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from ${t} r)`).join(',')+') dados')[0].dados)
 .map(([t,rows])=>[t,rows.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
const hash=b=>createHash('sha256').update(b).digest('hex'),cenarios=[],chamadas=[],sessoes=[],caminhos=[],execucoes=[];
let ambiente,operador,segredo,antes,antesArquivos,cronAtivo,jobId,armazenamento,pausado=false,limpeza=false,auditorias,periodico;
const foto=fs.readFileSync(path.join(raiz,'recursos/imagens/logo-original.jpg'));
const ok=t=>{cenarios.push(t);console.log('OK: '+t);};
async function pedir(rota,{sessao,token,metodo='GET',corpo,tipo='application/json',headers={}}={}){
 const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,'Content-Type':tipo,
 ...(sessao||token?{Authorization:'Bearer '+(token||sessao.access_token)}:{}),...headers},body:corpo===undefined?undefined:tipo==='application/json'?JSON.stringify(corpo):corpo,signal:AbortSignal.timeout(65000)});
 const bytes=Buffer.from(await r.arrayBuffer());let dados;try{dados=JSON.parse(bytes.toString());}catch{}
 chamadas.push({rota:rota.split('?')[0],metodo,perfil:token===segredo?'manutencao':token?'token_invalido':sessao?'ABC'[sessoes.indexOf(sessao)]:'visitante',status:r.status});
 return{status:r.status,dados,bytes};
}
async function rpc(nome,parametros){const r=await operador.rpc(nome,parametros);chamadas.push({rota:'/rest/v1/rpc/'+nome,metodo:'POST',perfil:'operador_local',status:r.status,codigo:r.error?.code||null});return r;}
const tarefa=()=>pedir('/functions/v1/limpeza-comprovantes',{metodo:'POST',token:segredo,corpo:{}});
async function registrar(){const a=sessoes[0],c=sessoes[2];const r=await pedir('/rest/v1/rpc/registrar_pedido',{sessao:a,metodo:'POST',corpo:{p_cliente_id:a.user.id,p_solicitacao_id:randomUUID(),
 p_itens:[{produto_id:modelo,quantidade_grades:2,preco_grade_centavos:12500,tamanhos:['2','4','6','8','10'],tipo_unidade:'peca',pecas_por_unidade:1}],
 p_entrega:{cep:'55000001',cidade:'Caruaru',uf:'PE',bairro:'Teste',logradouro:'Rua fictícia',numero:'S/N',observacoes:marcador}}});assert.equal(r.status,200);
 const p=r.dados[0];assert.equal((await pedir('/rest/v1/rpc/confirmar_pedido',{sessao:c,metodo:'POST',corpo:{p_administrador_id:c.user.id,p_pedido_id:p.pedido_id}})).status,200);return p;}
async function gravar(pedido,id){const caminho=pedido.pedido_id+'/'+id+'.jpg';caminhos.push(caminho);assert.ifError((await operador.storage.from('comprovantes-despacho').upload(caminho,foto,{contentType:'image/jpeg',cacheControl:'0'})).error);return caminho;}
async function iniciar(pedido){const params={p_acao:'anexar',p_administrador_id:sessoes[2].user.id,p_pedido_id:pedido.pedido_id,p_operacao_id:randomUUID(),p_versao_base:null};assert.ifError((await rpc('operar_comprovante',params)).error);await gravar(pedido,params.p_operacao_id);return params;}
function fixture(pedido,{estado='falhou',limpo=false,dias=2}={}){const id=randomUUID();alterar(`insert into privado.operacoes_comprovantes(id,pedido_id,administrador_id,tipo,estado,criado_em,concluido_em,limpo_em)
 values(${sql(id)}::uuid,${sql(pedido.pedido_id)}::uuid,${sql(sessoes[2].user.id)}::uuid,'anexar',${sql(estado)},clock_timestamp()-interval '${dias} days',clock_timestamp()-interval '${dias} days',${limpo?'clock_timestamp()':'null'});`);return id;}
const objetoExiste=caminho=>consulta(`select exists(select 1 from storage.objects where bucket_id='comprovantes-despacho' and name=${sql(caminho)}) existe`)[0].existe;
const estadoOperacao=id=>consulta(`select estado,limpo_em from privado.operacoes_comprovantes where id=${sql(id)}::uuid`)[0];
async function abrirExecucao(){const id=randomUUID(),r=await rpc('iniciar_coleta_comprovantes',{p_segredo:segredo,p_execucao_id:id});assert.ifError(r.error);assert.equal(r.data.situacao,'iniciada');execucoes.push(id);return r.data;}
async function concluirExecucao(e,sucesso,removidos=0){return rpc('finalizar_coleta_comprovantes',{p_execucao_id:e.id,p_sucesso:sucesso,p_removidos:removidos});}
(async()=>{
 ambiente=obterAmbienteLocal({privilegiado:true});operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});
 const j=consulta("select jobid,active from cron.job where jobname='lua-kids-limpar-comprovantes'")[0];jobId=j.jobid;cronAtivo=j.active;
 alterar(`perform cron.alter_job(${jobId},active:=false);`);
 assert.equal(consulta('select execucao_id is null livre from privado.configuracao_coleta_comprovantes where unica')[0].livre,true,'Aguardar coleta real em andamento antes do teste.');
 // Somente na memória do teste de operador; nunca gravar/mostrar esse resultado.
 segredo=consulta('select s.decrypted_secret valor from vault.decrypted_secrets s join privado.configuracao_coleta_comprovantes c on c.segredo_id=s.id')[0].valor;
 antes=capturar();antesArquivos=consulta("select id,name,metadata from storage.objects where bucket_id='comprovantes-despacho' order by name");
 assert.equal(consulta(`select count(*) n from privado.operacoes_comprovantes o where o.tipo='anexar' and o.limpo_em is null and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id)`)[0].n,0,'Conferir sobras anteriores separadamente.');
 const auditoria=consulta(fs.readFileSync(path.join(raiz,'supabase/verificacoes/coleta_comprovantes.sql'),'utf8'))[0];assert.ok(Object.values(auditoria).every(v=>v===true),JSON.stringify(auditoria));
 ok('19 indicadores de RLS, Vault/filas privados, funções restritas, confirmação e agendamento aprovados.');
 for(const[i,phone]of['+12025550101','+12025550102','+12025550103'].entries()){
  const r=await pedir('/auth/v1/verify',{metodo:'POST',corpo:{phone,token:['246810','135790','112233'][i],type:'sms'}});assert.equal(r.status,200,'Respeitar limite de verificação local.');sessoes.push(r.dados);
 }
 const[a,b,c]=sessoes;
 const quantidade=consulta('select count(*) n from privado.execucoes_coleta_comprovantes')[0].n;
 for(const s of[undefined,a,b,c]){
  assert.equal((await pedir('/functions/v1/limpeza-comprovantes',{sessao:s,metodo:'POST',corpo:{}})).status,401);
  for(const[nome,corpo]of[['iniciar_coleta_comprovantes',{p_segredo:'0'.repeat(64),p_execucao_id:randomUUID()}],['finalizar_coleta_comprovantes',{p_execucao_id:randomUUID(),p_sucesso:true}]])
   assert.ok([401,403].includes((await pedir('/rest/v1/rpc/'+nome,{sessao:s,metodo:'POST',corpo})).status));
  assert.ok([404,406].includes((await pedir('/rest/v1/configuracao_coleta_comprovantes',{sessao:s,headers:{'Accept-Profile':'privado'}})).status));
  assert.ok([404,406].includes((await pedir('/rest/v1/decrypted_secrets',{sessao:s,headers:{'Accept-Profile':'vault'}})).status));
 }
 assert.equal((await pedir('/functions/v1/limpeza-comprovantes',{metodo:'POST',token:'0'.repeat(64),corpo:{}})).status,401);
 assert.equal((await pedir('/functions/v1/limpeza-comprovantes',{metodo:'POST',token:segredo,headers:{Origin:'http://127.0.0.1:5173'},corpo:{}})).status,401);
 assert.equal(consulta('select count(*) n from privado.execucoes_coleta_comprovantes')[0].n,quantidade);
 ok('API direta recusa visitante/A/B/C, segredo errado e origem de navegador; clientes não consultam configuração/Vault nem disparam/confirmam coleta. Sem execução criada pelas recusas.');
 alterar(`insert into public.perfis_clientes(id,nome) values(${sql(a.user.id)}::uuid,${sql(marcador)}) on conflict(id) do nothing;
 insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
 values(${sql(modelo)},'Modelo fictício limpeza','Vestidos','Teste',array['Off'],array['2','4','6','8','10'],2500,100,true);`);
 const atual=await registrar(),valido=await registrar(),vencido=await registrar();
 const atualId=randomUUID();caminhos.push(atual.pedido_id+'/'+atualId+'.jpg');
 assert.equal((await pedir('/functions/v1/comprovantes?'+new URLSearchParams({pedido:atual.pedido_id,id:atualId}),{sessao:c,metodo:'POST',corpo:foto,tipo:'image/jpeg'})).status,200);
 const metaAntes=consulta(`select * from public.comprovantes_pedidos where pedido_id=${sql(atual.pedido_id)}::uuid`)[0];
 const pedidoAntes=consulta(`select * from public.pedidos_clientes where observacoes=${sql(marcador)} order by id`),estoqueAntes=consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`);
 const envioValido=await iniciar(valido),envioVencido=await iniciar(vencido);
 alterar(`update privado.operacoes_comprovantes set expira_em=clock_timestamp()-interval '1 second' where id=${sql(envioVencido.p_operacao_id)}::uuid;`);
 const descartado=fixture(atual),caminhoDescartado=await gravar(atual,descartado);
 let r=await tarefa();assert.equal(r.status,200,JSON.stringify(r.dados));assert.equal(r.dados.selecionados,2);assert.equal(r.dados.confirmados,2);
 assert.equal(objetoExiste(caminhoDescartado),false);assert.equal(objetoExiste(vencido.pedido_id+'/'+envioVencido.p_operacao_id+'.jpg'),false);
 assert.equal(objetoExiste(valido.pedido_id+'/'+envioValido.p_operacao_id+'.jpg'),true);assert.equal(estadoOperacao(envioValido.p_operacao_id).estado,'pendente');
 assert.equal((await rpc('operar_comprovante',{...envioVencido,p_acao:'concluir',p_tamanho:foto.length,p_sha256:hash(foto)})).error.code,'22023');
 ok('Coleta real remove arquivos sem uso e intenção expirada, fecha a intenção e impede publicação tardia; conserva comprovante atual e upload válido.');
 // Se um upload termina depois da primeira coleta, o objeto reaparece com limpo_em preenchido.
 await gravar(vencido,envioVencido.p_operacao_id);assert.ok(estadoOperacao(envioVencido.p_operacao_id).limpo_em);
 r=await tarefa();assert.equal(r.status,200);assert.equal(r.dados.selecionados,1);assert.equal(objetoExiste(vencido.pedido_id+'/'+envioVencido.p_operacao_id+'.jpg'),false);
 ok('Arquivo que chegou após remoção já confirmada foi reencontrado e removido pela próxima rodada.');
 const protegido=await abrirExecucao();
 const disputas=await Promise.all(Array.from({length:6},()=>tarefa()));assert.ok(disputas.every(x=>x.status===202&&x.dados.situacao==='ocupada'));
 assert.ifError((await concluirExecucao(protegido,true)).error);
 ok('Seis chamadas simultâneas respeitam execução em andamento e não iniciam coletas sobrepostas.');
 const interrompido=fixture(atual),camInterrompido=await gravar(atual,interrompido),e=await abrirExecucao();
 assert.ok(e.itens.some(x=>x.id===interrompido));assert.ifError((await operador.storage.from('comprovantes-despacho').remove(e.itens.map(x=>x.caminho))).error);
 assert.equal(estadoOperacao(interrompido).limpo_em,null);
 alterar(`update privado.configuracao_coleta_comprovantes set expira_em=clock_timestamp()-interval '1 second' where unica;
 update privado.execucoes_coleta_comprovantes set expira_em=clock_timestamp()-interval '1 second' where id=${sql(e.id)}::uuid;`);
 r=await tarefa();assert.equal(r.status,200);assert.ok(estadoOperacao(interrompido).limpo_em);assert.equal(objetoExiste(camInterrompido),false);
 assert.equal(consulta(`select estado from privado.execucoes_coleta_comprovantes where id=${sql(e.id)}::uuid`)[0].estado,'expirada');
 assert.equal((await concluirExecucao(e,true)).error.code,'22023');
 ok('Crash simulado após exclusão física/antes da confirmação: prazo vencido libera próxima rodada, confirma ausência e recusa conclusão antiga. Tempo acelerado por fixtures.');

 const falha=fixture(atual),camFalha=await gravar(atual,falha);
 armazenamento=execFileSync('docker',['ps','--format','{{.Names}}'],{encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/).filter(n=>/^supabase-lua-kids-storage-/.test(n));assert.equal(armazenamento.length,1);
 try{execFileSync('docker',['pause',armazenamento[0]],{stdio:'ignore',windowsHide:true});pausado=true;
  r=await tarefa();assert.equal(r.status,503);assert.equal(estadoOperacao(falha).limpo_em,null);
 }finally{if(pausado){execFileSync('docker',['unpause',armazenamento[0]],{stdio:'ignore',windowsHide:true});pausado=false;}}
 r=await tarefa();assert.equal(r.status,200,JSON.stringify(r.dados));assert.ok(estadoOperacao(falha).limpo_em);assert.equal(objetoExiste(camFalha),false);
 ok('Storage realmente pausado no Docker causa falha registrada sem confirmação falsa; após retomada, a próxima coleta conclui com segurança.');
 // Validação concorre com a coleta: upload válido vira atual e permanece fisicamente guardado.
 const simultaneo=await Promise.all([tarefa(),rpc('operar_comprovante',{...envioValido,p_acao:'concluir',p_tamanho:foto.length,p_sha256:hash(foto)})]);
 assert.equal(simultaneo[0].status,200);assert.ifError(simultaneo[1].error);assert.equal(objetoExiste(valido.pedido_id+'/'+envioValido.p_operacao_id+'.jpg'),true);
 ok('Conclusão válida concorrente com a coleta mantém arquivo e referência ativos.');

 // Mais de um lote sem ultrapassar limites de operações de administrador: trilhas antigas fictícias.
 const lote=Array.from({length:55},()=>randomUUID());alterar(`insert into privado.operacoes_comprovantes(id,pedido_id,administrador_id,tipo,estado,criado_em,concluido_em)
 select x,${sql(atual.pedido_id)}::uuid,${sql(c.user.id)}::uuid,'anexar','falhou',clock_timestamp()-interval '4 days',clock_timestamp()-interval '4 days'
 from unnest(array[${lote.map(sql).join(',')}]::uuid[]) x;`);
 r=await tarefa();assert.equal(r.status,200);assert.equal(r.dados.selecionados,50);
 assert.equal(consulta(`select count(*) n from privado.operacoes_comprovantes where id=any(array[${lote.map(sql).join(',')}]::uuid[]) and limpo_em is null`)[0].n,5);
 r=await tarefa();assert.equal(r.status,200);assert.equal(r.dados.selecionados,5);
 ok('55 sobras fictícias drenadas em lotes de 50 e 5, sem alterar as cotas de envio. Ausência de objeto é confirmada idempotentemente.');
 const desconhecido=atual.pedido_id+'/'+randomUUID()+'.jpg';caminhos.push(desconhecido);assert.ifError((await operador.storage.from('comprovantes-despacho').upload(desconhecido,foto,{contentType:'image/jpeg'})).error);
 r=await tarefa();assert.equal(r.status,200);assert.equal(objetoExiste(desconhecido),true);
 ok('Arquivo sem trilha não é escolhido por adivinhação; fica para revisão do operador.');

 const cronSobras=fixture(atual),camCron=await gravar(atual,cronSobras);
 alterar(`update privado.configuracao_coleta_comprovantes set disparado_em=null where unica;
 perform cron.schedule(${sql(jobTeste)},'1 second','select privado.disparar_coleta_comprovantes();');`);
 const fim=Date.now()+30000;let andamento;
 do{await pausa(1000);andamento=consulta(`select (select limpo_em is not null from privado.operacoes_comprovantes where id=${sql(cronSobras)}::uuid) limpo,
  (select status from cron.job_run_details where jobid=(select jobid from cron.job where jobname=${sql(jobTeste)}) order by start_time desc limit 1) cron,
  (select r.status_code from net._http_response r join privado.configuracao_coleta_comprovantes c on c.requisicao_id=r.id) http`)[0];if(andamento.limpo&&andamento.http===200)break;}while(Date.now()<fim);
 assert.ok(andamento.limpo&&andamento.http===200,JSON.stringify(andamento));assert.equal(andamento.cron,'succeeded');assert.equal(objetoExiste(camCron),false);
 alterar(`perform cron.unschedule(${sql(jobTeste)});`);periodico={cronReal:true,intervaloDoTeste:'1 second',intervaloConfigurado:'*/15 * * * *',http:andamento.http};
 ok('Cron real → pg_net → função protegida → Storage: arquivo removido sem ação da loja. Job temporário de um segundo removido; configuração normal de 15 minutos preservada.');

 const consultaAtual=await pedir('/functions/v1/comprovantes?'+new URLSearchParams({pedido:atual.pedido_id,id:atualId}),{sessao:a});assert.equal(consultaAtual.status,200);assert.equal(hash(consultaAtual.bytes),metaAntes.sha256);
 assert.equal((await pedir('/functions/v1/comprovantes?'+new URLSearchParams({pedido:atual.pedido_id,id:atualId}),{sessao:b})).status,404);
 assert.deepEqual(consulta(`select * from public.comprovantes_pedidos where pedido_id=${sql(atual.pedido_id)}::uuid`)[0],metaAntes);
 assert.deepEqual(consulta(`select * from public.pedidos_clientes where observacoes=${sql(marcador)} order by id`),pedidoAntes);assert.deepEqual(consulta(`select estoque_grades from public.produtos where id=${sql(modelo)}`),estoqueAntes);
 ok('Comprovante atual íntegro e acessível a A; B continua sem acesso. Metadados atuais, pedidos e estoque preservados.');
 auditorias=Object.fromEntries(['coleta_comprovantes','comprovantes_pedidos'].map(n=>{const a=consulta(fs.readFileSync(path.join(raiz,'supabase/verificacoes/'+n+'.sql'),'utf8'))[0];assert.ok(Object.values(a).every(v=>v===true));return[n,a];}));
})().catch(e=>{console.error('Falha na limpeza:',e.message,String(e.stack).split('\n').find(x=>x.includes('verificar-limpeza-local.cjs'))||'');process.exitCode=1;}).finally(async()=>{
 if(pausado)try{execFileSync('docker',['unpause',armazenamento[0]],{stdio:'ignore',windowsHide:true});pausado=false;}catch{process.exitCode=1;}
 try{
  if(jobId)alterar(`if exists(select 1 from cron.job where jobname=${sql(jobTeste)}) then perform cron.unschedule(${sql(jobTeste)}); end if;`);
  if(antes){
   const rastros=consulta(`select pedido_id::text||'/'||id::text||'.jpg' caminho from privado.operacoes_comprovantes where pedido_id in(select id from public.pedidos_clientes where observacoes=${sql(marcador)}) and tipo='anexar'`).map(r=>r.caminho);
   const arquivos=[...new Set([...caminhos,...rastros])];for(let i=0;i<arquivos.length;i+=50)assert.ifError((await operador.storage.from('comprovantes-despacho').remove(arquivos.slice(i,i+50))).error);
   // Somente libera execuções abertas pelo teste; não força uma execução alheia.
   alterar(`update privado.execucoes_coleta_comprovantes set estado='expirada',finalizado_em=clock_timestamp(),falha='execucao_expirada' where id=any(array[${execucoes.map(sql).join(',')}]::uuid[]) and estado='em_andamento';
    update privado.configuracao_coleta_comprovantes set execucao_id=null,expira_em=null where execucao_id=any(array[${execucoes.map(sql).join(',')}]::uuid[]);
    delete from public.pedidos_clientes where observacoes=${sql(marcador)};delete from public.produtos where id=${sql(modelo)};
    delete from public.perfis_clientes where nome=${sql(marcador)};`);
   assert.deepEqual(capturar(),antes,'Preservar todos os registros comerciais anteriores.');
   assert.deepEqual(consulta("select id,name,metadata from storage.objects where bucket_id='comprovantes-despacho' order by name"),antesArquivos,'Preservar objetos anteriores.');
   limpeza=true;ok('Fixtures e arquivos removidos; registros comerciais e objetos anteriores preservados. Histórico técnico da coleta retido.');
  }
 }catch(e){console.error('Falha na restauração:',e.message);process.exitCode=1;}
 if(jobId)try{alterar(`perform cron.alter_job(${jobId},active:=${cronAtivo});`);}catch{process.exitCode=1;}
 for(const s of sessoes)try{await pedir('/auth/v1/logout?scope=local',{sessao:s,metodo:'POST',corpo:{}});}catch{process.exitCode=1;}
 if(!process.exitCode){const arquivos=['supabase/migrations/20261121000300_agendar_limpeza_comprovantes.sql','supabase/migrations/20261121000400_restringir_extensoes_da_coleta.sql','supabase/migrations/20261121000500_permitir_disparo_privado_da_coleta.sql','supabase/migrations/20261121000600_permitir_trabalhador_http_da_coleta.sql','supabase/functions/limpeza-comprovantes/index.js','supabase/config.toml',
  'ferramentas/configurar-limpeza-local.cjs','ferramentas/preparar-extensoes-coleta-local.cjs','ferramentas/conferir-limpeza-local.cjs','ferramentas/iniciar-stack-local.cjs','supabase/verificacoes/coleta_comprovantes.sql','testes/verificar-limpeza-local.cjs'];
  fs.writeFileSync(path.join(raiz,'supabase/evidencias/20261121_limpeza_local.json'),JSON.stringify({data:new Date().toISOString(),ambiente:'Docker Lua Kids',resultado:'aprovado',codigoSaida:0,comando:'npm.cmd run testar:limpeza-local',
   cenarios,chamadas,auditorias,periodico,dadosAnterioresPreservados:limpeza,armazenamentoRetomado:!pausado,agendamentoOriginalRestaurado:true,
   sha256:Object.fromEntries(arquivos.map(f=>[f,hash(fs.readFileSync(path.join(raiz,f)))])),limites:['Somente Docker; sem aplicação online, SMS ou CAPTCHA.','Cron testado com tarefa temporária de um segundo; não houve espera de 15 minutos.','Prazo de execução vencida acelerado por fixtures; não simula indisponibilidade de dias.','Arquivos sem trilha requerem revisão; teste não valida carga, custos nem recuperação de backup.','Histórico técnico e sequências de avisos podem avançar; registros comerciais comparados integralmente.']},null,2)+'\n');
 }
});
