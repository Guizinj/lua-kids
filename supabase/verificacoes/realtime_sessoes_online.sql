-- Testa RLS sob o papel authenticated e claims simuladas no SQL, sem ler JWTs/senhas.
-- Exige um pedido e um administrador distintos com sessões existentes. Não equivale
-- a um login ou assinatura WebSocket real. Todos os sinais de teste são revertidos.
begin;
do $teste$
declare
    v_cliente uuid;
    v_administrador uuid;
    v_usuario uuid;
    v_sessao uuid;
    v_total integer;
begin
    select cliente_id into strict v_cliente from public.pedidos_clientes order by criado_em limit 1;
    select usuario_id into strict v_administrador from privado.administradores
        where ativo and usuario_id <> v_cliente order by usuario_id limit 1;
    perform privado.sinalizar_contas_pedido(v_cliente);
    foreach v_usuario in array array[v_cliente,v_administrador] loop
        select id into strict v_sessao from auth.sessions where user_id=v_usuario
            and (not_after is null or not_after>now()) order by created_at desc limit 1;
        perform set_config('request.jwt.claims',jsonb_build_object(
            'sub',v_usuario,'role','authenticated','session_id',v_sessao)::text,true);
        execute 'set local role authenticated';
        select count(*) into v_total from public.atualizacoes_contas;
        if v_total <> 1 then raise exception 'A conta deve ler somente seu sinal.'; end if;
        select count(*) into v_total from public.atualizacoes_contas where usuario_id<>v_usuario;
        if v_total <> 0 then raise exception 'Sinal alheio não pode ser lido.'; end if;
        begin
            update public.atualizacoes_contas set sequencia=sequencia+1;
            raise exception 'Escrita direta deveria ter sido recusada.';
        exception when insufficient_privilege then null;
        end;
        execute 'reset role';
        perform set_config('request.jwt.claims',jsonb_build_object(
            'sub',v_usuario,'role','authenticated','session_id',gen_random_uuid())::text,true);
        execute 'set local role authenticated';
        select count(*) into v_total from public.atualizacoes_contas;
        if v_total <> 0 then raise exception 'Sessão inexistente não pode ler sinais.'; end if;
        execute 'reset role';
    end loop;
end;
$teste$;
rollback;
select true as leitura_propria, true as leitura_alheia_recusada,
    true as escrita_recusada, true as sessao_inexistente_recusada, true as sinais_revertidos;
