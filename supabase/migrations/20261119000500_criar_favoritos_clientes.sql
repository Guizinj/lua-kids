-- Favoritos reais por conta. Sem importar listas demonstrativas do navegador.
create table public.favoritos_clientes (
    cliente_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    produto_id text not null references public.produtos(id) on delete cascade,
    criado_em timestamptz not null default now(),
    primary key (cliente_id, produto_id)
);

create index favoritos_clientes_produto_idx on public.favoritos_clientes (produto_id);

comment on table public.favoritos_clientes is
    'Modelos guardados pela própria conta. Não reserva estoque nem representa compra.';
comment on column public.favoritos_clientes.cliente_id is
    'Identidade do Auth. O cliente não pode inserir favoritos de outra conta.';
comment on column public.favoritos_clientes.criado_em is
    'Data gerada pelo banco; não pode ser fornecida ou alterada pelo cliente.';

alter table public.favoritos_clientes enable row level security;
alter table public.favoritos_clientes force row level security;

revoke all on table public.favoritos_clientes from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, delete on table public.favoritos_clientes to authenticated;
grant insert (cliente_id, produto_id) on table public.favoritos_clientes to authenticated;
grant select, insert, update, delete on table public.favoritos_clientes to service_role;

create policy cliente_consulta_proprios_favoritos
    on public.favoritos_clientes for select to authenticated
    using ((select auth.uid()) = cliente_id);

create policy cliente_guarda_proprio_favorito_publicado
    on public.favoritos_clientes for insert to authenticated
    with check (
        (select auth.uid()) = cliente_id
        and exists (
            select 1 from public.produtos p
            where p.id = produto_id and p.publicado
        )
    );

-- O cliente pode remover um favorito próprio mesmo se o modelo sair da vitrine.
create policy cliente_remove_proprio_favorito
    on public.favoritos_clientes for delete to authenticated
    using ((select auth.uid()) = cliente_id);

-- Não concede UPDATE: trocar produto/proprietário exige remover e criar sob RLS.
