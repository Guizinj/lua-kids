-- SOMENTE CONSULTA. Execute no SQL Editor do projeto Supabase da Lua Kids.
-- Nao consulta senhas nem tokens e nao altera nenhum dado.

select
    (select count(*) from auth.users) as contas,
    (select count(*) from privado.administradores where ativo) as administradores,
    (select count(*) from public.pedidos_clientes) as pedidos,
    (select count(*) from public.comprovantes_pedidos) as comprovantes_cadastrados,
    (select count(*) from storage.objects where bucket_id = 'comprovantes-despacho') as imagens_de_comprovantes,
    (select count(*) from public.produtos) as produtos_que_serao_mantidos;

-- Cada linha identifica uma conta. Guarde o ID da conta para conceder/remover ADM.
select u.id, u.phone as celular, p.nome,
    coalesce(a.ativo, false) as administrador,
    u.created_at as criado_em
from auth.users u
left join public.perfis_clientes p on p.id = u.id
left join privado.administradores a on a.usuario_id = u.id
order by u.created_at, u.id;

select status, count(*) as quantidade
from public.pedidos_clientes
group by status order by status;

-- Estoque que foi descontado por pedidos e ainda nao foi devolvido.
-- Como TODOS os pedidos sao de teste, a limpeza devolve essas grades.
select r.produto_id, p.estoque_grades as estoque_atual,
    sum(r.quantidade_grades) as grades_a_devolver
from privado.reservas_pedidos r
left join public.produtos p on p.id = r.produto_id
where r.devolvido_em is null
group by r.produto_id, p.estoque_grades
order by r.produto_id;
