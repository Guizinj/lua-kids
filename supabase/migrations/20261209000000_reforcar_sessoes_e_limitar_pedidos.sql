-- Reforço incremental: não copia configurações/contas de teste nem reescreve migrações anteriores.
-- Sessão durável, conta ativa e validade conferidas em toda consulta/ação privada.
create function public.consultar_sessao_ativa() returns boolean
language sql stable security definer set search_path='' as $$
    select exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id
        where s.id::text=(auth.jwt()->>'session_id') and s.user_id=(select auth.uid())
        and (s.not_after is null or s.not_after>now()) and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=now()));
$$;
revoke all on function public.consultar_sessao_ativa() from public,anon,authenticated;
grant execute on function public.consultar_sessao_ativa() to authenticated;

-- Compatibilidade com comprovantes, entregas, pagamentos e avisos já publicados.
create or replace function public.consultar_sessao_comprovante() returns boolean
language sql stable security definer set search_path='' as $$
    select public.consultar_sessao_ativa();
$$;

create or replace function public.consultar_acesso_administrativo() returns boolean
language sql stable security definer set search_path='' as $$
    select public.consultar_sessao_ativa() and exists(
        select 1 from privado.administradores a where a.usuario_id=(select auth.uid()) and a.ativo);
$$;

-- Mantém as mesmas concessões por coluna e o isolamento por proprietário.
alter policy cliente_consulta_propria_ficha on public.perfis_clientes
    using ((select public.consultar_sessao_ativa()) and (select auth.uid())=id);
alter policy cliente_cria_propria_ficha on public.perfis_clientes
    with check ((select public.consultar_sessao_ativa()) and (select auth.uid())=id);
alter policy cliente_atualiza_proprio_nome on public.perfis_clientes
    using ((select public.consultar_sessao_ativa()) and (select auth.uid())=id)
    with check ((select public.consultar_sessao_ativa()) and (select auth.uid())=id);
alter policy cliente_consulta_proprio_endereco on public.enderecos_clientes
    using ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id);
alter policy cliente_cria_proprio_endereco on public.enderecos_clientes
    with check ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id);
alter policy cliente_atualiza_proprio_endereco on public.enderecos_clientes
    using ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id)
    with check ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id);
alter policy cliente_consulta_proprios_favoritos on public.favoritos_clientes
    using ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id);
alter policy cliente_guarda_proprio_favorito_publicado on public.favoritos_clientes
    with check ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id and exists(select 1 from public.produtos p where p.id=produto_id and p.publicado));
alter policy cliente_remove_proprio_favorito on public.favoritos_clientes
    using ((select public.consultar_sessao_ativa()) and (select auth.uid())=cliente_id);

alter policy cliente_consulta_proprios_pedidos on public.pedidos_clientes
    using ((select public.consultar_sessao_ativa()) and ((select auth.uid())=cliente_id
        or (select public.consultar_acesso_administrativo())));
alter policy cliente_consulta_itens_dos_proprios_pedidos on public.itens_pedidos_clientes
    using ((select public.consultar_sessao_ativa()) and exists(select 1 from public.pedidos_clientes p
        where p.id=pedido_id and (p.cliente_id=(select auth.uid()) or (select public.consultar_acesso_administrativo()))));
alter policy cliente_consulta_comprovante_do_pedido on public.comprovantes_pedidos
    using ((select public.consultar_sessao_ativa()) and exists(select 1 from public.pedidos_clientes p
        where p.id=pedido_id and (p.cliente_id=(select auth.uid()) or (select public.consultar_acesso_administrativo()))));

-- As leituras de entrega/avisos já usam a função compatível acima.
create index pedidos_clientes_pendentes_idx on public.pedidos_clientes(cliente_id) where status='aguardando';

create or replace function public.registrar_pedido(
    p_cliente_id uuid, p_solicitacao_id uuid, p_itens jsonb, p_entrega jsonb
) returns table (pedido_id uuid, codigo text)
language plpgsql security definer set search_path = ''
as $funcao$
declare
    v_cliente uuid := auth.uid();
    v_anterior public.pedidos_clientes%rowtype;
    v_produto public.produtos%rowtype;
    v_item jsonb;
    v_itens jsonb := '[]'::jsonb;
    v_requisicao jsonb;
    v_nome text;
    v_telefone text;
    v_foto text;
    v_quantidade integer;
    v_subtotal numeric := 0;
    v_unidades bigint := 0;
    v_grades bigint := 0;
    v_novo_id uuid;
    v_codigo text;
    v_local boolean;
begin
    if v_cliente is null or p_cliente_id is distinct from v_cliente
        or not public.consultar_sessao_ativa() then
        raise exception using errcode='42501', message='A conta mudou ou não está conectada.';
    end if;
    if p_solicitacao_id is null or jsonb_typeof(p_itens) is distinct from 'array'
        or jsonb_typeof(p_entrega) is distinct from 'object' then
        raise exception using errcode='22023', message='Confira os dados do pedido.';
    end if;
    if jsonb_array_length(p_itens) not between 1 and 100 or octet_length(p_itens::text) > 262144
        or octet_length(p_entrega::text) > 16384 then
        raise exception using errcode='22023', message='Confira a composição e o tamanho do pedido.';
    end if;
    if exists(select 1 from jsonb_object_keys(p_entrega) chave
        where chave not in ('cep','cidade','uf','bairro','logradouro','numero','complemento','preferencia_transporte','observacoes'))
        or exists(select 1 from unnest(array['cep','cidade','uf','bairro','logradouro','numero']) chave
            where jsonb_typeof(p_entrega->chave) is distinct from 'string')
        or exists(select 1 from unnest(array['complemento','preferencia_transporte','observacoes']) chave
            where coalesce(jsonb_typeof(p_entrega->chave),'null') not in ('string','null')) then
        raise exception using errcode='22023', message='Confira os campos do endereço de entrega.';
    end if;
    v_requisicao := jsonb_build_object('itens',p_itens,'entrega',p_entrega);
    -- A trava por conta vem antes da referência: duas solicitações diferentes não burlam a quota.
    perform pg_advisory_xact_lock(hashtextextended('pedidos-limite:' || v_cliente::text,0));
    -- A mesma referência continua recuperando um pedido aceito, mesmo após atingir a quota.
    perform pg_advisory_xact_lock(hashtextextended('pedido:' || v_cliente::text || ':' || p_solicitacao_id::text,0));
    select p.* into v_anterior from public.pedidos_clientes p
        where p.cliente_id=v_cliente and p.solicitacao_id=p_solicitacao_id;
    if found then
        if v_anterior.dados_solicitacao is distinct from v_requisicao then
            raise exception using errcode='22023', message='Essa solicitação já registrou outro conteúdo. Confira seu histórico antes de continuar.';
        end if;
        return query select v_anterior.id,v_anterior.codigo;
        return;
    end if;
    -- Só novos pedidos contam. Recusas ocorrem antes do INSERT/nextval e não consomem numeração.
    if (select count(*) from (select 1 from public.pedidos_clientes p
            where p.cliente_id=v_cliente and p.criado_em>clock_timestamp()-interval '10 minutes' limit 5) recentes)>=5
        or (select count(*) from (select 1 from public.pedidos_clientes p
            where p.cliente_id=v_cliente and p.criado_em>clock_timestamp()-interval '24 hours' limit 20) diarios)>=20
        or (select count(*) from (select 1 from public.pedidos_clientes p
            where p.cliente_id=v_cliente and p.status='aguardando' limit 10) pendentes)>=10 then
        raise exception using errcode='PT429',message='Você já enviou vários pedidos. Aguarde um pouco ou fale com a loja. Sua sacola está guardada.';
    end if;
    select f.nome,'+' || u.phone into v_nome,v_telefone
        from auth.users u join public.perfis_clientes f on f.id=u.id
        where u.id=v_cliente and u.phone_confirmed_at is not null;
    if v_nome is null or btrim(v_nome)='' or v_telefone is null then
        raise exception using errcode='22023', message='Complete o nome e confirme o celular da sua conta antes de registrar o pedido.';
    end if;
    for v_item in select valor from jsonb_array_elements(p_itens) valor order by valor->>'produto_id'
    loop
        if jsonb_typeof(v_item) is distinct from 'object' then
            raise exception using errcode='22023', message='Confira os itens do pedido.';
        end if;
        if (select count(*) from jsonb_object_keys(v_item)) <> 6
            or exists(select 1 from jsonb_object_keys(v_item) chave where chave not in
                ('produto_id','quantidade_grades','preco_grade_centavos','tamanhos','tipo_unidade','pecas_por_unidade'))
            or jsonb_typeof(v_item->'produto_id') is distinct from 'string'
            or jsonb_typeof(v_item->'quantidade_grades') is distinct from 'number'
            or (v_item->>'quantidade_grades') !~ '^[1-9][0-9]{0,9}$'
            or (v_item->>'quantidade_grades')::numeric > 2147483647 then
            raise exception using errcode='22023', message='Use quantidades inteiras e os itens previstos no catálogo.';
        end if;
        if exists(select 1 from jsonb_array_elements(v_itens) i where i->>'produto_id'=v_item->>'produto_id') then
            raise exception using errcode='22023', message='O mesmo modelo não pode aparecer duas vezes no pedido.';
        end if;
        v_quantidade := (v_item->>'quantidade_grades')::integer;
        -- Ordem fixa de bloqueio e cópia no mesmo instante; não altera nem reserva estoque.
        select p.* into v_produto from public.produtos p
            where p.id=v_item->>'produto_id' and p.publicado for share;
        if not found or v_quantidade > v_produto.estoque_grades then
            raise exception using errcode='22023', message='Um modelo está indisponível ou a quantidade excede o estoque. Revise a sacola.';
        end if;
        if v_item->'preco_grade_centavos' is distinct from to_jsonb(v_produto.preco_grade_centavos)
            or v_item->'tamanhos' is distinct from to_jsonb(v_produto.tamanhos)
            or v_item->'tipo_unidade' is distinct from to_jsonb(v_produto.tipo_unidade)
            or v_item->'pecas_por_unidade' is distinct from to_jsonb(v_produto.pecas_por_unidade) then
            raise exception using errcode='22023', message='O catálogo mudou. Confira os preços e tamanhos na sacola antes de continuar.';
        end if;
        select f.caminho into v_foto from public.fotos_produtos f where f.produto_id=v_produto.id order by f.ordem limit 1;
        v_subtotal := v_subtotal + v_produto.preco_grade_centavos::numeric * v_quantidade;
        v_unidades := v_unidades + cardinality(v_produto.tamanhos)::bigint * v_quantidade;
        v_grades := v_grades + v_quantidade;
        if v_subtotal > 9007199254740991 then
            raise exception using errcode='22023', message='O valor do pedido ultrapassa o limite de cálculo. Revise a sacola.';
        end if;
        v_itens := v_itens || jsonb_build_array(jsonb_build_object(
            'produto_id',v_produto.id,'nome',v_produto.nome,'tecido',v_produto.tecido,
            'cores',v_produto.cores,'tamanhos',v_produto.tamanhos,'tipo_unidade',v_produto.tipo_unidade,
            'pecas_por_unidade',v_produto.pecas_por_unidade,'premium',v_produto.premium,'cor_unica',v_produto.cor_unica,
            'foto_caminho',v_foto,'preco_grade_centavos',v_produto.preco_grade_centavos,'quantidade_grades',v_quantidade));
    end loop;
    if v_unidades < 10 then
        raise exception using errcode='22023', message='O pedido mínimo é de 10 unidades em grades completas. Cada conjunto conta como uma unidade.';
    end if;
    v_local := lower(btrim(p_entrega->>'cidade'))='caruaru' and p_entrega->>'uf'='PE';
    insert into public.pedidos_clientes as p
        (cliente_id,solicitacao_id,dados_solicitacao,nome_cliente,telefone_cliente,cep,cidade,uf,bairro,logradouro,numero_endereco,
        complemento,preferencia_transporte,observacoes,entrega_tipo,frete_centavos,subtotal_centavos,unidades_total,grades_total)
        values (v_cliente,p_solicitacao_id,v_requisicao,v_nome,v_telefone,btrim(p_entrega->>'cep'),btrim(p_entrega->>'cidade'),
        p_entrega->>'uf',btrim(p_entrega->>'bairro'),btrim(p_entrega->>'logradouro'),btrim(p_entrega->>'numero'),
        nullif(btrim(p_entrega->>'complemento'),''),coalesce(btrim(p_entrega->>'preferencia_transporte'),''),
        coalesce(btrim(p_entrega->>'observacoes'),''),case when v_local then 'local' else 'terceiro' end,
        case when v_local then 0 else null end,v_subtotal::bigint,v_unidades,v_grades)
        returning p.id,p.codigo into v_novo_id,v_codigo;
    insert into public.itens_pedidos_clientes
        (pedido_id,produto_id,nome,tecido,cores,tamanhos,tipo_unidade,pecas_por_unidade,premium,cor_unica,foto_caminho,preco_grade_centavos,quantidade_grades)
        select v_novo_id,i.* from jsonb_to_recordset(v_itens) as i
        (produto_id text,nome text,tecido text,cores text[],tamanhos text[],tipo_unidade text,pecas_por_unidade integer,
            premium boolean,cor_unica boolean,foto_caminho text,preco_grade_centavos bigint,quantidade_grades integer);
    return query select v_novo_id,v_codigo;
end;
$funcao$;

create or replace function public.confirmar_pedido(p_administrador_id uuid,p_pedido_id uuid)
returns table (pedido_id uuid,codigo text,status text,confirmado_em timestamptz)
language plpgsql security definer set search_path = '' as $funcao$
declare
    v_administrador uuid := auth.uid();
    v_pedido public.pedidos_clientes%rowtype;
    v_item public.itens_pedidos_clientes%rowtype;
    v_produto public.produtos%rowtype;
    v_data timestamptz;
begin
    if v_administrador is null or p_administrador_id is distinct from v_administrador
        or not public.consultar_sessao_ativa() then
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
    if v_administrador is null or p_administrador_id is distinct from v_administrador
        or not public.consultar_sessao_ativa() then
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

comment on function public.consultar_sessao_ativa() is
    'Exige sessão existente e não expirada e usuário não excluído/bloqueado; assinatura/exp do JWT são conferidos pela API.';
comment on function public.registrar_pedido(uuid,uuid,jsonb,jsonb) is
    'Sessão ativa; criação atômica validada e idempotente. Até 5 novos/10 minutos, 20/24 horas e 10 aguardando por conta, sob trava por cliente. Sem reserva ou pagamento.';
