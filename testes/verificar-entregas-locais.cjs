/** Entregas oficiais no Docker: API/RLS, concorrência, sessão e interface entre navegadores. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {raiz,obterAmbienteLocal,executarSqlLocal,literalSql:sql}=require('../ferramentas/apoio/supabase-local.cjs');
const marcador='Teste entrega '+randomUUID(),sessoes=[],chamadas=[],cenarios=[];
const tabelas=['public.produtos','public.fotos_produtos','public.pedidos_clientes','public.itens_pedidos_clientes','public.perfis_clientes','public.enderecos_clientes','public.favoritos_clientes','privado.administradores','privado.reservas_pedidos','privado.cancelamentos_pedidos','privado.andamentos_pedidos','public.comprovantes_pedidos','privado.operacoes_comprovantes','public.entregas_pedidos','privado.alteracoes_entregas_pedidos'];
let ambiente,antes,interfaceResultado,falha;
const consulta=q=>JSON.parse(executarSqlLocal(q,{somenteLeitura:true})).rows;
const alterar=q=>executarSqlLocal('do $teste$ begin '+q+' end $teste$;');
const capturar=()=>Object.fromEntries(Object.entries(consulta('select jsonb_build_object('+tabelas.map(t=>sql(t)+`,(select coalesce(jsonb_agg(to_jsonb(r)),\'[]\'::jsonb) from ${t} r)`).join(',')+') as dados')[0].dados).map(([t,r])=>[t,r.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]));
const aprovado=texto=>{cenarios.push(texto);console.log('OK: '+texto);};
async function pedir(rota,{sessao,metodo='GET',corpo,token}={}){
 const r=await fetch(ambiente.url+rota,{method:metodo,headers:{apikey:ambiente.chave,'Content-Type':'application/json',Prefer:'return=representation',...(sessao||token?{Authorization:'Bearer '+(token||sessao.access_token)}:{})},body:corpo===undefined?undefined:JSON.stringify(corpo),signal:AbortSignal.timeout(20000)});
 const texto=await r.text();let dados;try{dados=texto?JSON.parse(texto):null;}catch{throw Error('Resposta inesperada; conteúdo omitido.');}
 chamadas.push({metodo,rota:rota.split('?')[0],perfil:token?'JWT inválido':sessao?'ABC'[sessoes.indexOf(sessao)]||'teste':'visitante',status:r.status,codigo:dados?.code||null});return{status:r.status,dados};
}
const salvar=(sessao,pedido,dados,base=null,administrador=sessao?.user.id)=>pedir('/rest/v1/rpc/salvar_entrega_pedido',{sessao,metodo:'POST',corpo:{p_administrador_id:administrador||randomUUID(),p_pedido_id:pedido.pedido_id,p_dados:dados,p_versao_base:base}});
const ler=async(sessao,pedido)=>{const r=await pedir('/rest/v1/entregas_pedidos?pedido_id=eq.'+pedido.pedido_id,{sessao});assert.equal(r.status,200);return r.dados;};
const trilha=pedido=>consulta(`select * from privado.alteracoes_entregas_pedidos where pedido_id=${sql(pedido.pedido_id)}::uuid`);
const corpo={tipo:'correios',nome:'Empresa de teste',codigo:'TESTE-123',link:'https://rastreamento.example/consulta?codigo=TESTE-123',orientacoes:'Receber conforme combinado.\nDados fictícios.'};
const arquivos=['supabase/migrations/20261123000000_criar_entregas_pedidos.sql','supabase/migrations/20261123000100_conferir_porta_rastreamento.sql','supabase/migrations/20261123000200_sinalizar_conflito_entrega.sql','supabase/verificacoes/entregas_pedidos.sql','js/servicos/autenticacao.js','js/servicos/administracao.js','js/servicos/pedidos-dados.js','js/servicos/despachos.js','js/componentes/entrega-pedido.js','js/componentes/mensagem-whatsapp.js','js/paginas/pedidos.js'];
(async()=>{
 ambiente=obterAmbienteLocal();antes=capturar();
 for(const [i,phone]of['+12025550101','+12025550102','+12025550103'].entries()){
  const r=await pedir('/auth/v1/verify',{metodo:'POST',corpo:{phone,token:['246810','135790','112233'][i],type:'sms'}});assert.equal(r.status,200,'Verificação fictícia local disponível');sessoes.push(r.dados);
 }
 const[a,b,c]=sessoes;
 assert.ok(antes['privado.administradores'].some(x=>x.usuario_id===c.user.id&&x.ativo),'Conta C administrativa já preparada no Docker');
 alterar(sessoes.slice(0,2).map((s,i)=>`insert into public.perfis_clientes(id,nome) values(${sql(s.user.id)}::uuid,'Cliente entrega ${i?'B':'A'}') on conflict(id) do update set nome=excluded.nome;`).join(''));
 const modelo=consulta("select id,tamanhos,tipo_unidade,pecas_por_unidade,preco_peca_centavos,estoque_grades from public.produtos where publicado and estoque_grades>=2 and cardinality(tamanhos)>=5 order by id limit 1")[0];assert.ok(modelo);
 const registrar=async(sessao,local=false)=>{
  const r=await pedir('/rest/v1/rpc/registrar_pedido',{sessao,metodo:'POST',corpo:{p_cliente_id:sessao.user.id,p_solicitacao_id:randomUUID(),p_itens:[{produto_id:modelo.id,quantidade_grades:2,preco_grade_centavos:modelo.preco_peca_centavos*modelo.tamanhos.length,tamanhos:modelo.tamanhos,tipo_unidade:modelo.tipo_unidade,pecas_por_unidade:modelo.pecas_por_unidade}],p_entrega:{cep:'50000000',cidade:local?'Caruaru':'Recife',uf:'PE',bairro:'Bairro fictício',logradouro:'Rua fictícia',numero:'1',preferencia_transporte:'Preferência original da cliente',observacoes:marcador}}});assert.equal(r.status,200);return r.dados[0];
 };
 const deA=await registrar(a),deB=await registrar(b),local=await registrar(a,true);
 for(const metodo of['GET','POST','PATCH','DELETE']){
  const r=await pedir('/rest/v1/entregas_pedidos'+(['PATCH','DELETE'].includes(metodo)?'?pedido_id=eq.'+deA.pedido_id:''),{metodo,corpo:['POST','PATCH'].includes(metodo)?{pedido_id:deA.pedido_id,tipo_transporte:'correios'}:undefined});assert.ok([401,403].includes(r.status));
 }
 assert.ok([401,403].includes((await salvar(undefined,deA,corpo,null,c.user.id)).status));
 for(const sessao of[a,b])for(const autor of[sessao.user.id,c.user.id])assert.equal((await salvar(sessao,deA,corpo,null,autor)).status,403);
 aprovado('Visitante e clientes A/B não gravam envios, mesmo forjando o identificador administrativo.');
 let r=await salvar(c,deA,corpo);assert.equal(r.status,200,JSON.stringify(r.dados));const primeira=r.dados[0];
 assert.equal((await salvar(c,deA,corpo)).dados[0].versao,primeira.versao);assert.equal(trilha(deA).length,1);
 assert.equal((await salvar(c,deB,{...corpo,nome:'Envio da cliente B'})).status,200);
 assert.equal((await ler(a,deA))[0].codigo_rastreio,corpo.codigo);assert.deepEqual(await ler(a,deB),[]);assert.deepEqual(await ler(b,deA),[]);assert.equal((await ler(c,deA)).length,1);
 aprovado('Administrador grava; A/B leem apenas a própria entrega; repetição recupera a mesma versão e trilha.');
 for(const sessao of[a,b,c])for(const metodo of['POST','PATCH','DELETE'])assert.equal((await pedir('/rest/v1/entregas_pedidos?pedido_id=eq.'+deA.pedido_id,{sessao,metodo,corpo:metodo==='DELETE'?undefined:{pedido_id:deA.pedido_id,responsavel:'Escrita direta'}})).status,403);
 assert.equal((await pedir('/rest/v1/alteracoes_entregas_pedidos?select=*',{sessao:c})).status,404);
 aprovado('Até administrador é impedido de escrever diretamente na tabela; autoria/histórico ficam privados.');
 for(const link of['javascript:alert(1)','data:text/html,test','http://example.com/rastreio','/rastreio','https://usuario:senha@example.com/','https://example.com/a\nb','https://example.com/\\b','https://example.com:99999/','HTTPS://example.com:99999/'])assert.equal((await salvar(c,deA,{...corpo,link},primeira.versao)).status,400,'Recusar URL inválida');
 for(const dados of[{...corpo,tipo:'local'},{...corpo,tipo:'outro'},{...corpo,nome:'x'.repeat(121)},{...corpo,codigo:'x'.repeat(121)},{...corpo,orientacoes:'x'.repeat(1001)},{...corpo,cliente_id:b.user.id},{...corpo,link:null},null])assert.equal((await salvar(c,deA,dados,primeira.versao)).status,400);
 assert.equal((await salvar(c,local,corpo)).status,400);assert.equal((await salvar(c,local,{...corpo,tipo:'local'})).status,200);
 assert.equal(trilha(deA).length,1);
 aprovado('Banco recusa URLs/tamanhos/tipos/campos indevidos sem gravação parcial e preserva Caruaru como entrega local.');
 r=await salvar(c,deA,{...corpo,nome:'Empresa atualizada'},primeira.versao);assert.equal(r.status,200);const segunda=r.dados[0];
 assert.equal((await salvar(c,deA,{...corpo,nome:'Edição antiga'},primeira.versao)).status,409);assert.equal(trilha(deA).length,2);
 const disputa=await Promise.all(['Edição concorrente A','Edição concorrente B'].map(nome=>salvar(c,deA,{...corpo,nome},segunda.versao)));
 assert.deepEqual(disputa.map(x=>x.status).sort(),[200,409]);assert.equal(trilha(deA).length,3);
 aprovado('Versão antiga não sobrescreve o envio; duas edições simultâneas geram um sucesso e um conflito.');
 alterar(`update privado.administradores set ativo=false where usuario_id=${sql(c.user.id)}::uuid;`);
 assert.equal((await salvar(c,deA,corpo)).status,403);assert.deepEqual(await ler(c,deA),[]);
 alterar(`update privado.administradores set ativo=true where usuario_id=${sql(c.user.id)}::uuid;`);
 aprovado('Revogação administrativa bloqueia escrita e leitura com o mesmo JWT.');
 interfaceResultado=await require('./apoio/entregas-interface.cjs')({sessoes,pedidos:[deA,deB,local],aprovado,ler});
 const logout=await pedir('/auth/v1/logout?scope=local',{sessao:c,metodo:'POST',corpo:{}});assert.ok([200,204].includes(logout.status));
 assert.deepEqual(await ler(c,deA),[]);assert.equal((await salvar(c,deA,corpo)).status,403);
 aprovado('Sessão encerrada perde leitura e operação de entrega, mesmo com o JWT anterior.');
 const registro=consulta(`select status,reservado,preferencia_transporte from public.pedidos_clientes where id=${sql(deA.pedido_id)}::uuid`)[0];
 assert.equal(registro.status,'aguardando');assert.equal(registro.reservado,false);assert.equal(registro.preferencia_transporte,'Preferência original da cliente');
})().catch(erro=>{falha=erro.message;console.error('Falha nas entregas:',falha);process.exitCode=1;}).finally(async()=>{
 let preservados=false,auditoria;
 try{if(antes){
  alterar(`delete from public.pedidos_clientes where observacoes=${sql(marcador)};`+sessoes.slice(0,2).map(s=>`delete from public.perfis_clientes where id=${sql(s.user.id)}::uuid;`).join('')+antes['public.perfis_clientes'].filter(p=>sessoes.slice(0,2).some(s=>s.user.id===p.id)).map(p=>`insert into public.perfis_clientes select * from jsonb_populate_record(null::public.perfis_clientes,${sql(JSON.stringify(p))}::jsonb);`).join('')+antes['privado.administradores'].filter(p=>sessoes[2]?.user.id===p.usuario_id).map(p=>`update privado.administradores set ativo=${p.ativo} where usuario_id=${sql(p.usuario_id)}::uuid;`).join(''));
  assert.deepEqual(capturar(),antes);preservados=true;auditoria=consulta(fs.readFileSync(path.join(raiz,'supabase/verificacoes/entregas_pedidos.sql'),'utf8'))[0];assert.ok(Object.values(auditoria).every(x=>x===true));aprovado('Fixtures removidas, dados anteriores preservados e auditoria aprovada.');
 }}catch(erro){falha=erro.message;console.error('Falha ao conferir restauração:',falha);process.exitCode=1;}
 for(const sessao of sessoes)try{await pedir('/auth/v1/logout?scope=local',{sessao,metodo:'POST',corpo:{}});}catch{process.exitCode=1;}
 const arquivo=path.join(raiz,'supabase/evidencias/20261123_entregas_locais.json');const anterior=fs.existsSync(arquivo)?JSON.parse(fs.readFileSync(arquivo,'utf8')):null;
 fs.writeFileSync(arquivo,JSON.stringify({data:new Date().toISOString(),ambiente:'Docker local',resultado:process.exitCode?'interrompido':'aprovado',falha,cenarios,chamadasDiretas:chamadas,auditoria,interface:interfaceResultado,dadosAnterioresPreservados:preservados,sha256:Object.fromEntries([...arquivos,'testes/verificar-entregas-locais.cjs','testes/apoio/entregas-interface.cjs'].map(a=>[a,createHash('sha256').update(fs.readFileSync(path.join(raiz,a))).digest('hex')])),rodadasAnteriores:anterior?[...(anterior.rodadasAnteriores||[]),{data:anterior.data,resultado:anterior.resultado,falha:anterior.falha}]:[],limites:['Sem teste autenticado online, SMS/CAPTCHA ou produção.','Interface usa contas fictícias apenas no Docker, sem copiar registros para o projeto online.']},null,2)+'\n');
});
