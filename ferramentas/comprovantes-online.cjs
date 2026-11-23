/** Preparação dos comprovantes no desenvolvimento online. Não importa contas/pedidos do Docker. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');
const raiz = path.resolve(__dirname, '..'), projeto = 'emzmtlpibcripzhzgrgx';
const origem = 'https://' + projeto + '.supabase.co', bucket = 'comprovantes-despacho';
// .invalid é reservado: nenhum frontend foi autorizado nesta preparação.
const origemPreparacao = 'https://preparacao.lua-kids.invalid';
const pasta = path.join(raiz, '.cache/comprovantes-online');
const arquivoEvidencia = path.join(raiz, 'supabase/evidencias/20261122_comprovantes_online.json');
const nomesMigracoes = fs.readdirSync(path.join(raiz, 'supabase/migrations')).filter(f => /^\d{14}_.+\.sql$/.test(f)).sort().slice(0,12);
assert.equal(nomesMigracoes.length, 12);
assert.equal(nomesMigracoes[11], '20261121000100_serializar_limpeza_comprovantes.sql');
const versoes = nomesMigracoes.map(n => n.slice(0,14));
const arquivosFuncao = ['index.js', 'magick.wasm', 'LICENCA-MAGICK-WASM.txt', 'LICENCAS-IMAGENS.txt'];
const nomesAuditorias = ['perfis_clientes', 'enderecos_clientes', 'catalogo', 'favoritos_clientes',
  'pedidos_clientes', 'administracao_pedidos', 'cancelamento_pedidos', 'andamento_pedidos', 'comprovantes_pedidos'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const contexto = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(raiz, 'js/configuracao.js'), 'utf8'), contexto);
const publico = contexto.window.LuaKids.configuracao.SUPABASE;
assert.equal(publico.AMBIENTE, 'desenvolvimento'); assert.equal(publico.URL.replace(/\/$/, ''), origem);
assert.ok(publico.CHAVE_PUBLICAVEL.startsWith('sb_publishable_'));
let evidencia = fs.existsSync(arquivoEvidencia) ? JSON.parse(fs.readFileSync(arquivoEvidencia,'utf8')) : {
  projeto, ambiente: 'Supabase online de desenvolvimento', resultado: 'em preparação', simulacoes: [], chamadasDiretas: [],
  limites: ['Sem contas, pedidos, metadados ou comprovantes do Docker importados; nenhum administrador concedido.',
    'Teste de Storage usa somente uma imagem artificial temporária, removida ao terminar.',
    'A/B/administrador, sessão/saída e upload/decodificação autenticados online aguardam o Verify.',
    'Domínio/hospedagem pendentes: origem reservada .invalid fecha acesso de navegadores nesta preparação.',
    'Frontend e Docker preservados; sem SMS/CAPTCHA, pagamentos, Realtime ou coleta periódica online.'],
};
assert.equal(evidencia.projeto, projeto);
function salvar() {
  evidencia.atualizadoEm = new Date().toISOString();
  fs.writeFileSync(arquivoEvidencia + '.tmp', JSON.stringify(evidencia,null,2) + '\n');
  fs.renameSync(arquivoEvidencia + '.tmp', arquivoEvidencia);
}
function cli(args, timeout = 60000) {
  // A resposta pode conter credenciais; imprimir/gravar somente campos permitidos pelo chamador.
  try { return JSON.parse(execFileSync(process.execPath, [path.join(raiz,'node_modules/supabase/dist/supabase.js'),
    '--output-format','json',...args], {cwd:raiz,encoding:'utf8',windowsHide:true,timeout,stdio:['ignore','pipe','pipe'],
      env:{...process.env,SUPABASE_TELEMETRY_DISABLED:'1',DO_NOT_TRACK:'1'}}));
  } catch (erro) {
    let codigo = 'indisponivel';
    try {const c=JSON.parse(String(erro.stdout||'')).error?.code;if(/^[A-Za-z]{1,60}Error$/.test(c||''))codigo=c;}catch{}
    evidencia.ultimaFalhaCli={data:new Date().toISOString(),codigo};salvar();
    throw new Error('CLI não concluiu ('+codigo+'); detalhes de conexão omitidos.');
  }
}
const consultar = q => cli(['db','query','--remote='+projeto,'--read-only','--',q]).rows;
function estado() {
  return consultar(`select
    (select jsonb_agg(version order by version) from supabase_migrations.schema_migrations) as versoes,
    (select jsonb_agg(tablename order by tablename) from pg_tables where schemaname='public') as publicas,
    (select jsonb_agg(tablename order by tablename) from pg_tables where schemaname='privado') as privadas,
    (select count(*) from auth.users) as contas,
    (select count(*) from public.perfis_clientes) as perfis,
    (select count(*) from public.enderecos_clientes) as enderecos,
    (select count(*) from public.pedidos_clientes) as pedidos,
    (select count(*) from public.produtos) as produtos,
    (select count(*) from public.fotos_produtos) as fotos`)[0];
}
function conferirEscopo(e) {
  assert.ok(e.versoes.length>=10&&e.versoes.length<=12);assert.deepEqual(e.versoes,versoes.slice(0,e.versoes.length));
  for(const c of ['contas','perfis','enderecos','pedidos'])assert.equal(e[c],0,'Há dados online; revisar o escopo antes de continuar.');
  assert.equal(e.produtos,3);assert.equal(e.fotos,6);
  const publicas=['enderecos_clientes','favoritos_clientes','fotos_produtos','itens_pedidos_clientes','pedidos_clientes','perfis_clientes','produtos'];
  const privadas=['administradores','andamentos_pedidos','cancelamentos_pedidos','reservas_pedidos'];
  if(e.versoes.length>=11){publicas.push('comprovantes_pedidos');privadas.push('operacoes_comprovantes');}
  assert.deepEqual(e.publicas,publicas.sort());assert.deepEqual(e.privadas,privadas.sort());
}
function contagens(e) {
  const tabelas=[...e.publicas.filter(t=>!['produtos','fotos_produtos'].includes(t)).map(t=>'public.'+t),...e.privadas.map(t=>'privado.'+t)];
  const r=consultar('select '+tabelas.map(t=>`(select count(*) from ${t}) as ${t.replace('.','_')}`).join(','))[0];
  assert.ok(Object.values(r).every(v=>v===0),'Tabelas deixaram de estar vazias.');return r;
}
function patrimonio() {
  return consultar(`select
    (select md5(jsonb_agg(to_jsonb(p) order by id)::text) from public.produtos p) as produtos,
    (select md5(jsonb_agg(to_jsonb(f) order by produto_id,ordem)::text) from public.fotos_produtos f) as fotos,
    (select md5(jsonb_agg(to_jsonb(b) order by id)::text) from storage.buckets b where id<>'comprovantes-despacho') as buckets_anteriores,
    (select md5(jsonb_agg(to_jsonb(o) order by id)::text) from storage.objects o where bucket_id<>'comprovantes-despacho') as objetos_anteriores,
    (select count(*) from storage.objects where bucket_id='fotos-produtos') as arquivos_catalogo`)[0];
}
function preparar() {
  const antigo=JSON.parse(fs.readFileSync(path.join(raiz,'supabase/evidencias/20261121_pedidos_online.json'),'utf8'));
  const local=JSON.parse(fs.readFileSync(path.join(raiz,'supabase/evidencias/20261121_comprovantes_locais.json'),'utf8'));
  const destino=path.join(pasta,'supabase/migrations');fs.mkdirSync(destino,{recursive:true});
  assert.ok(fs.readdirSync(destino).every(n=>nomesMigracoes.includes(n)));
  evidencia.migracoes=nomesMigracoes.map((nome,i)=>{
    const bytes=fs.readFileSync(path.join(raiz,'supabase/migrations',nome)),sha256=hash(bytes);
    assert.equal(sha256,i<10?antigo.migracoes.find(m=>m.nome===nome)?.sha256:local.sha256['supabase/migrations/'+nome]);
    fs.writeFileSync(path.join(destino,nome),bytes);return {nome,sha256};
  });
  const destinoFuncao=path.join(pasta,'supabase/functions/comprovantes');fs.mkdirSync(destinoFuncao,{recursive:true});
  assert.ok(fs.readdirSync(destinoFuncao).every(n=>arquivosFuncao.includes(n)));
  evidencia.arquivosFuncao=arquivosFuncao.map(nome=>{
    const arquivo='supabase/functions/comprovantes/'+nome,bytes=fs.readFileSync(path.join(raiz,arquivo));
    assert.equal(hash(bytes),local.sha256[arquivo],'Função/arquivo difere da versão local aprovada.');
    fs.writeFileSync(path.join(destinoFuncao,nome),bytes);return {arquivo,sha256:hash(bytes),bytes:bytes.length};
  });
  fs.writeFileSync(path.join(pasta,'supabase/config.toml'),`project_id = "lua-kids-comprovantes-online"
[db.seed]
enabled = false
sql_paths = []
[functions.comprovantes]
verify_jwt = false
entrypoint = "./functions/comprovantes/index.js"
static_files = ["./functions/comprovantes/magick.wasm"]
`);
}
function simular() {
  preparar();const e=estado();conferirEscopo(e);contagens(e);
  if(!evidencia.antes){evidencia.antes=e;evidencia.patrimonioAntes=patrimonio();assert.equal(evidencia.patrimonioAntes.arquivos_catalogo,6);salvar();}
  assert.deepEqual(patrimonio(),evidencia.patrimonioAntes);
  const r=cli(['db','push','--workdir',pasta,'--remote='+projeto,'--skip-vault','--dry-run']);
  assert.equal(r.target.project_ref,projeto);assert.deepEqual(r.migrations||[],nomesMigracoes.slice(e.versoes.length));
  assert.deepEqual(r.seeds||[],[]);assert.deepEqual(r.roles||[],[]);
  evidencia.simulacoes.push({data:new Date().toISOString(),migracoes:r.migrations||[],upToDate:r.upToDate});salvar();return r;
}
function funcoesOnline() {
  const r=cli(['functions','list','--remote='+projeto]);assert.equal(r.target.project_ref,projeto);
  assert.ok(r.functions.every(f=>(f.slug||f.name)==='comprovantes'),'Há outras funções; revisar antes de publicar.');return r.functions;
}
function conferirFuncao(f) {
  assert.equal(f.slug||f.name,'comprovantes');assert.equal(f.status,'ACTIVE');assert.equal(f.verify_jwt,false);
  return {nome:f.slug||f.name,status:f.status,versao:f.version,verify_jwt:f.verify_jwt};
}
function publicar() {
  preparar();const e=estado();conferirEscopo(e);assert.deepEqual(e.versoes,versoes);contagens(e);
  assert.deepEqual(patrimonio(),evidencia.patrimonioAntes);funcoesOnline();
  const s=cli(['secrets','list','--remote='+projeto]);
  const nomes=s.secrets.map(s=>s.name);for(const n of ['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'])assert.ok(nomes.includes(n),'Variável padrão ausente.');
  evidencia.nomesVariaveisAntes=nomes;salvar();
  // O valor é uma origem reservada, não uma credencial; não sobrescrever variáveis SUPABASE_.
  cli(['secrets','set','--remote='+projeto,'--yes','ORIGENS_LOJA='+origemPreparacao]);
  evidencia.origens={valor:origemPreparacao,dominioRealPendente:true,semWildcard:true};salvar();
  // Nome explícito e pasta com uma única função; sem --prune e sem --use-api (WASM estático).
  cli(['functions','deploy','comprovantes','--workdir',pasta,'--remote='+projeto,'--no-verify-jwt','--yes'],240000);
  const lista=funcoesOnline();assert.equal(lista.length,1);evidencia.funcao=conferirFuncao(lista[0]);
  evidencia.publicacao={data:new Date().toISOString(),empacotamento:'Docker, static_files inclui magick.wasm',
    autenticacao:'getUser e sessão durável dentro da função; permissões no banco',outrasFuncoesNaoPublicadas:true};salvar();
  console.log('Função comprovantes publicada; origem de navegador fechada até definir o endereço da loja.');
}
async function requisitar(caminho,{metodo='GET',corpo,bytes,cabecalhos={}}={}) {
  const r=await fetch(origem+caminho,{method:metodo,redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{apikey:publico.CHAVE_PUBLICAVEL,'Content-Type':'application/json',...cabecalhos},
    body:bytes||(corpo===undefined?undefined:JSON.stringify(corpo))});
  const texto=await r.text();let dados;try{dados=texto?JSON.parse(texto):null;}catch{throw Error('Resposta inesperada; conteúdo não exibido.');}
  evidencia.chamadasDiretas.push({data:new Date().toISOString(),metodo,caminho,status:r.status,
    codigo:dados?.code||dados?.error||null,origem: cabecalhos.Origin,
    credencial: cabecalhos.Authorization?'token inválido de teste':'sem sessão',
    registros:Array.isArray(dados)?dados.length:undefined});salvar();return {status:r.status,dados,headers:r.headers};
}
const negado=r=>{assert.ok([400,401,403,404].includes(r.status),'Acesso indevido não recusado.');
  assert.ok(!r.dados?.signedURL&&!r.dados?.signedUrl,'Link privado entregue indevidamente.');};
async function imagemArtificial() {
  const {initializeImageMagick,MagickImage,MagickColors,MagickFormat}=require('@imagemagick/magick-wasm');
  await initializeImageMagick(fs.readFileSync(path.join(raiz,'supabase/functions/comprovantes/magick.wasm')));
  const img=MagickImage.create(MagickColors.White,4,4);
  try {img.strip();return img.write(MagickFormat.Jpeg,b=>Buffer.from(b));}finally{img.dispose();}
}
async function conferir() {
  const e=estado();conferirEscopo(e);assert.deepEqual(e.versoes,versoes);contagens(e);
  assert.ok(evidencia.publicacao,'Publique a função antes de conferir.');assert.deepEqual(patrimonio(),evidencia.patrimonioAntes);
  const inicio=evidencia.chamadasDiretas.length;evidencia.auditorias={};
  for(const nome of nomesAuditorias){const r=consultar(fs.readFileSync(path.join(raiz,'supabase/verificacoes',nome+'.sql'),'utf8'));
    assert.equal(r.length,1);assert.ok(Object.values(r[0]).every(v=>v===true),'Auditoria incompleta: '+nome);evidencia.auditorias[nome]=r[0];salvar();}
  evidencia.funcao=conferirFuncao(funcoesOnline()[0]);
  const imagem=await imagemArtificial();
  const chaves=cli(['projects','api-keys','--remote='+projeto,'--reveal']);assert.equal(chaves.target.project_ref,projeto);
  const segredo=chaves.keys.map(k=>k.api_key||k.key||k.value).find(k=>typeof k==='string'&&k.startsWith('sb_secret_'));
  assert.ok(segredo,'Operador indisponível; não enviar segredos ao chat.');
  const operador=createClient(origem,segredo,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const arquivo=evidencia.arquivoTeste?.removido===false?evidencia.arquivoTeste.caminho:randomUUID()+'/'+randomUUID()+'.jpg';
  assert.match(arquivo,/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.jpg$/);
  evidencia.arquivoTeste={caminho:arquivo,sha256:hash(imagem),bytes:imagem.length,origem:'JPEG branco 4x4 criado nesta conferência, sem foto de cliente',removido:false};salvar();
  try {
    const anterior=await operador.storage.from(bucket).download(arquivo);
    if(anterior.data)assert.equal(hash(Buffer.from(await anterior.data.arrayBuffer())),hash(imagem),'Arquivo de teste diverge.');
    else {assert.ok(anterior.error&&[400,404].includes(Number(anterior.error.status||anterior.error.statusCode)));
      const {error}=await operador.storage.from(bucket).upload(arquivo,imagem,{contentType:'image/jpeg',cacheControl:'0',upsert:false});assert.ok(!error,'Upload da imagem artificial não concluído.');}
    const conferirExistencia=async()=>{const r=await operador.storage.from(bucket).download(arquivo);assert.ok(r.data&&!r.error,'Imagem de teste não existe para o operador.');assert.equal(hash(Buffer.from(await r.data.arrayBuffer())),hash(imagem));};
    await conferirExistencia();evidencia.arquivoTeste.existenciaConferidaComoOperador=true;salvar();
    for(const endpoint of ['/storage/v1/object/public/','/storage/v1/object/'])negado(await requisitar(endpoint+bucket+'/'+arquivo));
    negado(await requisitar('/storage/v1/object/sign/'+bucket+'/'+arquivo,{metodo:'POST',corpo:{expiresIn:60}}));
    for(const metodo of ['POST','PUT'])negado(await requisitar('/storage/v1/object/'+bucket+'/'+arquivo,
      {metodo,bytes:imagem,cabecalhos:{'Content-Type':'image/jpeg','x-upsert':'false'}}));
    const lista=await requisitar('/storage/v1/object/list/'+bucket,{metodo:'POST',corpo:{prefix:arquivo.split('/')[0],limit:10}});
    if(lista.status===200)assert.deepEqual(lista.dados,[]);else negado(lista);
    const remocao=await requisitar('/storage/v1/object/'+bucket,{metodo:'DELETE',corpo:{prefixes:[arquivo]}});
    if(remocao.status===200)assert.deepEqual(remocao.dados,[]);else negado(remocao);await conferirExistencia();
    const [pedido,id]=arquivo.replace(/\.jpg$/,'').split('/');
    for(const metodo of ['GET','POST','DELETE']){
      const r=await requisitar('/functions/v1/comprovantes?pedido='+pedido+'&id='+id,{metodo,
        ...(metodo==='POST'?{bytes:imagem,cabecalhos:{'Content-Type':'image/jpeg'}}:{})});
      assert.equal(r.status,401);assert.ok(['Entre na sua conta.','Sua sessão terminou. Entre novamente.'].includes(r.dados.erro));assert.match(r.headers.get('cache-control')||'',/no-store/);}
    const jwt=await requisitar('/functions/v1/comprovantes?pedido='+pedido+'&id='+id,{cabecalhos:{Authorization:'Bearer token-invalido-de-teste'}});
    assert.equal(jwt.status,401);assert.equal(jwt.dados.erro,'Sua sessão terminou. Entre novamente.');
    for(const Origin of ['https://exemplo.invalid','http://localhost:5173','null']){
      const r=await requisitar('/functions/v1/comprovantes',{cabecalhos:{Origin}});assert.equal(r.status,403);assert.equal(r.headers.get('access-control-allow-origin'),null);}
    const preflight=await requisitar('/functions/v1/comprovantes',{metodo:'OPTIONS',cabecalhos:{Origin:origemPreparacao}});
    assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),origemPreparacao);
    for(const metodo of ['GET','POST','PATCH','DELETE']){const r=await requisitar('/rest/v1/comprovantes_pedidos'+(['PATCH','DELETE'].includes(metodo)?'?pedido_id=eq.'+pedido:''),
      {metodo,corpo:['POST','PATCH'].includes(metodo)?{pedido_id:pedido,id,caminho:arquivo,tamanho:imagem.length,sha256:hash(imagem)}:undefined});
      assert.ok([401,403].includes(r.status));assert.equal(r.dados.code,'42501');}
    for(const [nome,corpo] of [['operar_comprovante',{p_acao:'anexar',p_administrador_id:id,p_pedido_id:pedido,p_operacao_id:id}],
      ['limpar_comprovantes',{}],['consultar_sessao_comprovante',{}]]){const r=await requisitar('/rest/v1/rpc/'+nome,{metodo:'POST',corpo});
      assert.ok([401,403].includes(r.status));assert.equal(r.dados.code,'42501');}
    const trilha=await requisitar('/rest/v1/operacoes_comprovantes?select=*&limit=1');assert.equal(trilha.status,404);
    const auth=await requisitar('/auth/v1/settings');assert.equal(auth.status,200);assert.equal(auth.dados.external.phone,false);
  } finally {
    // Só a imagem artificial desta execução; nunca excluir buckets ou objetos por prefixo amplo.
    const atual=await operador.storage.from(bucket).download(arquivo);
    if(atual.data)assert.equal(hash(Buffer.from(await atual.data.arrayBuffer())),hash(imagem),'Não remover arquivo divergente do teste.');
    else assert.ok(atual.error&&[400,404].includes(Number(atual.error.status||atual.error.statusCode)),'Estado do arquivo não confirmado.');
    const {error}=await operador.storage.from(bucket).remove([arquivo]);assert.ok(!error,'Limpeza da imagem artificial pendente.');
    const depois=await operador.storage.from(bucket).download(arquivo);assert.ok(!depois.data&&depois.error&&[400,404].includes(Number(depois.error.status||depois.error.statusCode)),'Ausência da imagem artificial não confirmada.');
    evidencia.arquivoTeste.removido=true;salvar();
  }
  evidencia.contagensFinais=contagens(e);evidencia.patrimonioDepois=patrimonio();assert.deepEqual(evidencia.patrimonioDepois,evidencia.patrimonioAntes);
  const arquivoPrivado=consultar("select count(*) as arquivos from storage.objects where bucket_id='comprovantes-despacho'")[0];assert.equal(arquivoPrivado.arquivos,0);
  evidencia.arquivosPrivadosFinais=0;evidencia.depois=estado();conferirEscopo(evidencia.depois);simular();
  evidencia.fontes=['ferramentas/comprovantes-online.cjs',...nomesAuditorias.map(n=>'supabase/verificacoes/'+n+'.sql')]
    .map(arquivo=>({arquivo,sha256:hash(fs.readFileSync(path.join(raiz,arquivo)))}));
  evidencia.conferencia={data:new Date().toISOString(),chamadasDiretas:evidencia.chamadasDiretas.length-inicio};
  evidencia.resultado='aprovado para preparação, auditorias e visitante online; testes autenticados pendentes';salvar();
  console.log('Função ativa, bucket privado e recusas da API conferidos. Imagem artificial removida; dados anteriores preservados.');
}
(async()=>{
  const modo=process.argv[2];assert.ok(['simular','migrar','publicar','conferir'].includes(modo),'Use simular, migrar, publicar ou conferir.');
  if(modo==='simular'){const r=simular();console.log('Simulação conferida:',(r.migrations||[]).length,'migrações pendentes.');}
  if(modo==='migrar'){const s=simular();if((s.migrations||[]).length){const r=cli(['db','push','--workdir',pasta,'--remote='+projeto,'--skip-vault','--yes']);
      assert.equal(r.target.project_ref,projeto);evidencia.aplicacao={data:new Date().toISOString(),migracoes:s.migrations};salvar();}
    const e=estado();conferirEscopo(e);assert.deepEqual(e.versoes,versoes);contagens(e);assert.deepEqual(patrimonio(),evidencia.patrimonioAntes);
    console.log('Duas migrações de comprovantes aplicadas; doze versões online e tabelas vazias.');}
  if(modo==='publicar')publicar();if(modo==='conferir')await conferir();
})().catch(erro=>{evidencia.ultimaFalha={data:new Date().toISOString(),modo:process.argv[2]};salvar();
  console.error('Etapa interrompida:',erro.message);process.exitCode=1;});
