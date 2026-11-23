-- Mesma validação para HTTPS escrito com letras maiúsculas; preserva a migração anterior.
create or replace function privado.link_rastreio_valido(p_link text) returns boolean
language sql immutable parallel safe set search_path='' as $$
    select p_link is not null and (p_link='' or (
        char_length(p_link)<=2048
        and p_link ~* '^https://[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]\\]*)?$'
        and coalesce(substring(lower(p_link) from '^https://[^/?#:]+:([0-9]+)')::integer between 1 and 65535,true)
    ));
$$;
revoke all on function privado.link_rastreio_valido(text) from public,anon,authenticated,service_role;
