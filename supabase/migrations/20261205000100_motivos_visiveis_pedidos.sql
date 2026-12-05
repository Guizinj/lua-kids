-- Somente etapa local: informações destinadas à cliente, separadas da auditoria privada.
alter table public.pedidos_clientes
    add column pagamento_correcao_motivo text,
    add column pagamento_corrigido_em timestamptz,
    add column cancelamento_motivo text,
    add constraint correcao_publica_coerente check (
        (pagamento_correcao_motivo is null and pagamento_corrigido_em is null)
        or (pagamento_status='pendente' and status<>'cancelado' and pagamento_corrigido_em is not null
            and pagamento_correcao_motivo is not null and length(pagamento_correcao_motivo)<=500
            and pagamento_correcao_motivo ~ '[^[:space:]]')),
    add constraint cancelamento_motivo_publico_valido check (cancelamento_motivo is null
        or (status='cancelado' and length(cancelamento_motivo)<=500 and cancelamento_motivo ~ '[^[:space:]]'));

-- Registros antigos permanecem sem motivo público. Não copiar notas privadas retroativamente.
alter table privado.cancelamentos_pedidos add column motivo text
    check (motivo is null or (length(motivo)<=500 and motivo ~ '[^[:space:]]'));

-- A assinatura antiga não pode ser usada para cancelar sem motivo.
drop function public.cancelar_pedido(uuid,uuid);

create function public.cancelar_pedido(p_administrador_id uuid,p_pedido_id uuid,p_motivo text)
returns table (pedido_id uuid,codigo text,status text,cancelado_em timestamptz,devolveu_estoque boolean)
language plpgsql security definer set search_path = '' as $funcao$
declare
    v_administrador uuid := auth.uid();
    v_pedido public.pedidos_clientes%rowtype;
    v_item public.itens_pedidos_clientes%rowtype;
    v_produto public.produtos%rowtype;
    v_cancelamento privado.cancelamentos_pedidos%rowtype;
    v_data timestamptz;
    v_devolver boolean;
    v_motivo text := btrim(coalesce(p_motivo,''));
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador or not public.consultar_sessao_comprovante() then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    perform 1 from privado.administradores a where a.usuario_id=v_administrador and a.ativo for share;
    if not found then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    if length(v_motivo)>500 or v_motivo !~ '[^[:space:]]' then
        raise exception using errcode='22023',message='Informe o motivo do cancelamento (até 500 caracteres).';
    end if;
    -- A mesma trava da confirmação serializa confirmação/cancelamento deste pedido.
    select p.* into v_pedido from public.pedidos_clientes p where p.id=p_pedido_id for update;
    if not found then
        raise exception using errcode='22023',message='Pedido não encontrado.';
    end if;
    if v_pedido.status='cancelado' then
        select c.* into v_cancelamento from privado.cancelamentos_pedidos c where c.pedido_id=v_pedido.id;
        if not found or v_cancelamento.criado_em is distinct from v_pedido.cancelado_em then
            raise exception using errcode='22023',message='O registro de cancelamento precisa de conferência pelo operador.';
        end if;
        if v_pedido.cancelamento_motivo is distinct from v_motivo or v_cancelamento.motivo is distinct from v_motivo then
            raise exception using errcode='PT409',message='O pedido já foi cancelado. O motivo original foi preservado. Atualize o pedido.';
        end if;
        return query select v_pedido.id,v_pedido.codigo,v_pedido.status,v_pedido.cancelado_em,v_cancelamento.devolveu_estoque;
        return;
    end if;
    if v_pedido.status not in ('aguardando','confirmado','preparando') then
        raise exception using errcode='22023',message='Este pedido não pode mais ser cancelado por esta operação.';
    end if;
    v_devolver := v_pedido.reservado;
    if (v_pedido.status='aguardando' and v_devolver)
        or (v_pedido.status in ('confirmado','preparando') and not v_devolver) then
        raise exception using errcode='22023',message='A reserva do pedido precisa de conferência pelo operador.';
    end if;
    if not v_devolver then
        if exists(select 1 from privado.reservas_pedidos r where r.pedido_id=v_pedido.id) then
            raise exception using errcode='22023',message='A reserva do pedido precisa de conferência pelo operador.';
        end if;
    else
        -- Não inventa quantidades a partir do cliente: exige o registro integral da reserva.
        if not exists(select 1 from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id)
            or exists(select 1 from public.itens_pedidos_clientes i
                left join privado.reservas_pedidos r on r.pedido_id=i.pedido_id and r.produto_id=i.produto_id
                where i.pedido_id=v_pedido.id and (r.pedido_id is null
                    or r.quantidade_grades<>i.quantidade_grades or r.devolvido_em is not null)) then
            raise exception using errcode='22023',message='A reserva do pedido precisa de conferência pelo operador.';
        end if;
        for v_item in select i.* from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id order by i.produto_id
        loop
            select p.* into v_produto from public.produtos p where p.id=v_item.produto_id for update;
            if not found then
                raise exception using errcode='22023',message='Um modelo reservado foi excluído. O operador precisa conferir o estoque antes de cancelar.';
            end if;
            if v_produto.tamanhos is distinct from v_item.tamanhos or v_produto.tipo_unidade<>v_item.tipo_unidade
                or v_produto.pecas_por_unidade<>v_item.pecas_por_unidade then
                raise exception using errcode='22023',message='A composição de um modelo reservado mudou. O operador precisa conferir o estoque antes de cancelar.';
            end if;
            if v_produto.estoque_grades::bigint+v_item.quantidade_grades::bigint>2147483647 then
                raise exception using errcode='22023',message='A devolução ultrapassa o limite de estoque. O operador precisa conferir o registro.';
            end if;
        end loop;
    end if;
    v_data := clock_timestamp();
    if v_devolver then
        for v_item in select i.* from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id order by i.produto_id
        loop
            update public.produtos p set estoque_grades=p.estoque_grades+v_item.quantidade_grades where p.id=v_item.produto_id;
            update privado.reservas_pedidos r set devolvido_em=v_data,devolvido_por=v_administrador
                where r.pedido_id=v_pedido.id and r.produto_id=v_item.produto_id;
        end loop;
    end if;
    insert into privado.cancelamentos_pedidos(pedido_id,administrador_id,criado_em,devolveu_estoque,motivo)
        values(v_pedido.id,v_administrador,v_data,v_devolver,v_motivo);
    update public.pedidos_clientes p set status='cancelado',reservado=false,cancelado_em=v_data,cancelamento_motivo=v_motivo,
        pagamento_correcao_motivo=null,pagamento_corrigido_em=null where p.id=v_pedido.id;
    return query select v_pedido.id,v_pedido.codigo,'cancelado'::text,v_data,v_devolver;
end;
$funcao$;
revoke all on function public.cancelar_pedido(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.cancelar_pedido(uuid,uuid,text) to authenticated;
comment on function public.cancelar_pedido(uuid,uuid,text) is
    'Administrador ativo cancela antes do envio; devolve somente a reserva registrada, atomicamente e uma vez. Não altera pagamentos.';

create or replace function public.registrar_pagamento_pedido(p_administrador_id uuid,p_pedido_id uuid,
    p_operacao_id uuid,p_versao_base uuid,p_acao text,p_motivo text default '')
returns table (pedido_id uuid,pagamento_status text,pagamento_recebido_em timestamptz,pagamento_versao uuid)
language plpgsql security definer set search_path='' as $$
declare
    v_administrador uuid := auth.uid();
    v_pedido public.pedidos_clientes%rowtype;
    v_anterior privado.alteracoes_pagamentos_pedidos%rowtype;
    v_motivo text := btrim(coalesce(p_motivo,''));
    v_data timestamptz;
    v_recebido timestamptz;
    v_versao uuid := gen_random_uuid();
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador
        or not public.consultar_sessao_comprovante() then
        raise exception using errcode='42501',message='Confira a sessão administrativa.';
    end if;
    perform 1 from privado.administradores a where a.usuario_id=v_administrador and a.ativo for share;
    if not found then raise exception using errcode='42501',message='Acesso administrativo necessário.'; end if;
    if p_operacao_id is null or p_versao_base is null or p_acao is null or p_acao not in ('receber','desfazer')
        or length(v_motivo)>500 or (p_acao='desfazer' and v_motivo !~ '[^[:space:]]') then
        raise exception using errcode='22023',message='Informe uma operação válida e o motivo da correção (até 500 caracteres).';
    end if;
    select p.* into v_pedido from public.pedidos_clientes p where p.id=p_pedido_id for update;
    if not found then raise exception using errcode='22023',message='Pedido não encontrado.'; end if;
    select a.* into v_anterior from privado.alteracoes_pagamentos_pedidos a
        where a.pedido_id=p_pedido_id and a.operacao_id=p_operacao_id;
    if found then
        if v_anterior.administrador_id<>v_administrador or v_anterior.acao<>p_acao
            or v_anterior.motivo<>v_motivo or v_anterior.versao_base<>p_versao_base then
            raise exception using errcode='22023',message='Operação já utilizada com outros dados.';
        end if;
        return query select v_pedido.id,case when v_anterior.recebido_em is null then 'pendente' else 'pago' end,
            v_anterior.recebido_em,v_anterior.versao;
        return;
    end if;
    if v_pedido.pagamento_versao<>p_versao_base then
        raise exception using errcode='PT409',message='O pagamento mudou. Atualize o pedido antes de continuar.';
    end if;
    if (p_acao='receber' and (v_pedido.status not in ('confirmado','preparando','enviado','entregue') or v_pedido.pagamento_status<>'pendente'))
        or (p_acao='desfazer' and (v_pedido.status<>'confirmado' or v_pedido.pagamento_status<>'pago')) then
        raise exception using errcode='22023',message='Esta alteração não está disponível nesta etapa do pedido.';
    end if;
    v_data := clock_timestamp();
    v_recebido := case when p_acao='receber' then v_data else null end;
    insert into privado.alteracoes_pagamentos_pedidos(pedido_id,operacao_id,administrador_id,acao,motivo,versao_base,versao,recebido_em,criado_em)
        values(p_pedido_id,p_operacao_id,v_administrador,p_acao,v_motivo,p_versao_base,v_versao,v_recebido,v_data);
    update public.pedidos_clientes p set pagamento_status=case when p_acao='receber' then 'pago' else 'pendente' end,
        pagamento_recebido_em=v_recebido,pagamento_versao=v_versao,
        pagamento_correcao_motivo=case when p_acao='desfazer' then v_motivo else null end,
        pagamento_corrigido_em=case when p_acao='desfazer' then v_data else null end where p.id=p_pedido_id;
    return query select p_pedido_id,case when p_acao='receber' then 'pago' else 'pendente' end,v_recebido,v_versao;
end;
$$;
revoke all on function public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text) to authenticated;

