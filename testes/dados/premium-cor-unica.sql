-- Somente desenvolvimento local. Dados não publicados, removidos no mesmo bloco atômico.
do $verificacao$
declare
    identificador text := 'teste-cor-unica-' || replace(gen_random_uuid()::text, '-', '');
    caso jsonb;
    rejeitados integer := 0;
begin
    for caso in select value from jsonb_array_elements('[
        {"premium":null,"cor_unica":false,"cores":["Única"]},
        {"premium":false,"cor_unica":null,"cores":["Única"]},
        {"premium":true,"cor_unica":true,"cores":["Vermelho","Verde"]}
    ]'::jsonb) loop
        begin
            insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,
                preco_peca_centavos,premium,cor_unica)
            values (identificador,'Teste local','Teste','Teste',
                array(select jsonb_array_elements_text(caso->'cores')),array['2','4'],
                5600,(caso->>'premium')::boolean,(caso->>'cor_unica')::boolean);
            raise exception 'Configuração inválida foi aceita: %', caso;
        exception when check_violation or not_null_violation then
            rejeitados := rejeitados + 1;
        end;
    end loop;
    insert into public.produtos(id,nome,categoria,tecido,cores,tamanhos,preco_peca_centavos)
    values (identificador,'Teste local','Teste','Teste',array['Vermelho','Verde'],array['2','4'],5600);
    if not exists(select 1 from public.produtos where id = identificador and not premium and not cor_unica)
    then raise exception 'Padrões antigos não preservados'; end if;
    update public.produtos set premium = true, cor_unica = true, cores = array['Única'] where id = identificador;
    begin
        update public.produtos set cores = array['Vermelho','Verde'] where id = identificador;
        raise exception 'Cor única aceitou múltiplas referências';
    exception when check_violation then
        rejeitados := rejeitados + 1;
    end;
    if rejeitados <> 4 then raise exception 'Esperadas quatro recusas'; end if;
    if not exists(select 1 from public.produtos where id = identificador and premium and cor_unica
        and cardinality(cores) = 1 and preco_grade_centavos = 11200 and pecas_por_grade = 2)
    then raise exception 'Metadados alteraram preço ou composição'; end if;
    delete from public.produtos where id = identificador;
end $verificacao$;
