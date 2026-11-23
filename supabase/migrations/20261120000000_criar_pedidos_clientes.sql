-- Registro de pedidos e cópias históricas. Não confirma, reserva estoque ou cobra pagamento.
create table public.pedidos_clientes (
    id uuid primary key default gen_random_uuid(),
    numero bigint generated always as identity unique,
    codigo text generated always as ('LK-' || numero::text) stored unique,
    cliente_id uuid not null references auth.users(id),
    solicitacao_id uuid not null,
    dados_solicitacao jsonb not null,
    nome_cliente text not null check (nome_cliente = btrim(nome_cliente) and char_length(nome_cliente) between 1 and 120 and nome_cliente ~ '[^[:space:]]'),
    telefone_cliente text not null check (telefone_cliente ~ '^\+[1-9][0-9]{1,14}$'),
    cep text not null check (cep ~ '^[0-9]{8}$' and char_length(cep) = 8),
    cidade text not null check (cidade = btrim(cidade) and char_length(cidade) between 1 and 100 and cidade ~ '[^[:space:]]'),
    uf text not null check (uf in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
    bairro text not null check (bairro = btrim(bairro) and char_length(bairro) between 1 and 160 and bairro ~ '[^[:space:]]'),
    logradouro text not null check (logradouro = btrim(logradouro) and char_length(logradouro) between 1 and 160 and logradouro ~ '[^[:space:]]'),
    numero_endereco text not null check (numero_endereco = btrim(numero_endereco) and char_length(numero_endereco) between 1 and 20 and numero_endereco ~ '[^[:space:]]'),
    complemento text check (complemento is null or (complemento = btrim(complemento) and char_length(complemento) between 1 and 160 and complemento ~ '[^[:space:]]')),
    preferencia_transporte text not null default '' check (preferencia_transporte = btrim(preferencia_transporte) and char_length(preferencia_transporte) <= 160),
    observacoes text not null default '' check (observacoes = btrim(observacoes) and char_length(observacoes) <= 1000),
    entrega_tipo text not null check (entrega_tipo in ('local','terceiro')),
    frete_centavos bigint,
    subtotal_centavos bigint not null check (subtotal_centavos between 1 and 9007199254740991),
    unidades_total bigint not null check (unidades_total between 10 and 9007199254740991),
    grades_total bigint not null check (grades_total between 1 and 9007199254740991),
    status text not null default 'aguardando' check (status in ('aguardando','confirmado','preparando','enviado','entregue','cancelado')),
    reservado boolean not null default false,
    criado_em timestamptz not null default now(),
    unique (cliente_id, solicitacao_id),
    check ((entrega_tipo = 'local' and frete_centavos is not null and frete_centavos = 0)
        or (entrega_tipo = 'terceiro' and frete_centavos is null))
);
create index pedidos_clientes_historico_idx on public.pedidos_clientes (cliente_id, criado_em desc, id);

create table public.itens_pedidos_clientes (
    pedido_id uuid not null references public.pedidos_clientes(id) on delete cascade,
    -- Sem FK ao catálogo: retirar/excluir um produto não apaga o histórico da compra.
    produto_id text not null check (produto_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(produto_id) <= 100),
    nome text not null check (char_length(nome) between 1 and 120),
    tecido text not null check (char_length(tecido) between 1 and 80),
    cores text[] not null check (privado.lista_catalogo_valida(cores,30,40)),
    tamanhos text[] not null check (privado.lista_catalogo_valida(tamanhos,30,20)),
    tipo_unidade text not null check (tipo_unidade in ('peca','conjunto')),
    pecas_por_unidade integer not null,
    premium boolean not null,
    cor_unica boolean not null,
    foto_caminho text check (foto_caminho is null or (char_length(foto_caminho) <= 240
        and foto_caminho ~ '^[a-z0-9][a-z0-9/._-]+\.(jpg|jpeg|png|webp)$' and foto_caminho not like '%..%'
        and left(foto_caminho,char_length(produto_id)+1) = produto_id || '/')),
    preco_grade_centavos bigint not null check (preco_grade_centavos between 1 and 9007199254740991),
    quantidade_grades integer not null check (quantidade_grades > 0),
    subtotal_centavos bigint generated always as (preco_grade_centavos * quantidade_grades) stored,
    unidades_total bigint generated always as (cardinality(tamanhos)::bigint * quantidade_grades) stored,
    primary key (pedido_id, produto_id),
    check ((tipo_unidade = 'peca' and pecas_por_unidade = 1) or (tipo_unidade = 'conjunto' and pecas_por_unidade >= 2)),
    check (not cor_unica or cardinality(cores) = 1),
    check (subtotal_centavos between 1 and 9007199254740991)
);

comment on table public.pedidos_clientes is
    'Pedidos registrados pela operação validada no banco. A criação aguarda confirmação, sem reserva ou pagamento.';
comment on column public.pedidos_clientes.dados_solicitacao is
    'Corpo recebido, para conferir repetição da mesma solicitação; nunca é fonte de preço, contato ou status.';
comment on table public.itens_pedidos_clientes is
    'Cópia histórica do catálogo na criação. Não consultar dados atuais para completar pedidos anteriores.';

alter table public.pedidos_clientes enable row level security;
alter table public.pedidos_clientes force row level security;
alter table public.itens_pedidos_clientes enable row level security;
alter table public.itens_pedidos_clientes force row level security;
revoke all on public.pedidos_clientes, public.itens_pedidos_clientes from public, anon, authenticated, service_role;
revoke all on sequence public.pedidos_clientes_numero_seq from public, anon, authenticated;
grant select on public.pedidos_clientes, public.itens_pedidos_clientes to authenticated;
grant select, insert, update, delete on public.pedidos_clientes, public.itens_pedidos_clientes to service_role;
grant usage, select on sequence public.pedidos_clientes_numero_seq to service_role;

create policy cliente_consulta_proprios_pedidos on public.pedidos_clientes
    for select to authenticated using ((select auth.uid()) = cliente_id);
create policy cliente_consulta_itens_dos_proprios_pedidos on public.itens_pedidos_clientes
    for select to authenticated using (exists (
        select 1 from public.pedidos_clientes p where p.id = pedido_id and p.cliente_id = (select auth.uid())
    ));

-- A única operação de criação exposta recebe identidade esperada, referência de repetição,
-- intenção de compra e destino. Total, proprietário, contato e status vêm do servidor.
create function public.registrar_pedido(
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
    if v_cliente is null or p_cliente_id is distinct from v_cliente then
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
    -- Serializa só a mesma referência por cliente: retry concorrente não duplica o pedido.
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
revoke all on function public.registrar_pedido(uuid,uuid,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.registrar_pedido(uuid,uuid,jsonb,jsonb) to authenticated;
comment on function public.registrar_pedido(uuid,uuid,jsonb,jsonb) is
    'Criação atômica validada, identidade do Auth, preço do catálogo e repetição por cliente. Sem reserva ou pagamento.';
