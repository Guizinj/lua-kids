-- Etapa de teste local: confirmação de recebimento manual, sem cobrança bancária.
alter table public.pedidos_clientes
    add column pagamento_status text not null default 'pendente',
    add column pagamento_recebido_em timestamptz,
    add column pagamento_versao uuid not null default gen_random_uuid(),
    add constraint pagamento_coerente check (
        (pagamento_status='pendente' and pagamento_recebido_em is null)
        or (pagamento_status='pago' and pagamento_recebido_em is not null));

create table privado.alteracoes_pagamentos_pedidos (
    pedido_id uuid not null references public.pedidos_clientes(id) on delete cascade,
    operacao_id uuid not null,
    administrador_id uuid not null references auth.users(id),
    acao text not null check (acao in ('receber','desfazer')),
    motivo text not null check (length(motivo)<=500 and (acao<>'desfazer' or length(btrim(motivo))>0)),
    versao_base uuid not null,
    versao uuid not null,
    recebido_em timestamptz,
    criado_em timestamptz not null,
    constraint motivo_pagamento_significativo check (acao<>'desfazer' or motivo ~ '[^[:space:]]'),
    primary key (pedido_id,operacao_id)
);
alter table privado.alteracoes_pagamentos_pedidos enable row level security;
alter table privado.alteracoes_pagamentos_pedidos force row level security;
revoke all on privado.alteracoes_pagamentos_pedidos from public,anon,authenticated,service_role;

create function public.registrar_pagamento_pedido(p_administrador_id uuid,p_pedido_id uuid,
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
        or length(v_motivo)>500 or (p_acao='desfazer' and v_motivo='') then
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
        pagamento_recebido_em=v_recebido,pagamento_versao=v_versao where p.id=p_pedido_id;
    return query select p_pedido_id,case when p_acao='receber' then 'pago' else 'pendente' end,v_recebido,v_versao;
end;
$$;
revoke all on function public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.registrar_pagamento_pedido(uuid,uuid,uuid,uuid,text,text) to authenticated;

-- Preserva todas as verificacoes de reserva, sequencia e idempotencia.
create or replace function public.avancar_pedido(p_administrador_id uuid,p_pedido_id uuid,p_status text)
returns table (pedido_id uuid,codigo text,status text,alterado_em timestamptz)
language plpgsql security definer set search_path = '' as $funcao$
declare
    v_administrador uuid := auth.uid();
    v_pedido public.pedidos_clientes%rowtype;
    v_anterior text;
    v_etapas integer;
    v_data timestamptz;
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    perform 1 from privado.administradores a where a.usuario_id=v_administrador and a.ativo for share;
    if not found then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    if p_status is null or p_status not in ('preparando','enviado','entregue') then
        raise exception using errcode='22023',message='Etapa de andamento inválida.';
    end if;
    -- A mesma trava de confirmar/cancelar impede avanço em paralelo ao cancelamento.
    select p.* into v_pedido from public.pedidos_clientes p where p.id=p_pedido_id for update;
    if not found then
        raise exception using errcode='22023',message='Pedido não encontrado.';
    end if;
    v_anterior := case p_status when 'preparando' then 'confirmado' when 'enviado' then 'preparando' else 'enviado' end;
    if v_pedido.status not in (v_anterior,p_status) then
        raise exception using errcode='22023',message='O andamento mudou ou esta etapa não é a próxima. Atualize o pedido antes de continuar.';
    end if;
    if not v_pedido.reservado or v_pedido.confirmado_em is null
        or not exists(select 1 from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id)
        or exists(select 1 from public.itens_pedidos_clientes i
            left join privado.reservas_pedidos r on r.pedido_id=i.pedido_id and r.produto_id=i.produto_id
            where i.pedido_id=v_pedido.id and (r.pedido_id is null or r.quantidade_grades<>i.quantidade_grades
                or r.devolvido_em is not null or r.devolvido_por is not null)) then
        raise exception using errcode='22023',message='A reserva do pedido precisa de conferência pelo operador.';
    end if;
    v_etapas := case v_pedido.status when 'confirmado' then 0 when 'preparando' then 1 when 'enviado' then 2 else 3 end;
    -- Não fabrica histórico para um registro alterado fora das operações oficiais.
    if (select count(*) from privado.andamentos_pedidos a where a.pedido_id=v_pedido.id)<>v_etapas
        or (select count(*) from privado.andamentos_pedidos a where a.pedido_id=v_pedido.id
            and a.criado_em=case a.status when 'preparando' then v_pedido.preparando_em
                when 'enviado' then v_pedido.enviado_em else v_pedido.entregue_em end)<>v_etapas then
        raise exception using errcode='22023',message='O histórico do andamento precisa de conferência pelo operador.';
    end if;
    -- Mesma etapa repetida recupera a data original, sem novo evento ou movimento.
    if v_pedido.status=p_status then
        v_data := case p_status when 'preparando' then v_pedido.preparando_em
            when 'enviado' then v_pedido.enviado_em else v_pedido.entregue_em end;
        return query select v_pedido.id,v_pedido.codigo,p_status,v_data;
        return;
    end if;
    if not public.consultar_sessao_comprovante() then
        raise exception using errcode='42501',message='Confira a sessao administrativa.';
    end if;
    if v_pedido.pagamento_status<>'pago' then
        raise exception using errcode='22023',message='Registre o pagamento recebido antes de avancar o pedido.';
    end if;
    v_data := clock_timestamp();
    insert into privado.andamentos_pedidos(pedido_id,status_anterior,status,administrador_id,criado_em)
        values(v_pedido.id,v_anterior,p_status,v_administrador,v_data);
    update public.pedidos_clientes p set status=p_status,
        preparando_em=case when p_status='preparando' then v_data else p.preparando_em end,
        enviado_em=case when p_status='enviado' then v_data else p.enviado_em end,
        entregue_em=case when p_status='entregue' then v_data else p.entregue_em end
        where p.id=v_pedido.id;
    return query select v_pedido.id,v_pedido.codigo,p_status,v_data;
end;
$funcao$;
revoke all on function public.avancar_pedido(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.avancar_pedido(uuid,uuid,text) to authenticated;
