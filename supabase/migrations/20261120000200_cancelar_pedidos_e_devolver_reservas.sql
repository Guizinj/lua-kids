-- Cancelamento administrativo e devolução auditável, sem editar migrações anteriores.
alter table public.pedidos_clientes add column cancelado_em timestamptz;
alter table public.pedidos_clientes add constraint cancelamento_coerente
    check ((status <> 'cancelado' or (cancelado_em is not null and not reservado))
        and (cancelado_em is null or status='cancelado'));

alter table privado.reservas_pedidos add column devolvido_em timestamptz;
alter table privado.reservas_pedidos add column devolvido_por uuid references auth.users(id);
alter table privado.reservas_pedidos add constraint devolucao_coerente
    check ((devolvido_em is null and devolvido_por is null)
        or (devolvido_em is not null and devolvido_por is not null and devolvido_em>=criado_em));

create table privado.cancelamentos_pedidos (
    pedido_id uuid primary key references public.pedidos_clientes(id) on delete cascade,
    administrador_id uuid not null references auth.users(id),
    criado_em timestamptz not null,
    devolveu_estoque boolean not null
);
alter table privado.cancelamentos_pedidos enable row level security;
alter table privado.cancelamentos_pedidos force row level security;
revoke all on privado.cancelamentos_pedidos from public, anon, authenticated, service_role;

create function public.cancelar_pedido(p_administrador_id uuid,p_pedido_id uuid)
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
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    perform 1 from privado.administradores a where a.usuario_id=v_administrador and a.ativo for share;
    if not found then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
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
    insert into privado.cancelamentos_pedidos(pedido_id,administrador_id,criado_em,devolveu_estoque)
        values(v_pedido.id,v_administrador,v_data,v_devolver);
    update public.pedidos_clientes p set status='cancelado',reservado=false,cancelado_em=v_data where p.id=v_pedido.id;
    return query select v_pedido.id,v_pedido.codigo,'cancelado'::text,v_data,v_devolver;
end;
$funcao$;
revoke all on function public.cancelar_pedido(uuid,uuid) from public, anon, authenticated;
grant execute on function public.cancelar_pedido(uuid,uuid) to authenticated;
comment on function public.cancelar_pedido(uuid,uuid) is
    'Administrador ativo cancela antes do envio; devolve somente a reserva registrada, atomicamente e uma vez. Não altera pagamentos.';
