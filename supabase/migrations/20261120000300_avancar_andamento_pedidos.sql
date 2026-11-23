-- Andamento administrativo sequencial. Não repete reserva nem registra pagamentos.
alter table public.pedidos_clientes add column preparando_em timestamptz;
alter table public.pedidos_clientes add column enviado_em timestamptz;
alter table public.pedidos_clientes add column entregue_em timestamptz;
alter table public.pedidos_clientes add constraint andamento_coerente check (
    (preparando_em is null or (confirmado_em is not null and preparando_em>=confirmado_em))
    and (enviado_em is null or (preparando_em is not null and enviado_em>=preparando_em))
    and (entregue_em is null or (enviado_em is not null and entregue_em>=enviado_em))
    and (status not in ('aguardando','confirmado') or (preparando_em is null and enviado_em is null and entregue_em is null))
    and (status<>'preparando' or (reservado and preparando_em is not null and enviado_em is null and entregue_em is null))
    and (status<>'enviado' or (reservado and enviado_em is not null and entregue_em is null))
    and (status<>'entregue' or (reservado and entregue_em is not null))
    and (status<>'cancelado' or (enviado_em is null and entregue_em is null
        and (preparando_em is null or cancelado_em>=preparando_em)))
);

-- Autor fica privado; o cliente vê somente status/datas do próprio pedido.
create table privado.andamentos_pedidos (
    pedido_id uuid not null references public.pedidos_clientes(id) on delete cascade,
    status_anterior text not null,
    status text not null,
    administrador_id uuid not null references auth.users(id),
    criado_em timestamptz not null,
    primary key (pedido_id,status),
    check ((status_anterior='confirmado' and status='preparando')
        or (status_anterior='preparando' and status='enviado')
        or (status_anterior='enviado' and status='entregue'))
);
alter table privado.andamentos_pedidos enable row level security;
alter table privado.andamentos_pedidos force row level security;
revoke all on privado.andamentos_pedidos from public, anon, authenticated, service_role;

create function public.avancar_pedido(p_administrador_id uuid,p_pedido_id uuid,p_status text)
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
comment on function public.avancar_pedido(uuid,uuid,text) is
    'Administrador ativo avança confirmado/preparando/enviado/entregue em sequência, uma vez por etapa, com reserva íntegra e autoria privada. Sem novo movimento de estoque ou pagamento.';
