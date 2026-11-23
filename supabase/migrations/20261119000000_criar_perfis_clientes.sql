-- Primeira ficha do cliente, vinculada à identidade do Supabase Auth.
-- Não importa os perfis demonstrativos e não cria permissões administrativas.
-- O telefone confirmado continua no Auth; não existe cópia editável nesta ficha.

create table public.perfis_clientes (
    id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    nome text,
    criado_em timestamptz not null default now(),
    constraint perfis_clientes_nome_valido check (
        nome is null or (nome = btrim(nome) and char_length(nome) between 1 and 120)
    )
);

comment on table public.perfis_clientes is
    'Dados do cliente ligados ao Auth. Nome ausente deve ser solicitado no fechamento.';
comment on column public.perfis_clientes.id is
    'Identidade do Auth; não pode ser alterada pelo cliente.';
comment on column public.perfis_clientes.nome is
    'Nome informado pelo cliente, sem conceder qualquer privilégio.';

alter table public.perfis_clientes enable row level security;
alter table public.perfis_clientes force row level security;

-- Concessões mínimas, independentemente das permissões padrão do projeto.
revoke all on table public.perfis_clientes from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select on table public.perfis_clientes to authenticated;
grant insert (id, nome) on table public.perfis_clientes to authenticated;
grant update (nome) on table public.perfis_clientes to authenticated;

create policy cliente_consulta_propria_ficha
    on public.perfis_clientes for select to authenticated
    using ((select auth.uid()) = id);

create policy cliente_cria_propria_ficha
    on public.perfis_clientes for insert to authenticated
    with check ((select auth.uid()) = id);

create policy cliente_atualiza_proprio_nome
    on public.perfis_clientes for update to authenticated
    using ((select auth.uid()) = id)
    with check ((select auth.uid()) = id);

-- Sem DELETE para clientes, sem funções privilegiadas e sem coluna de papel.
-- Operadores do banco e credenciais com bypassrls exigem controle separado.
