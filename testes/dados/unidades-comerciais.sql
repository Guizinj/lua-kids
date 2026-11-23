-- Somente Docker/desenvolvimento: fixtures não publicadas, removidas no mesmo bloco atômico.
-- Uma falha interrompe e reverte todo o bloco. Não modifica produtos recebidos.
do $verificacao$
declare
    identificador text := 'teste-unidade-' || replace(gen_random_uuid()::text, '-', '');
    caso jsonb;
    rejeitados integer := 0;
begin
    for caso in select value from jsonb_array_elements('[
        {"tipo_unidade":null,"pecas_por_unidade":2},
        {"tipo_unidade":"combo","pecas_por_unidade":2},
        {"tipo_unidade":"conjunto","pecas_por_unidade":1},
        {"tipo_unidade":"conjunto","pecas_por_unidade":0},
        {"tipo_unidade":"peca","pecas_por_unidade":2},
        {"tipo_unidade":"peca","pecas_por_unidade":-1},
        {"tipo_unidade":"conjunto","pecas_por_unidade":null}
    ]'::jsonb) loop
        begin
            insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,
                preco_peca_centavos,tipo_unidade,pecas_por_unidade)
            values (identificador,'Teste local','Teste','Teste',array['Teste'],array['2'],
                3000,caso->>'tipo_unidade',(caso->>'pecas_por_unidade')::integer);
            raise exception 'Composição inválida foi aceita: %', caso;
        exception when check_violation or not_null_violation then
            rejeitados := rejeitados + 1;
        end;
    end loop;
    if rejeitados <> 7 then raise exception 'Esperadas sete recusas'; end if;

    insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos)
    values (identificador,'Teste local','Teste','Teste',array['Teste'],array['2','4'],3000);
    if not exists (select 1 from public.produtos where id = identificador
        and tipo_unidade = 'peca' and pecas_por_unidade = 1
        and pecas_por_grade = 2 and preco_grade_centavos = 6000 and not publicado)
    then raise exception 'Padrões de compatibilidade divergentes'; end if;
    update public.produtos set tipo_unidade = 'conjunto', pecas_por_unidade = 2 where id = identificador;
    if not exists (select 1 from public.produtos where id = identificador
        and pecas_por_grade = 2 and preco_grade_centavos = 6000)
    then raise exception 'Quantidade física alterou preço ou mínimo'; end if;
    delete from public.produtos where id = identificador;
end $verificacao$;
