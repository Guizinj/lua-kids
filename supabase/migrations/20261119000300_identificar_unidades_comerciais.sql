-- Uma unidade comercial pode ser uma peça avulsa do modelo ou um conjunto completo.
-- Migração aditiva: preserva produtos, preços, estoque, permissões e histórico existentes.
alter table public.produtos
    add column tipo_unidade text not null default 'peca',
    add column pecas_por_unidade integer not null default 1,
    add constraint produtos_composicao_unidade_valida check (
        (tipo_unidade = 'peca' and pecas_por_unidade = 1)
        or (tipo_unidade = 'conjunto' and pecas_por_unidade >= 2)
    );

comment on column public.produtos.tipo_unidade is
    'Peça ou conjunto completo. Cada tamanho representa uma unidade comercial para o pedido mínimo.';
comment on column public.produtos.pecas_por_unidade is
    'Quantidade de roupas físicas na unidade comercial. Não multiplica o mínimo nem o preço da grade.';
comment on column public.produtos.tamanhos is
    'Uma unidade comercial por tamanho, inclusive quando o modelo é um conjunto completo.';
comment on column public.produtos.pecas_por_grade is
    'Nome legado: quantidade de unidades comerciais por grade, gerada a partir dos tamanhos.';
comment on column public.produtos.preco_peca_centavos is
    'Nome legado: preço de uma unidade comercial em centavos. Para conjuntos, inclui todas as peças do conjunto.';
