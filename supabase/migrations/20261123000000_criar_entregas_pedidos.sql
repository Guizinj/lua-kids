-- Transporte efetivo e rastreio separados da preferência/endereço histórico do pedido.
-- Depende das doze primeiras migrações; Realtime e coleta periódica são opcionais.
create function privado.link_rastreio_valido(p_link text) returns boolean
language sql immutable parallel safe set search_path='' as $$
    select p_link is not null and (p_link='' or (
        char_length(p_link)<=2048
        and p_link ~* '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]\\]*)?$'
        and coalesce(substring(p_link from '^https://[^/?#:]+:([0-9]+)')::integer between 1 and 65535,true)
    ));
$$;
revoke all on function privado.link_rastreio_valido(text) from public,anon,authenticated,service_role;

create table public.entregas_pedidos (
    pedido_id uuid primary key references public.pedidos_clientes(id) on delete cascade,
    tipo_transporte text not null check(tipo_transporte in ('local','correios','transportadora','loteiro','combinar')),
    responsavel text not null default '' check(responsavel=btrim(responsavel) and char_length(responsavel)<=120),
    codigo_rastreio text not null default '' check(codigo_rastreio=btrim(codigo_rastreio) and char_length(codigo_rastreio)<=120),
    link_rastreio text not null default '' check(link_rastreio=btrim(link_rastreio) and privado.link_rastreio_valido(link_rastreio)),
    orientacoes text not null default '' check(orientacoes=btrim(orientacoes) and char_length(orientacoes)<=1000),
    versao uuid not null unique,
    alterado_em timestamptz not null
);
alter table public.entregas_pedidos enable row level security;
alter table public.entregas_pedidos force row level security;
revoke all on public.entregas_pedidos from public,anon,authenticated,service_role;
grant select on public.entregas_pedidos to authenticated;
create policy conta_consulta_entrega_do_pedido on public.entregas_pedidos for select to authenticated
    using ((select public.consultar_sessao_comprovante()) and exists (
        select 1 from public.pedidos_clientes p where p.id=pedido_id
        and (p.cliente_id=(select auth.uid()) or (select public.consultar_acesso_administrativo()))
    ));

-- Histórico de edição privado, incluindo autor/data do servidor; não expor na API.
create table privado.alteracoes_entregas_pedidos (
    versao uuid primary key,
    pedido_id uuid not null references public.pedidos_clientes(id) on delete cascade,
    administrador_id uuid not null references auth.users(id),
    anterior jsonb,
    atual jsonb not null,
    alterado_em timestamptz not null
);
alter table privado.alteracoes_entregas_pedidos enable row level security;
alter table privado.alteracoes_entregas_pedidos force row level security;
revoke all on privado.alteracoes_entregas_pedidos from public,anon,authenticated,service_role;

create function public.salvar_entrega_pedido(p_administrador_id uuid,p_pedido_id uuid,p_dados jsonb,p_versao_base uuid default null)
returns setof public.entregas_pedidos
language plpgsql security definer set search_path='' as $funcao$
declare
    v_administrador uuid := auth.uid();
    v_pedido public.pedidos_clientes%rowtype;
    v_anterior public.entregas_pedidos%rowtype;
    v_novo public.entregas_pedidos%rowtype;
    v_dados jsonb;
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador
        or not public.consultar_sessao_comprovante() then
        raise exception using errcode='42501',message='Confira a sessão administrativa.';
    end if;
    perform 1 from privado.administradores a where a.usuario_id=v_administrador and a.ativo for share;
    if not found then raise exception using errcode='42501',message='Acesso administrativo necessário.'; end if;
    -- A trava do pedido serializa primeira gravação e alterações, sem mudar status/estoque.
    select p.* into v_pedido from public.pedidos_clientes p where p.id=p_pedido_id for update;
    if not found then raise exception using errcode='22023',message='Pedido não encontrado.'; end if;
    if p_dados is null or jsonb_typeof(p_dados)<>'object' then
        raise exception using errcode='22023',message='Confira os dados de entrega.';
    end if;
    if exists(select 1 from jsonb_each(p_dados) d where d.key not in ('tipo','nome','codigo','link','orientacoes')
        or jsonb_typeof(d.value)<>'string') then
        raise exception using errcode='22023',message='Confira os campos de entrega.';
    end if;
    v_novo.pedido_id := v_pedido.id;
    v_novo.tipo_transporte := btrim(p_dados->>'tipo');
    v_novo.responsavel := btrim(coalesce(p_dados->>'nome',''));
    v_novo.codigo_rastreio := btrim(coalesce(p_dados->>'codigo',''));
    v_novo.link_rastreio := btrim(coalesce(p_dados->>'link',''));
    v_novo.orientacoes := btrim(coalesce(p_dados->>'orientacoes',''));
    if v_novo.tipo_transporte is null or v_novo.tipo_transporte not in ('local','correios','transportadora','loteiro','combinar')
        or (v_pedido.entrega_tipo='local') is distinct from (v_novo.tipo_transporte='local')
        or char_length(v_novo.responsavel)>120 or char_length(v_novo.codigo_rastreio)>120
        or char_length(v_novo.orientacoes)>1000 or not privado.link_rastreio_valido(v_novo.link_rastreio) then
        raise exception using errcode='22023',message='Confira o transporte, os tamanhos dos campos e o link HTTPS sem credenciais.';
    end if;
    select e.* into v_anterior from public.entregas_pedidos e where e.pedido_id=v_pedido.id;
    v_dados := to_jsonb(v_novo)-array['versao','alterado_em'];
    -- Repetir a mesma gravação recupera o resultado, inclusive após perda de resposta.
    if v_anterior.pedido_id is not null and (to_jsonb(v_anterior)-array['versao','alterado_em'])=v_dados then
        return next v_anterior; return;
    end if;
    if p_versao_base is distinct from v_anterior.versao then
        raise exception using errcode='40001',message='A entrega mudou em outra tela. Atualize o pedido antes de editar novamente.';
    end if;
    v_novo.versao := gen_random_uuid();
    v_novo.alterado_em := clock_timestamp();
    insert into public.entregas_pedidos select v_novo.*
        on conflict(pedido_id) do update set tipo_transporte=excluded.tipo_transporte,responsavel=excluded.responsavel,
            codigo_rastreio=excluded.codigo_rastreio,link_rastreio=excluded.link_rastreio,orientacoes=excluded.orientacoes,
            versao=excluded.versao,alterado_em=excluded.alterado_em;
    insert into privado.alteracoes_entregas_pedidos(versao,pedido_id,administrador_id,anterior,atual,alterado_em)
        values(v_novo.versao,v_pedido.id,v_administrador,
            case when v_anterior.pedido_id is null then null else to_jsonb(v_anterior) end,to_jsonb(v_novo),v_novo.alterado_em);
    -- Usa os sinais se a migração opcional de Realtime já existir no ambiente.
    if to_regprocedure('privado.sinalizar_contas_pedido(uuid)') is not null then
        execute 'select privado.sinalizar_contas_pedido($1)' using v_pedido.cliente_id;
    end if;
    return next v_novo;
end;
$funcao$;
revoke all on function public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid) to authenticated;
comment on table public.entregas_pedidos is 'Envio atual por pedido, somente leitura pelo cliente dono ou administrador ativo, com sessão durável. Sem escrita direta.';
comment on function public.salvar_entrega_pedido(uuid,uuid,jsonb,uuid) is 'Administrador com sessão ativa salva envio com versão esperada, validação e trilha privada. Não altera endereço, frete, pagamento, status ou estoque.';
