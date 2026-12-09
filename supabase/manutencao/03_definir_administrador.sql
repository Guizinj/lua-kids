-- Antes: crie a conta pelo site e copie seu ID usando o arquivo 00.
-- Execute somente no SQL Editor do Supabase; nunca coloque isto no JavaScript.
-- Troque COLE_O_ID_DA_CONTA_AQUI pelo ID completo, mantendo as aspas.
-- true = dar ADM. false = retirar ADM e manter a conta como cliente.
-- Repita para cada pessoa escolhida. As outras contas continuam clientes.

begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $permissao$
declare
    v_usuario_id uuid := 'COLE_O_ID_DA_CONTA_AQUI';
    v_tornar_administrador boolean := true;
begin
    perform 1 from auth.users where id = v_usuario_id for key share;
    if not found then
        raise exception 'Conta nao encontrada. Crie a conta pelo site e copie o ID correto antes de conceder ADM.';
    end if;
    if v_tornar_administrador then
        insert into privado.administradores (usuario_id, ativo)
        values (v_usuario_id, true)
        on conflict (usuario_id) do update set ativo = true;
    else
        update privado.administradores set ativo = false where usuario_id = v_usuario_id;
    end if;
end;
$permissao$;

commit;

select u.id, u.phone as celular, p.nome, coalesce(a.ativo, false) as administrador
from auth.users u
left join public.perfis_clientes p on p.id = u.id
left join privado.administradores a on a.usuario_id = u.id
order by u.created_at, u.id;
