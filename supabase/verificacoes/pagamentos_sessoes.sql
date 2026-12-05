-- Operador do banco. Fixtures exclusivas dentro de transação SEM COMMIT.
-- Não usa senha/JWT real, não envia notificações e não consome sequência de pedidos.
-- Claims SQL simuladas provam as regras do banco, não o fluxo de login no navegador.
do $teste$
declare
 a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); adm uuid := gen_random_uuid();
 sa uuid := gen_random_uuid(); sb uuid := gen_random_uuid(); sc uuid := gen_random_uuid();
 p uuid := gen_random_uuid(); p2 uuid := gen_random_uuid();
 modelo text := 'verificacao-pagamento-'||gen_random_uuid()::text;
 versao uuid; nova uuid; op uuid := gen_random_uuid();
 v_numero bigint; total integer; saldo integer;
begin
 begin
 perform set_config('lock_timeout','3s',true);
 insert into auth.users(id,aud,role,created_at,updated_at)
   values(a,'authenticated','authenticated',now(),now()),(b,'authenticated','authenticated',now(),now()),
     (adm,'authenticated','authenticated',now(),now());
 insert into auth.sessions(id,user_id,created_at,updated_at,not_after)
   values(sa,a,now(),now(),now()+interval '5 minutes'),(sb,b,now(),now(),now()+interval '5 minutes'),
     (sc,adm,now(),now(),now()+interval '5 minutes');
 insert into privado.administradores(usuario_id) values(adm);
 insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos,estoque_grades,publicado)
   values(modelo,'Verificação transacional','Vestidos','Verificação',array['Off'],array['2','4','6','8','10'],2500,10,true);
 select coalesce(max(numero),0)+1000000 into v_numero from public.pedidos_clientes;
 -- Identidade explícita evita nextval: ROLLBACK de sequência não devolveria a numeração.
 insert into public.pedidos_clientes(id,numero,cliente_id,solicitacao_id,dados_solicitacao,nome_cliente,telefone_cliente,
   cep,cidade,uf,bairro,logradouro,numero_endereco,entrega_tipo,frete_centavos,subtotal_centavos,unidades_total,grades_total)
   overriding system value values
   (p,v_numero,a,gen_random_uuid(),'{}','Verificação A','+12025550199','55000001','Caruaru','PE','Verificação','Verificação','S/N','local',0,25000,10,2),
   (p2,v_numero+1,b,gen_random_uuid(),'{}','Verificação B','+12025550198','55000001','Caruaru','PE','Verificação','Verificação','S/N','local',0,25000,10,2);
 insert into public.itens_pedidos_clientes(pedido_id,produto_id,nome,tecido,cores,tamanhos,tipo_unidade,pecas_por_unidade,
   premium,cor_unica,preco_grade_centavos,quantidade_grades)
   select id,modelo,'Verificação','Verificação',array['Off'],array['2','4','6','8','10'],'peca',1,false,true,12500,2
   from public.pedidos_clientes where id in(p,p2);
 select pagamento_versao into versao from public.pedidos_clientes where id=p;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','session_id',sa)::text,true);
 execute 'set local role authenticated';
 select count(*) into total from public.pedidos_clientes where id in(p,p2);
 if total<>1 then raise exception 'Cliente deve ler somente o próprio pedido.'; end if;
 begin
   update public.pedidos_clientes set pagamento_status='pago',pagamento_recebido_em=now() where id=p;
   raise exception 'Escrita direta deveria ser negada.';
 exception when insufficient_privilege then null; end;
 begin
   perform public.registrar_pagamento_pedido(adm,p,op,versao,'receber','');
   raise exception 'Cliente não pode forjar administrador.';
 exception when insufficient_privilege then null; end;
 begin
   perform count(*) from privado.alteracoes_pagamentos_pedidos;
   raise exception 'Auditoria privada deveria ser negada.';
 exception when insufficient_privilege then null; end;
 execute 'reset role';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',adm,'role','authenticated','session_id',sc)::text,true);
 execute 'set local role authenticated';
 perform public.confirmar_pedido(adm,p);
 perform public.confirmar_pedido(adm,p2);
 begin
   perform public.avancar_pedido(adm,p,'preparando');
   raise exception 'Avanço pendente deveria ser negado.';
 exception when invalid_parameter_value then null; end;
 select pagamento_versao into nova from public.registrar_pagamento_pedido(adm,p,op,versao,'receber','');
 perform public.registrar_pagamento_pedido(adm,p,op,versao,'receber','');
 begin
   perform public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),versao,'desfazer','Versão antiga');
   raise exception 'Versão antiga deveria ser negada.';
 exception when sqlstate 'PT409' then null; end;
 begin
   perform public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),nova,'desfazer','  ');
   raise exception 'Correção sem motivo deveria ser negada.';
 exception when invalid_parameter_value then null; end;
 select pagamento_versao into versao from public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),nova,'desfazer','Recebimento registrado por engano');
 execute 'reset role';
 select count(*) into total from privado.alteracoes_pagamentos_pedidos where pedido_id=p;
 if total<>2 then raise exception 'Repetição duplicou evento.'; end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','session_id',sa)::text,true);
 execute 'set local role authenticated';
 select count(*) into total from public.pedidos_clientes where id=p and pagamento_status='pendente'
   and pagamento_correcao_motivo='Recebimento registrado por engano' and pagamento_corrigido_em is not null;
 if total<>1 then raise exception 'Cliente deve ver correção.'; end if;
 execute 'reset role';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','session_id',sb)::text,true);
 execute 'set local role authenticated';
 select count(*) into total from public.pedidos_clientes where id=p;
 if total<>0 then raise exception 'Cliente B não pode ler correção de A.'; end if;
 execute 'reset role';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',adm,'role','authenticated','session_id',sc)::text,true);
 execute 'set local role authenticated';
 begin
   perform public.avancar_pedido(adm,p,'preparando');
   raise exception 'Correção deve bloquear avanço novamente.';
 exception when invalid_parameter_value then null; end;
 select pagamento_versao into nova from public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),versao,'receber','');
 perform public.avancar_pedido(adm,p,'preparando');
 begin
   perform public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),nova,'desfazer','Após preparar');
   raise exception 'Correção após preparar deveria ser negada.';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.cancelar_pedido(adm,p,'');
   raise exception 'Cancelamento sem motivo deveria ser negado.';
 exception when invalid_parameter_value then null; end;
 perform public.cancelar_pedido(adm,p,'Cancelamento combinado no atendimento');
 perform public.cancelar_pedido(adm,p,'Cancelamento combinado no atendimento');
 begin
   perform public.cancelar_pedido(adm,p,'Outro motivo');
   raise exception 'Motivo original deveria ser preservado.';
 exception when sqlstate 'PT409' then null; end;
 perform public.cancelar_pedido(adm,p2,'Produto indisponível');
 execute 'reset role';
 select count(*) into total from public.pedidos_clientes where id=p and status='cancelado' and pagamento_status='pago'
   and cancelamento_motivo='Cancelamento combinado no atendimento' and pagamento_correcao_motivo is null;
 if total<>1 then raise exception 'Cancelamento pago deve preservar recebimento.'; end if;
 select count(*) into total from public.pedidos_clientes where id=p2 and status='cancelado' and pagamento_status='pendente';
 if total<>1 then raise exception 'Cancelamento pendente não pode criar pagamento.'; end if;
 select estoque_grades into saldo from public.produtos where id=modelo;
 if saldo<>10 then raise exception 'Reserva deve retornar uma única vez.'; end if;
 -- Sessão inexistente e administrador revogado não podem registrar nem com claims forjadas.
 perform set_config('request.jwt.claims',jsonb_build_object('sub',adm,'role','authenticated','session_id',gen_random_uuid())::text,true);
 execute 'set local role authenticated';
 begin
   perform public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),nova,'receber','');
   raise exception 'Sessão inexistente deveria ser negada.';
 exception when insufficient_privilege then null; end;
 execute 'reset role';
 update privado.administradores set ativo=false where usuario_id=adm;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',adm,'role','authenticated','session_id',sc)::text,true);
 execute 'set local role authenticated';
 begin
   perform public.registrar_pagamento_pedido(adm,p,gen_random_uuid(),nova,'receber','');
   raise exception 'Administrador revogado deveria ser negado.';
 exception when insufficient_privilege then null; end;
 execute 'reset role';
 -- A exceção de sucesso desfaz TODO o bloco, inclusive contas/sessões/sinais.
 raise exception using errcode='LK001',message='Verificações concluídas; reverter fixtures.';
 exception when sqlstate 'LK001' then null;
 end;
end;
$teste$;
