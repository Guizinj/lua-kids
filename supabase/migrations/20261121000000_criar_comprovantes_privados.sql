-- Arquivos só passam pela Edge Function: nenhuma política libera o bucket a JWTs de clientes.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('comprovantes-despacho','comprovantes-despacho',false,1048576,array['image/jpeg']);

create table public.comprovantes_pedidos (
    pedido_id uuid primary key references public.pedidos_clientes(id) on delete cascade,
    id uuid not null unique,
    caminho text not null unique check(caminho=pedido_id::text||'/'||id::text||'.jpg'),
    tamanho integer not null check(tamanho between 1 and 1048576),
    sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
    criado_em timestamptz not null default clock_timestamp()
);
alter table public.comprovantes_pedidos enable row level security;
alter table public.comprovantes_pedidos force row level security;
revoke all on public.comprovantes_pedidos from public,anon,authenticated,service_role;
grant select on public.comprovantes_pedidos to authenticated;
create policy cliente_consulta_comprovante_do_pedido on public.comprovantes_pedidos for select to authenticated
using (exists(select 1 from public.pedidos_clientes p where p.id=pedido_id
    and (p.cliente_id=(select auth.uid()) or (select public.consultar_acesso_administrativo()))));

-- Trilha e intenção durável antes do upload permitem recuperar resposta perdida e localizar órfãos.
create table privado.operacoes_comprovantes (
    id uuid primary key,
    pedido_id uuid not null references public.pedidos_clientes(id) on delete cascade,
    administrador_id uuid not null references auth.users(id),
    tipo text not null check(tipo in ('anexar','remover')),
    versao_base uuid,
    estado text not null default 'pendente' check(estado in ('pendente','concluida','falhou')),
    criado_em timestamptz not null default clock_timestamp(),
    expira_em timestamptz not null default clock_timestamp()+interval '5 minutes',
    concluido_em timestamptz,
    limpo_em timestamptz,
    tamanho integer check(tamanho between 1 and 1048576),
    sha256 text check(sha256 ~ '^[a-f0-9]{64}$')
);
create unique index comprovante_uma_operacao_pendente on privado.operacoes_comprovantes(pedido_id) where estado='pendente';
create index comprovante_limite_administrador on privado.operacoes_comprovantes(administrador_id,criado_em);
alter table privado.operacoes_comprovantes enable row level security;
alter table privado.operacoes_comprovantes force row level security;
revoke all on privado.operacoes_comprovantes from public,anon,authenticated,service_role;

-- Só o servidor pode chamá-la: a identidade vem de getUser(), nunca de um campo do navegador.
create function public.operar_comprovante(p_acao text,p_administrador_id uuid,p_pedido_id uuid,
    p_operacao_id uuid,p_versao_base uuid default null,p_tamanho integer default null,p_sha256 text default null)
returns jsonb language plpgsql security definer set search_path='' as $funcao$
declare
    v_pedido public.pedidos_clientes%rowtype;
    v_atual public.comprovantes_pedidos%rowtype;
    v_operacao privado.operacoes_comprovantes%rowtype;
    v_caminho text;
begin
    if p_acao is null or p_acao not in ('anexar','remover','concluir','falhar') or p_operacao_id is null then
        raise exception using errcode='22023',message='Operação de comprovante inválida.';
    end if;
    -- Bloqueio exclusivo também serializa a contagem do limite entre pedidos diferentes.
    perform 1 from privado.administradores a where a.usuario_id=p_administrador_id and a.ativo for update;
    if not found then raise exception using errcode='42501',message='Acesso administrativo necessário.'; end if;
    select p.* into v_pedido from public.pedidos_clientes p where p.id=p_pedido_id for update;
    if not found then raise exception using errcode='22023',message='Pedido não encontrado.'; end if;
    select c.* into v_atual from public.comprovantes_pedidos c where c.pedido_id=p_pedido_id;
    select o.* into v_operacao from privado.operacoes_comprovantes o where o.id=p_operacao_id for update;
    if found then
        if v_operacao.administrador_id<>p_administrador_id or v_operacao.pedido_id<>p_pedido_id
            or v_operacao.versao_base is distinct from p_versao_base
            or (p_acao in ('anexar','remover') and v_operacao.tipo<>p_acao) then
            raise exception using errcode='22023',message='Referência de comprovante divergente.';
        end if;
        if v_operacao.estado='concluida' then
            return jsonb_build_object('estado','concluida','id',v_operacao.id);
        end if;
        if p_acao='falhar' then
            update privado.operacoes_comprovantes set estado='falhou',concluido_em=clock_timestamp() where id=p_operacao_id and estado='pendente';
            return jsonb_build_object('estado','falhou','id',p_operacao_id);
        end if;
        if v_operacao.estado<>'pendente' or v_operacao.expira_em<=clock_timestamp() then
            raise exception using errcode='22023',message='Envio encerrado. Atualize o pedido e selecione a imagem novamente.';
        end if;
        if p_acao in ('anexar','remover') then
            -- Não repetir upload enquanto a primeira requisição ainda pode estar trabalhando.
            raise exception using errcode='55P03',message='Um envio está em conferência. Atualize o pedido antes de tentar novamente.';
        end if;
    else
        if p_acao not in ('anexar','remover') then raise exception using errcode='22023',message='Envio não encontrado.'; end if;
        if p_tamanho is not null or p_sha256 is not null then raise exception using errcode='22023',message='Metadados devem vir da imagem validada.'; end if;
        if v_atual.id is distinct from p_versao_base then raise exception using errcode='22023',message='O comprovante mudou. Atualize o pedido antes de continuar.'; end if;
        if p_acao='anexar' and v_pedido.status in ('aguardando','cancelado') then
            raise exception using errcode='22023',message='Anexe o despacho após confirmar o pedido.';
        end if;
        if p_acao='remover' and v_atual.id is null then raise exception using errcode='22023',message='Este pedido não possui comprovante.'; end if;
        if (select count(*) from privado.operacoes_comprovantes o where o.administrador_id=p_administrador_id
                and o.criado_em>clock_timestamp()-interval '1 hour')>=10
            or (select count(*) from privado.operacoes_comprovantes o where o.administrador_id=p_administrador_id
                and o.criado_em>clock_timestamp()-interval '1 day')>=30 then
            raise exception using errcode='P0001',message='Limite de comprovantes atingido. Tente mais tarde.';
        end if;
        update privado.operacoes_comprovantes set estado='falhou',concluido_em=clock_timestamp()
            where pedido_id=p_pedido_id and estado='pendente' and expira_em<=clock_timestamp();
        if exists(select 1 from privado.operacoes_comprovantes o where o.pedido_id=p_pedido_id and o.estado='pendente') then
            raise exception using errcode='55P03',message='Um envio está em andamento. Aguarde e atualize o pedido.';
        end if;
        insert into privado.operacoes_comprovantes(id,pedido_id,administrador_id,tipo,versao_base)
            values(p_operacao_id,p_pedido_id,p_administrador_id,p_acao,p_versao_base);
        return jsonb_build_object('estado','pendente','id',p_operacao_id);
    end if;
    -- Reconfere o estado após o upload: cancelamento/revogação/versão antiga não publicam arquivo.
    if v_atual.id is distinct from v_operacao.versao_base then raise exception using errcode='22023',message='O comprovante mudou. Atualize o pedido.'; end if;
    if v_operacao.tipo='anexar' then
        if v_pedido.status in ('aguardando','cancelado') then raise exception using errcode='22023',message='Este pedido não permite anexar despacho.'; end if;
        if p_tamanho is null or p_tamanho not between 1 and 1048576 or p_sha256 is null or p_sha256 !~ '^[a-f0-9]{64}$' then
            raise exception using errcode='22023',message='Imagem validada necessária.';
        end if;
        v_caminho:=p_pedido_id::text||'/'||p_operacao_id::text||'.jpg';
        if not exists(select 1 from storage.objects o where o.bucket_id='comprovantes-despacho' and o.name=v_caminho
            and o.metadata->>'mimetype'='image/jpeg' and (o.metadata->>'size')::bigint=p_tamanho) then
            raise exception using errcode='22023',message='Arquivo ainda não confirmado no armazenamento.';
        end if;
        insert into public.comprovantes_pedidos(pedido_id,id,caminho,tamanho,sha256)
            values(p_pedido_id,p_operacao_id,v_caminho,p_tamanho,p_sha256)
            on conflict(pedido_id) do update set id=excluded.id,caminho=excluded.caminho,tamanho=excluded.tamanho,
                sha256=excluded.sha256,criado_em=clock_timestamp();
    else
        delete from public.comprovantes_pedidos where pedido_id=p_pedido_id;
    end if;
    update privado.operacoes_comprovantes set estado='concluida',concluido_em=clock_timestamp(),tamanho=p_tamanho,sha256=p_sha256 where id=p_operacao_id;
    return jsonb_build_object('estado','concluida','id',p_operacao_id);
end;
$funcao$;
revoke all on function public.operar_comprovante(text,uuid,uuid,uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.operar_comprovante(text,uuid,uuid,uuid,uuid,integer,text) to service_role;

-- Coleta limitada: não apaga o arquivo ativo nem uploads com intenção ainda válida.
create function public.limpar_comprovantes(p_ids uuid[] default null) returns table(id uuid,caminho text)
language plpgsql security definer set search_path='' as $funcao$
begin
    if p_ids is not null then
        update privado.operacoes_comprovantes o set limpo_em=clock_timestamp()
            where o.id=any(p_ids) and o.tipo='anexar' and o.limpo_em is null
            and (o.estado<>'pendente' or o.expira_em<=clock_timestamp())
            and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id);
    end if;
    return query select o.id,o.pedido_id::text||'/'||o.id::text||'.jpg' from privado.operacoes_comprovantes o
        where o.tipo='anexar' and o.limpo_em is null and (o.estado<>'pendente' or o.expira_em<=clock_timestamp())
        and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id) order by o.criado_em limit 50;
end;
$funcao$;
revoke all on function public.limpar_comprovantes(uuid[]) from public,anon,authenticated;
grant execute on function public.limpar_comprovantes(uuid[]) to service_role;

-- getUser valida o JWT; a sessão durável também precisa continuar existente após a saída.
create function public.consultar_sessao_comprovante() returns boolean
language sql stable security definer set search_path='' as $$
    select exists(select 1 from auth.sessions s where s.id::text=(auth.jwt()->>'session_id')
        and s.user_id=(select auth.uid()) and (s.not_after is null or s.not_after>now()));
$$;
revoke all on function public.consultar_sessao_comprovante() from public,anon,authenticated;
grant execute on function public.consultar_sessao_comprovante() to authenticated;

comment on table public.comprovantes_pedidos is 'Comprovante atual por pedido; conteúdo privado servido pela função autenticada, sem URLs públicas/assinadas.';
comment on function public.operar_comprovante(text,uuid,uuid,uuid,uuid,integer,text) is
    'Exclusiva do servidor. Intenção durável, limites 10/h e 30/d por administrador ativo, versão esperada e trilha. Não modifica pedido, pagamento ou estoque.';
