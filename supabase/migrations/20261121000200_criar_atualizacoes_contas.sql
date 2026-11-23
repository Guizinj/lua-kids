-- Apenas avisos por conta; nomes, telefones, pedidos, endereços e arquivos não entram no WAL publicado.
create table public.atualizacoes_contas (
    usuario_id uuid primary key references auth.users(id) on delete cascade,
    sequencia bigint not null default 1 check(sequencia>0),
    atualizado_em timestamptz not null default clock_timestamp()
);
alter table public.atualizacoes_contas enable row level security;
alter table public.atualizacoes_contas force row level security;
revoke all on public.atualizacoes_contas from public,anon,authenticated,service_role;
grant select on public.atualizacoes_contas to authenticated;
create policy conta_consulta_seu_aviso on public.atualizacoes_contas for select to authenticated
    using ((select auth.uid())=usuario_id and (select public.consultar_sessao_comprovante()));

-- Ordem de travas fixa entre contas que recebem avisos da mesma transação.
create function privado.sinalizar_contas_pedido(p_usuario_id uuid) returns void
language sql security definer set search_path='' as $$
    insert into public.atualizacoes_contas(usuario_id)
        select a.usuario_id from (
            select p_usuario_id as usuario_id where p_usuario_id is not null
            union select usuario_id from privado.administradores where ativo
        ) a order by a.usuario_id
        on conflict(usuario_id) do update set sequencia=public.atualizacoes_contas.sequencia+1,
            atualizado_em=clock_timestamp();
$$;
revoke all on function privado.sinalizar_contas_pedido(uuid) from public,anon,authenticated,service_role;

create function privado.avisar_mudanca_pedido() returns trigger
language plpgsql security definer set search_path='' as $$
begin
    if tg_op='DELETE' then perform privado.sinalizar_contas_pedido(old.cliente_id);
    elsif tg_op='INSERT' or to_jsonb(new) is distinct from to_jsonb(old) then
        perform privado.sinalizar_contas_pedido(new.cliente_id);
    end if;
    return null;
end;
$$;
revoke all on function privado.avisar_mudanca_pedido() from public,anon,authenticated,service_role;
create trigger pedido_avisa_contas after insert or update or delete on public.pedidos_clientes
    for each row execute function privado.avisar_mudanca_pedido();

create function privado.avisar_mudanca_comprovante() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_cliente uuid;
begin
    if tg_op='UPDATE' and to_jsonb(new) is not distinct from to_jsonb(old) then return null; end if;
    select p.cliente_id into v_cliente from public.pedidos_clientes p
        where p.id=case when tg_op='DELETE' then old.pedido_id else new.pedido_id end;
    -- Na exclusão em cascata do pedido, o gatilho do próprio pedido já sinaliza a conta.
    if found then perform privado.sinalizar_contas_pedido(v_cliente); end if;
    return null;
end;
$$;
revoke all on function privado.avisar_mudanca_comprovante() from public,anon,authenticated,service_role;
create trigger comprovante_avisa_contas after insert or update or delete on public.comprovantes_pedidos
    for each row execute function privado.avisar_mudanca_comprovante();

create function privado.avisar_mudanca_administrador() returns trigger
language plpgsql security definer set search_path='' as $$
begin
    if tg_op='DELETE' then perform privado.sinalizar_contas_pedido(old.usuario_id);
    elsif tg_op='INSERT' or to_jsonb(new) is distinct from to_jsonb(old) then
        perform privado.sinalizar_contas_pedido(new.usuario_id);
    end if;
    return null;
end;
$$;
revoke all on function privado.avisar_mudanca_administrador() from public,anon,authenticated,service_role;
create trigger administrador_avisa_contas after insert or update or delete on privado.administradores
    for each row execute function privado.avisar_mudanca_administrador();

-- Não publicar DELETE: essa modalidade não aplica RLS aos registros excluídos.
-- Esta publicação é exclusiva dos sinais. Divergência no destino requer revisão antes de aplicar.
do $$
begin
    if exists(select 1 from pg_publication where pubname='supabase_realtime' and puballtables)
        or exists(select 1 from pg_publication_tables where pubname='supabase_realtime') then
        raise exception 'Revise a publicação supabase_realtime existente antes de adicionar os avisos.';
    end if;
    if not exists(select 1 from pg_publication where pubname='supabase_realtime') then
        create publication supabase_realtime;
    end if;
end;
$$;
alter publication supabase_realtime set (publish='insert,update');
alter publication supabase_realtime add table public.atualizacoes_contas;
comment on table public.atualizacoes_contas is
    'Sinal por conta, sob RLS/sessão ativa. Realtime entrega somente versão/data; dados oficiais são relidos com as permissões atuais. Sem escrita direta ou histórico de pedidos.';
