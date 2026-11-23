-- Metadados informados pela loja. Preserva a classificação e as cores dos modelos existentes.
alter table public.produtos
    add column premium boolean not null default false,
    add column cor_unica boolean not null default false,
    add constraint produtos_cor_unica_valida check (not cor_unica or cardinality(cores) = 1);

comment on column public.produtos.premium is
    'Tecido premium informado pela loja; não representa certificação independente.';
comment on column public.produtos.cor_unica is
    'Modelo de cor única, conforme informação da loja. Quando falso, mantém o envio sortido; sem seleção de cores.';
