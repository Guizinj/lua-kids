-- A coleta disputa a mesma linha da conclusão: um envio expirado não pode ser publicado
-- enquanto seu arquivo está sendo removido. Não altera a migração já aplicada.
create or replace function public.limpar_comprovantes(p_ids uuid[] default null) returns table(id uuid,caminho text)
language plpgsql security definer set search_path='' as $funcao$
declare v_operacao privado.operacoes_comprovantes%rowtype;
begin
    if p_ids is not null then
        update privado.operacoes_comprovantes o set limpo_em=clock_timestamp()
            where o.id=any(p_ids) and o.tipo='anexar' and o.limpo_em is null and o.estado<>'pendente'
            and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id);
    end if;
    for v_operacao in select o.* from privado.operacoes_comprovantes o
        where o.tipo='anexar' and o.limpo_em is null and (o.estado<>'pendente' or o.expira_em<=clock_timestamp())
        and not exists(select 1 from public.comprovantes_pedidos c where c.id=o.id)
        order by o.criado_em limit 50 for update of o skip locked
    loop
        if v_operacao.estado='pendente' then
            update privado.operacoes_comprovantes o set estado='falhou',concluido_em=clock_timestamp() where o.id=v_operacao.id;
        end if;
        id:=v_operacao.id;
        caminho:=v_operacao.pedido_id::text||'/'||v_operacao.id::text||'.jpg';
        return next;
    end loop;
end;
$funcao$;
