/** Usa os serviços reais: recusa de quota preserva sacola; falha incerta preserva referência. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const estado={profile:{id:'conta-a'},cart:{modelo:2},draftsByCustomer:{},pedidosPendentesPorConta:{}};
let modo='quota';
const contexto=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){}},crypto:{randomUUID},AbortSignal});
const cliente={rpc:()=>({abortSignal(){return this},single:async()=>modo==='sucesso'
  ?{data:{pedido_id:randomUUID(),codigo:'LK-123'}}:{error:{code:modo==='quota'?'PT429':'503'}}})};
const L=contexto.window.LuaKids={
  autenticacao:{ativa:true,ambiente:'local',obterConta:()=>({id:'conta-a'}),chavePerfil:id=>id,acompanhar(){},consultarPedidos:async()=>[]},
  catalogoDados:{ativo:true},armazenamento:{obterEstado:()=>estado,alterarEstado:f=>f(estado),sincronizarEstadoPersistido(){}},
  sacola:{listarIndisponiveis:()=>[],listarItensSacola:()=>[{id:'modelo',quantity:2,price:12500,sizes:['2','4','6','8','10'],tipoUnidade:'peca',pecasPorUnidade:1}]},
  enderecos:{paraBanco:v=>v},navegacao:{lerRota:()=>({parts:['pedidos']})},
};
for(const nome of ['pedidos-dados','pedidos-conta'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/servicos/'+nome+'.js'),'utf8'),contexto);
L.autenticacao.registrarPedido=p=>L.pedidosDados.registrar(cliente,p);
(async()=>{
  L.pedidosConta.inicializar();
  await assert.rejects(()=>L.pedidosConta.registrar({cidade:'Caruaru'}),e=>e.definitivo===true&&/sacola está guardada/.test(e.message));
  assert.deepEqual(estado.cart,{modelo:2});assert.equal(L.pedidosConta.obterPendente(),null);
  modo='rede';await assert.rejects(()=>L.pedidosConta.registrar({cidade:'Caruaru'}));
  const pendente=L.pedidosConta.obterPendente();assert.ok(pendente);assert.deepEqual(estado.cart,{modelo:2});
  modo='sucesso';assert.equal(await L.pedidosConta.retomarEnvio(),'LK-123');
  assert.deepEqual(Object.keys(estado.cart),[]);assert.equal(L.pedidosConta.obterPendente(),null);
  console.log('OK: quota explica a recusa e preserva sacola; falha incerta mantém referência; retomada confirmada conclui uma única vez.');
})().catch(e=>{console.error(e.message);process.exitCode=1});
