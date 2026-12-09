-- APAGA TODAS AS CONTAS DE ACESSO DA LOJA, inclusive os administradores atuais.
-- Preparado porque o usuario confirmou que TODAS as contas atuais sao testes.
-- Execute o arquivo INTEIRO, depois de 01_apagar_pedidos_de_teste.sql.
-- Apaga tambem perfis, enderecos, favoritos, avisos e sessoes dessas contas,
-- pelas FKs ja existentes. Nao altera sua conta do painel Supabase ou da Vercel.
-- Produtos, fotos da vitrine, tabelas e configuracoes do projeto continuam.
-- Nao execute novamente depois de cadastrar as contas novas que pretende manter.

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

lock table auth.users, privado.administradores, public.pedidos_clientes
    in access exclusive mode;

do $conferencia$
begin
    if exists (select 1 from public.pedidos_clientes) then
        raise exception 'Apague primeiro os pedidos de teste usando o arquivo 01. Nenhuma conta foi apagada.';
    end if;
    -- O Storage pode impedir a exclusao de uma conta que ainda possui arquivos.
    -- Consultar metadados e permitido; apagar arquivos por SQL nao e correto.
    if exists (select 1 from storage.objects o
        where coalesce(nullif(to_jsonb(o)->>'owner_id', ''), to_jsonb(o)->>'owner')
            in (select id::text from auth.users)) then
        raise exception 'Uma conta ainda possui arquivos no Storage. Confira o proprietario no painel antes de apagar as contas; nao apague fotos da vitrine para contornar este bloqueio.';
    end if;
end;
$conferencia$;

-- Remover a permissao antes da conta evita referencias administrativas pendentes.
-- O gatilho avisa as contas enquanto elas ainda existem.
delete from privado.administradores;
delete from auth.users;

commit;

select
    (select count(*) from auth.users) as contas_restantes,
    (select count(*) from privado.administradores) as administradores_restantes,
    (select count(*) from public.perfis_clientes) as perfis_restantes,
    (select count(*) from public.enderecos_clientes) as enderecos_restantes,
    (select count(*) from public.favoritos_clientes) as favoritos_restantes,
    (select count(*) from public.atualizacoes_contas) as avisos_restantes;
