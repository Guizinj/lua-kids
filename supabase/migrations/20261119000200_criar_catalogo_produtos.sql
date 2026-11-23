-- Estrutura do catálogo. Os produtos reais são cadastrados separadamente;
-- esta migração não copia exemplos nem altera perfis/endereço/Auth.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
grant usage on schema privado to service_role;

-- Regra atual: uma unidade por tamanho, sem tamanhos repetidos ou lista vazia.
-- Função interna usada nas restrições, fora dos schemas expostos pela Data API.
create function privado.lista_catalogo_valida(itens text[], maximo integer, tamanho_maximo integer)
returns boolean language sql immutable strict parallel safe
set search_path = '' as $$
    select coalesce(
        array_ndims(itens) = 1 and array_lower(itens, 1) = 1
        and cardinality(itens) between 1 and maximo
        and not exists (
            select 1 from unnest(itens) as item(valor)
            where valor is null or valor <> btrim(valor)
                or char_length(valor) not between 1 and tamanho_maximo
                or valor !~ '[^[:space:]]'
        )
        and cardinality(itens) = (select count(distinct valor) from unnest(itens) as item(valor)),
        false
    );
$$;
revoke all on function privado.lista_catalogo_valida(text[], integer, integer) from public, anon, authenticated;
grant execute on function privado.lista_catalogo_valida(text[], integer, integer) to service_role;

create table public.produtos (
    id text primary key check (char_length(id) between 1 and 100 and id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    nome text not null check (nome = btrim(nome) and char_length(nome) between 1 and 120 and nome ~ '[^[:space:]]'),
    categoria text not null check (categoria = btrim(categoria) and char_length(categoria) between 1 and 60 and categoria ~ '[^[:space:]]'),
    tecido text not null check (tecido = btrim(tecido) and char_length(tecido) between 1 and 80 and tecido ~ '[^[:space:]]'),
    tema text check (tema is null or (tema = btrim(tema) and char_length(tema) between 1 and 80 and tema ~ '[^[:space:]]')),
    descricao text not null default '' check (descricao = btrim(descricao) and char_length(descricao) <= 2000),
    cores text[] not null check (privado.lista_catalogo_valida(cores, 30, 40)),
    tamanhos text[] not null check (privado.lista_catalogo_valida(tamanhos, 30, 20)),
    preco_peca_centavos integer not null check (preco_peca_centavos > 0),
    pecas_por_grade integer generated always as (cardinality(tamanhos)) stored not null,
    preco_grade_centavos bigint generated always as (preco_peca_centavos::bigint * cardinality(tamanhos)) stored not null,
    estoque_grades integer not null default 0 check (estoque_grades >= 0),
    publicado boolean not null default false,
    criado_em timestamptz not null default now()
);

comment on table public.produtos is
    'Catálogo real; leitura pública somente dos publicados, manutenção inicial pelo operador. Sem pedidos oficiais nesta etapa.';
comment on column public.produtos.tamanhos is
    'Uma unidade por tamanho; a quantidade de peças e o preço da grade são calculados pelo banco.';
comment on column public.produtos.estoque_grades is
    'Disponibilidade informada em grades completas. Reserva transacional de pedidos será uma etapa própria.';

create table public.fotos_produtos (
    produto_id text not null references public.produtos(id) on delete cascade,
    ordem integer not null check (ordem between 0 and 99),
    caminho text not null unique check (
        char_length(caminho) between 1 and 240
        and caminho ~ '^[a-z0-9][a-z0-9/._-]+\.(jpg|jpeg|png|webp)$'
        and caminho not like '%..%'
        and left(caminho, char_length(produto_id) + 1) = produto_id || '/'
    ),
    texto_alternativo text not null check (
        texto_alternativo = btrim(texto_alternativo)
        and char_length(texto_alternativo) between 1 and 240 and texto_alternativo ~ '[^[:space:]]'
    ),
    primary key (produto_id, ordem)
);
comment on table public.fotos_produtos is
    'Fotos de divulgação no bucket fotos-produtos; ordem zero é a capa. Não armazena comprovantes.';

alter table public.produtos enable row level security;
alter table public.produtos force row level security;
alter table public.fotos_produtos enable row level security;
alter table public.fotos_produtos force row level security;
revoke all on table public.produtos, public.fotos_produtos from public, anon, authenticated, service_role;
grant usage on schema public to anon, authenticated;
grant select on table public.produtos, public.fotos_produtos to anon, authenticated;
grant select, insert, update, delete on table public.produtos, public.fotos_produtos to service_role;

create policy publico_consulta_produtos_publicados on public.produtos
    for select to anon, authenticated using (publicado);
create policy publico_consulta_fotos_de_produtos_publicados on public.fotos_produtos
    for select to anon, authenticated using (
        exists (select 1 from public.produtos p where p.id = produto_id and p.publicado)
    );

-- Fotos da vitrine são públicas por URL. Não criar permissão de upload, alteração,
-- exclusão ou listagem para visitantes/clientes. Comprovantes continuarão privados
-- em outro bucket, a ser preparado na etapa própria.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-produtos', 'fotos-produtos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);
