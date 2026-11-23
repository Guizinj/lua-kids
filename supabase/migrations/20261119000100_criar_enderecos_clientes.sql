-- Um endereço salvo por cliente. Não importa os endereços da demonstração.
-- O destino histórico dos pedidos será tratado separadamente, sem vínculo editável.
create table public.enderecos_clientes (
    cliente_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    cep text not null,
    cidade text not null,
    uf text not null,
    bairro text not null,
    logradouro text not null,
    numero text not null,
    complemento text,
    criado_em timestamptz not null default now(),
    constraint enderecos_clientes_cep_valido check (
        char_length(cep) = 8 and cep ~ '^[0-9]{8}$'
    ),
    constraint enderecos_clientes_cidade_valida check (
        cidade = btrim(cidade) and char_length(cidade) between 1 and 100
        and cidade ~ '[^[:space:]]'
    ),
    constraint enderecos_clientes_uf_valida check (
        uf in ('AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
            'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO')
    ),
    constraint enderecos_clientes_bairro_valido check (
        bairro = btrim(bairro) and char_length(bairro) between 1 and 160
        and bairro ~ '[^[:space:]]'
    ),
    constraint enderecos_clientes_logradouro_valido check (
        logradouro = btrim(logradouro) and char_length(logradouro) between 1 and 160
        and logradouro ~ '[^[:space:]]'
    ),
    constraint enderecos_clientes_numero_valido check (
        numero = btrim(numero) and char_length(numero) between 1 and 20
        and numero ~ '[^[:space:]]'
    ),
    constraint enderecos_clientes_complemento_valido check (
        complemento is null or (
            complemento = btrim(complemento) and char_length(complemento) between 1 and 160
            and complemento ~ '[^[:space:]]'
        )
    )
);

comment on table public.enderecos_clientes is
    'Endereço único salvo pelo cliente. Editá-lo não altera o destino histórico dos pedidos.';
comment on column public.enderecos_clientes.cliente_id is
    'Identidade do Auth; um endereço por conta, sem troca de proprietário pelo cliente.';
comment on column public.enderecos_clientes.cep is
    'CEP normalizado com oito dígitos; a interface pode apresentá-lo com hífen.';
comment on column public.enderecos_clientes.complemento is
    'Opcional; ausência representada por null. Não gravar texto vazio ou somente espaços.';

alter table public.enderecos_clientes enable row level security;
alter table public.enderecos_clientes force row level security;

-- Concessões por coluna evitam troca do proprietário ou da data pelo cliente.
revoke all on table public.enderecos_clientes from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on table public.enderecos_clientes to authenticated;
grant insert (cliente_id, cep, cidade, uf, bairro, logradouro, numero, complemento)
    on table public.enderecos_clientes to authenticated;
grant update (cep, cidade, uf, bairro, logradouro, numero, complemento)
    on table public.enderecos_clientes to authenticated;

create policy cliente_consulta_proprio_endereco
    on public.enderecos_clientes for select to authenticated
    using ((select auth.uid()) = cliente_id);

create policy cliente_cria_proprio_endereco
    on public.enderecos_clientes for insert to authenticated
    with check ((select auth.uid()) = cliente_id);

create policy cliente_atualiza_proprio_endereco
    on public.enderecos_clientes for update to authenticated
    using ((select auth.uid()) = cliente_id)
    with check ((select auth.uid()) = cliente_id);

-- Sem DELETE, campos administrativos, funções privilegiadas ou importação de dados.
