-- Estrutura portável; o agendamento nasce pausado e sem URL/segredo do ambiente.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault;

-- Filas HTTP podem conter o segredo dedicado; somente o operador/banco as consulta.
revoke all on net.http_request_queue,net._http_response from public,anon,authenticated,service_role;
revoke all on all tables in schema cron from public,anon,authenticated,service_role;
revoke all on vault.secrets,vault.decrypted_secrets from public,anon,authenticated,service_role;

create table privado.configuracao_coleta_comprovantes (
    unica boolean primary key default true check(unica),
    url_funcao text not null check(length(url_funcao) between 20 and 300),
    segredo_id uuid not null references vault.secrets(id),
    ativa boolean not null default false,
    execucao_id uuid,
    expira_em timestamptz,
    disparado_em timestamptz,
    requisicao_id bigint
);
create table privado.execucoes_coleta_comprovantes (
    id uuid primary key,
    iniciado_em timestamptz not null default clock_timestamp(),
    expira_em timestamptz not null default clock_timestamp()+interval '2 minutes',
    finalizado_em timestamptz,
    estado text not null default 'em_andamento' check(estado in ('em_andamento','concluida','falhou','expirada')),
    operacoes uuid[] not null default '{}',
    selecionados integer not null default 0 check(selecionados between 0 and 50),
    removidos integer not null default 0 check(removidos between 0 and 50),
    confirmados integer not null default 0 check(confirmados between 0 and 50),
    falha text check(falha in ('armazenamento_indisponivel','conferencia_armazenamento','execucao_expirada'))
);
alter table privado.configuracao_coleta_comprovantes enable row level security;
alter table privado.configuracao_coleta_comprovantes force row level security;
alter table privado.execucoes_coleta_comprovantes enable row level security;
alter table privado.execucoes_coleta_comprovantes force row level security;
revoke all on privado.configuracao_coleta_comprovantes,privado.execucoes_coleta_comprovantes from public,anon,authenticated,service_role;
create index coleta_comprovantes_historico on privado.execucoes_coleta_comprovantes(iniciado_em desc);

-- Reconfere também arquivos que chegaram tarde, após uma remoção já confirmada.
-- Nunca remover storage.objects por SQL: a exclusão física passa pela API de Storage.
create or replace function public.limpar_comprovantes(p_ids uuid[] default null) returns table(id uuid,caminho text)
language plpgsql security definer set search_path='' as $funcao$
declare v_operacao privado.operacoes_comprovantes%rowtype;
begin
    if p_ids is not null then
        if cardinality(p_ids)>50 then raise exception using errcode='22023',message='Lote de coleta inválido.'; end if;
        update privado.operacoes_comprovantes o set limpo_em=clock_timestamp()
            where o.id=any(p_ids) and o.tipo='anexar' and o.estado<>'pendente'
            and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id)
            and not exists(select 1 from storage.objects s where s.bucket_id='comprovantes-despacho'
                and s.name=o.pedido_id::text||'/'||o.id::text||'.jpg');
    end if;
    for v_operacao in select o.* from privado.operacoes_comprovantes o
        where o.tipo='anexar' and (o.estado<>'pendente' or o.expira_em<=clock_timestamp())
        and (o.limpo_em is null or exists(select 1 from storage.objects s where s.bucket_id='comprovantes-despacho'
            and s.name=o.pedido_id::text||'/'||o.id::text||'.jpg'))
        and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id)
        order by o.criado_em,o.id limit 50 for update of o skip locked
    loop
        if v_operacao.estado='pendente' then
            update privado.operacoes_comprovantes o set estado='falhou',concluido_em=clock_timestamp() where o.id=v_operacao.id;
        end if;
        id:=v_operacao.id;
        caminho:=v_operacao.pedido_id::text||'/'||v_operacao.id::text||'.jpg';
        return next;
    end loop;
end;
$funcao$;

create function public.iniciar_coleta_comprovantes(p_segredo text,p_execucao_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $funcao$
declare v_config privado.configuracao_coleta_comprovantes%rowtype; v_itens jsonb; v_ids uuid[];
begin
    select * into v_config from privado.configuracao_coleta_comprovantes where unica for update;
    if not found or not v_config.ativa or p_segredo is null or p_segredo !~ '^[a-f0-9]{64}$'
        or not exists(select 1 from vault.decrypted_secrets s where s.id=v_config.segredo_id
            and extensions.digest(s.decrypted_secret,'sha256')=extensions.digest(p_segredo,'sha256')) then
        raise exception using errcode='42501',message='Acesso exclusivo da manutenção.';
    end if;
    if p_execucao_id is null then raise exception using errcode='22023',message='Execução inválida.'; end if;
    if v_config.execucao_id is not null and v_config.expira_em>clock_timestamp() then
        return jsonb_build_object('situacao','ocupada');
    end if;
    if v_config.execucao_id is not null then
        update privado.execucoes_coleta_comprovantes set estado='expirada',finalizado_em=clock_timestamp(),falha='execucao_expirada'
            where id=v_config.execucao_id and estado='em_andamento';
    end if;
    if exists(select 1 from privado.execucoes_coleta_comprovantes where id=p_execucao_id) then
        raise exception using errcode='22023',message='Execução já utilizada.';
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'caminho',c.caminho)),'[]'::jsonb),coalesce(array_agg(c.id),'{}'::uuid[])
        into v_itens,v_ids from public.limpar_comprovantes() c;
    insert into privado.execucoes_coleta_comprovantes(id,operacoes,selecionados)
        values(p_execucao_id,v_ids,cardinality(v_ids));
    update privado.configuracao_coleta_comprovantes set execucao_id=p_execucao_id,expira_em=clock_timestamp()+interval '2 minutes' where unica;
    return jsonb_build_object('situacao','iniciada','id',p_execucao_id,'itens',v_itens);
end;
$funcao$;

create function public.finalizar_coleta_comprovantes(p_execucao_id uuid,p_sucesso boolean,p_removidos integer default 0) returns jsonb
language plpgsql security definer set search_path='' as $funcao$
declare v_config privado.configuracao_coleta_comprovantes%rowtype;
    v_execucao privado.execucoes_coleta_comprovantes%rowtype; v_confirmados integer:=0; v_estado text; v_falha text;
begin
    select * into v_config from privado.configuracao_coleta_comprovantes where unica for update;
    select * into v_execucao from privado.execucoes_coleta_comprovantes where id=p_execucao_id for update;
    if not found or v_config.execucao_id is distinct from p_execucao_id or v_config.expira_em<=clock_timestamp()
        or v_execucao.estado<>'em_andamento' then
        raise exception using errcode='22023',message='Execução encerrada ou expirada.';
    end if;
    if p_sucesso is null or p_removidos is null or p_removidos<0 or p_removidos>v_execucao.selecionados then
        raise exception using errcode='22023',message='Resultado da coleta inválido.';
    end if;
    if p_sucesso then
        perform public.limpar_comprovantes(v_execucao.operacoes);
        select count(*) into v_confirmados from privado.operacoes_comprovantes o
            where o.id=any(v_execucao.operacoes) and o.estado<>'pendente' and o.limpo_em is not null
            and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id)
            and not exists(select 1 from storage.objects s where s.bucket_id='comprovantes-despacho'
                and s.name=o.pedido_id::text||'/'||o.id::text||'.jpg');
    end if;
    v_estado:=case when p_sucesso and v_confirmados=v_execucao.selecionados then 'concluida' else 'falhou' end;
    v_falha:=case when not p_sucesso then 'armazenamento_indisponivel'
        when v_confirmados<>v_execucao.selecionados then 'conferencia_armazenamento' else null end;
    update privado.execucoes_coleta_comprovantes set estado=v_estado,finalizado_em=clock_timestamp(),
        removidos=p_removidos,confirmados=v_confirmados,falha=v_falha where id=p_execucao_id;
    update privado.configuracao_coleta_comprovantes set execucao_id=null,expira_em=null where unica;
    -- Retenção apenas do histórico técnico da tarefa; a trilha dos comprovantes permanece.
    delete from privado.execucoes_coleta_comprovantes where estado<>'em_andamento' and finalizado_em<clock_timestamp()-interval '30 days';
    return jsonb_build_object('situacao',v_estado,'selecionados',v_execucao.selecionados,'confirmados',v_confirmados,'removidos',p_removidos);
end;
$funcao$;

create function privado.disparar_coleta_comprovantes() returns bigint
language plpgsql security definer set search_path='' as $funcao$
declare v_config privado.configuracao_coleta_comprovantes%rowtype; v_segredo text; v_requisicao bigint;
begin
    select * into v_config from privado.configuracao_coleta_comprovantes where unica for update;
    if not found or not v_config.ativa or v_config.disparado_em>clock_timestamp()-interval '1 minute'
        or (v_config.execucao_id is not null and v_config.expira_em>clock_timestamp()) then return null; end if;
    select decrypted_secret into v_segredo from vault.decrypted_secrets where id=v_config.segredo_id;
    if v_segredo is null then raise exception 'Segredo da manutenção indisponível.'; end if;
    select net.http_post(url:=v_config.url_funcao,body:='{}'::jsonb,
        headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||v_segredo),
        timeout_milliseconds:=60000) into v_requisicao;
    update privado.configuracao_coleta_comprovantes set disparado_em=clock_timestamp(),requisicao_id=v_requisicao where unica;
    return v_requisicao;
end;
$funcao$;

revoke all on function public.iniciar_coleta_comprovantes(text,uuid),public.finalizar_coleta_comprovantes(uuid,boolean,integer)
    from public,anon,authenticated;
grant execute on function public.iniciar_coleta_comprovantes(text,uuid),public.finalizar_coleta_comprovantes(uuid,boolean,integer) to service_role;
revoke all on function privado.disparar_coleta_comprovantes() from public,anon,authenticated,service_role;

-- O comando não contém URL, token ou chave do projeto. Ativar exige preparação do ambiente.
do $$ declare v_job bigint;
begin
    if exists(select 1 from cron.job where jobname='lua-kids-limpar-comprovantes') then
        raise exception 'Revise o agendamento de comprovantes existente antes de aplicar a migração.';
    end if;
    select cron.schedule('lua-kids-limpar-comprovantes','*/15 * * * *','select privado.disparar_coleta_comprovantes();') into v_job;
    perform cron.alter_job(v_job,active:=false);
end; $$;
comment on table privado.execucoes_coleta_comprovantes is
    'Histórico técnico privado: lotes de até 50, execução exclusiva com prazo de 2 minutos, confirmação pelo Storage e retenção de 30 dias. Não altera pedidos/estoque.';
