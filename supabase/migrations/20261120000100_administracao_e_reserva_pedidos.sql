-- Permissão administrativa atribuída somente por operador; nenhuma conta é promovida aqui.
create table privado.administradores (
    usuario_id uuid primary key references auth.users(id),
    ativo boolean not null default true,
    concedido_em timestamptz not null default now()
);
alter table privado.administradores enable row level security;
alter table privado.administradores force row level security;
revoke all on privado.administradores from public, anon, authenticated, service_role;

create function public.consultar_acesso_administrativo() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists(select 1 from privado.administradores a where a.usuario_id=(select auth.uid()) and a.ativo);
$$;
revoke all on function public.consultar_acesso_administrativo() from public, anon, authenticated;
grant execute on function public.consultar_acesso_administrativo() to authenticated;

-- Mantém as duas políticas de leitura, acrescentando autorização consultada no banco.
alter policy cliente_consulta_proprios_pedidos on public.pedidos_clientes
    using ((select auth.uid())=cliente_id or (select public.consultar_acesso_administrativo()));
alter policy cliente_consulta_itens_dos_proprios_pedidos on public.itens_pedidos_clientes
    using (exists(select 1 from public.pedidos_clientes p where p.id=pedido_id
        and (p.cliente_id=(select auth.uid()) or (select public.consultar_acesso_administrativo()))));

alter table public.pedidos_clientes add column confirmado_em timestamptz;
alter table public.pedidos_clientes add constraint confirmacao_coerente
    check ((status <> 'aguardando' or (confirmado_em is null and not reservado))
        and (status <> 'confirmado' or (confirmado_em is not null and reservado)));

-- Registro de cada reserva, com autoria/data do servidor. Sem acesso direto dos clientes.
create table privado.reservas_pedidos (
    pedido_id uuid not null,
    produto_id text not null,
    quantidade_grades integer not null check (quantidade_grades > 0),
    administrador_id uuid not null references auth.users(id),
    criado_em timestamptz not null default now(),
    primary key (pedido_id, produto_id),
    foreign key (pedido_id, produto_id) references public.itens_pedidos_clientes(pedido_id,produto_id) on delete cascade
);
alter table privado.reservas_pedidos enable row level security;
alter table privado.reservas_pedidos force row level security;
revoke all on privado.reservas_pedidos from public, anon, authenticated, service_role;

create function public.confirmar_pedido(p_administrador_id uuid,p_pedido_id uuid)
returns table (pedido_id uuid,codigo text,status text,confirmado_em timestamptz)
language plpgsql security definer set search_path = '' as $funcao$
declare
    v_administrador uuid := auth.uid();
    v_pedido public.pedidos_clientes%rowtype;
    v_item public.itens_pedidos_clientes%rowtype;
    v_produto public.produtos%rowtype;
    v_data timestamptz;
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    -- A revogação espera uma operação em andamento terminar e impede a próxima.
    perform 1 from privado.administradores a where a.usuario_id=v_administrador and a.ativo for share;
    if not found then
        raise exception using errcode='42501',message='Acesso administrativo necessário.';
    end if;
    select p.* into v_pedido from public.pedidos_clientes p where p.id=p_pedido_id for update;
    if not found then
        raise exception using errcode='22023',message='Pedido não encontrado.';
    end if;
    -- Uma resposta perdida ou cliques simultâneos não repetem a reserva.
    if v_pedido.status='confirmado' and v_pedido.reservado and v_pedido.confirmado_em is not null then
        return query select v_pedido.id,v_pedido.codigo,v_pedido.status,v_pedido.confirmado_em;
        return;
    end if;
    if v_pedido.status<>'aguardando' or v_pedido.reservado then
        raise exception using errcode='22023',message='Este pedido não está aguardando confirmação.';
    end if;
    if not exists(select 1 from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id) then
        raise exception using errcode='22023',message='Pedido sem itens; confira o registro.';
    end if;
    -- Ordem de bloqueio fixa também entre pedidos diferentes que disputam modelos.
    for v_item in select i.* from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id order by i.produto_id
    loop
        select p.* into v_produto from public.produtos p where p.id=v_item.produto_id for update;
        if not found or not v_produto.publicado or v_produto.estoque_grades<v_item.quantidade_grades then
            raise exception using errcode='22023',message='Estoque insuficiente ou modelo indisponível. Combine a revisão com o cliente antes de confirmar.';
        end if;
        if v_produto.tamanhos is distinct from v_item.tamanhos or v_produto.tipo_unidade<>v_item.tipo_unidade
            or v_produto.pecas_por_unidade<>v_item.pecas_por_unidade then
            raise exception using errcode='22023',message='A composição do modelo mudou. Combine a revisão com o cliente antes de confirmar.';
        end if;
    end loop;
    v_data := clock_timestamp();
    for v_item in select i.* from public.itens_pedidos_clientes i where i.pedido_id=v_pedido.id order by i.produto_id
    loop
        update public.produtos p set estoque_grades=p.estoque_grades-v_item.quantidade_grades where p.id=v_item.produto_id;
        insert into privado.reservas_pedidos(pedido_id,produto_id,quantidade_grades,administrador_id,criado_em)
            values(v_pedido.id,v_item.produto_id,v_item.quantidade_grades,v_administrador,v_data);
    end loop;
    update public.pedidos_clientes p set status='confirmado',reservado=true,confirmado_em=v_data where p.id=v_pedido.id;
    return query select v_pedido.id,v_pedido.codigo,'confirmado'::text,v_data;
end;
$funcao$;
revoke all on function public.confirmar_pedido(uuid,uuid) from public, anon, authenticated;
grant execute on function public.confirmar_pedido(uuid,uuid) to authenticated;
comment on function public.confirmar_pedido(uuid,uuid) is
    'Exige administrador ativo no banco; confirma e reserva todos os itens atomicamente, sem repetir movimentos. Não confirma pagamento.';
