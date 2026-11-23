/** Conta administrativa fictícia exclusiva do Docker. Nunca promover cliente ou copiar para a nuvem. */
const {createClient}=require('@supabase/supabase-js');
const {obterAmbienteLocal,executarSqlLocal,literalSql}=require('./apoio/supabase-local.cjs');
(async()=>{
  const ambiente=obterAmbienteLocal({privilegiado:true});
  const operador=createClient(ambiente.url,ambiente.chaveOperador,{auth:{persistSession:false,autoRefreshToken:false}});
  const existente=JSON.parse(executarSqlLocal("select id from auth.users where phone='12025550103'",{somenteLeitura:true})).rows;
  let id=existente[0]?.id;
  if(!id){
    const {data,error}=await operador.auth.admin.createUser({phone:'+12025550103',phone_confirm:true});
    if(error||!data.user?.id)throw new Error('Não foi possível preparar a conta administrativa fictícia.');
    id=data.user.id;
  }
  executarSqlLocal(`do $preparacao$ begin
    insert into privado.administradores(usuario_id,ativo) values(${literalSql(id)}::uuid,true)
      on conflict(usuario_id) do update set ativo=true;
    insert into public.perfis_clientes(id,nome) values(${literalSql(id)}::uuid,'Administrador de teste') on conflict(id) do nothing;
  end $preparacao$;`);
  console.log('Administrador fictício preparado somente no Docker: +12025550103, código local 112233. Clientes A/B preservados.');
})().catch(()=>{console.error('Preparação local não concluída; confira Docker/migração. Nenhuma credencial é impressa.');process.exitCode=1;});
