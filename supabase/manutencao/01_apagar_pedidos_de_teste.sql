-- APAGA TODOS OS PEDIDOS. Preparado porque o usuario confirmou que TODOS sao testes.
-- Execute o arquivo INTEIRO no SQL Editor do Supabase da Lua Kids.
-- Antes: feche as abas da loja e apague pelo painel Storage somente os arquivos
-- do bucket comprovantes-despacho. Mantenha o bucket e suas configuracoes.
-- Mantem contas, produtos, fotos da vitrine, permissoes e configuracoes de login.
-- Restaura o estoque das reservas de teste e faz o proximo pedido ser LK-1.

begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

lock table public.pedidos_clientes, public.produtos,
    privado.reservas_pedidos, privado.administradores in access exclusive mode;

do $conferencia$
begin
    if exists (select 1 from storage.objects where bucket_id = 'comprovantes-despacho') then
        raise exception 'Primeiro apague as imagens de teste pelo painel Storage, no bucket comprovantes-despacho. Nao apague o bucket nem use DELETE em storage.objects.';
    end if;
    if exists (select 1 from privado.operacoes_comprovantes
        where estado = 'pendente' and expira_em > clock_timestamp()) then
        raise exception 'Ha um envio de comprovante em andamento. Feche as abas da loja, aguarde cinco minutos e confira o Storage novamente antes de repetir.';
    end if;

    -- Uma reserva ativa deve pertencer a um pedido ainda marcado como reservado.
    if exists (select 1 from privado.reservas_pedidos r
        join public.pedidos_clientes p on p.id = r.pedido_id
        where r.devolvido_em is null and not p.reservado) then
        raise exception 'Reserva e pedido divergentes. Confira o estoque antes de apagar; nenhuma alteracao sera confirmada.';
    end if;

    -- Nao inventar quantidades nem devolver duas vezes uma reserva ja cancelada.
    if exists (select 1 from public.pedidos_clientes p
        where p.reservado and not exists (
            select 1 from public.itens_pedidos_clientes i where i.pedido_id = p.id))
        or exists (select 1 from public.itens_pedidos_clientes i
            join public.pedidos_clientes p on p.id = i.pedido_id
            left join privado.reservas_pedidos r
                on r.pedido_id = i.pedido_id and r.produto_id = i.produto_id
            where p.reservado and (r.pedido_id is null or r.devolvido_em is not null
                or r.quantidade_grades <> i.quantidade_grades)) then
        raise exception 'Reserva incompleta ou divergente dos itens. Confira antes de apagar; nenhuma alteracao sera confirmada.';
    end if;

    -- Mudancas de composicao precisam de revisao humana para ajustar o estoque.
    if exists (select 1 from privado.reservas_pedidos r
        join public.itens_pedidos_clientes i
            on i.pedido_id = r.pedido_id and i.produto_id = r.produto_id
        left join public.produtos p on p.id = r.produto_id
        where r.devolvido_em is null and (p.id is null
            or p.tamanhos is distinct from i.tamanhos
            or p.tipo_unidade <> i.tipo_unidade
            or p.pecas_por_unidade <> i.pecas_por_unidade)) then
        raise exception 'Um produto reservado foi excluido ou mudou de composicao. Confira o estoque antes de apagar; nenhuma alteracao sera confirmada.';
    end if;
end;
$conferencia$;

with devolucoes as (
    select produto_id, sum(quantidade_grades)::bigint as quantidade
    from privado.reservas_pedidos
    where devolvido_em is null
    group by produto_id
)
update public.produtos p
set estoque_grades = p.estoque_grades::bigint + d.quantidade
from devolucoes d where p.id = d.produto_id;

-- As FKs do projeto removem tambem itens, reservas, cancelamentos, andamentos,
-- entregas, pagamentos e registros dos comprovantes ligados aos pedidos.
-- O DELETE dispara os avisos normais para as contas. Nao zerar esses avisos.
delete from public.pedidos_clientes;

-- ALTER ... RESTART participa da transacao: se houver erro, tambem e revertido.
alter table public.pedidos_clientes alter column numero restart with 1;

commit;

select
    (select count(*) from public.pedidos_clientes) as pedidos_restantes,
    (select count(*) from public.itens_pedidos_clientes) as itens_restantes,
    (select count(*) from privado.reservas_pedidos) as reservas_restantes,
    'LK-1'::text as proximo_pedido_apos_a_limpeza;
