# Produtos recebidos para o catálogo real

**Online de desenvolvimento em 21/11/2026:** os três cadastros e suas seis fotos também estão no Supabase online, com hashes dos arquivos conferidos. Nenhum registro fictício ou movimento de estoque local foi copiado. Dez grades por modelo são referência de desenvolvimento, a reconfirmar para vendas. A prévia continua usando o Docker. [Conferência no painel e evidências](../supabase/ONLINE-DESENVOLVIMENTO.md#catálogo-aplicado-em-21112026). As notas abaixo registram a preparação local anterior.

`recebidos/` guarda os dados comerciais confirmados e cópias dos originais fornecidos pelo usuário. Não é o catálogo de demonstração e não é lido diretamente pelo frontend. O banco/Storage serão a fonte do catálogo real.

**Galeria atual do vestido:** off original como capa, seguida de vermelho e verde em fotos individuais editadas pela IA integrada, a pedido do usuário. O cenário foi recomposto; originais e colagem permanecem preservados. [Arquivos e instruções finais](recebidos/vestido-3-babados-laco/EDICAO-FOTOS-IA.md), [conferência local](../supabase/evidencias/20261119_vestido_fotos_individuais_ia_local.json). Cadastro e Storage apenas no Docker. A ferramenta de cadastro aceita JPEG/PNG, confere assinatura/tamanho e não sobrescreve arquivos divergentes.

**Ordem das cores ajustada em 19/11/2026, conforme as fotos:** Conjunto básico: Vermelho / Amarelo / Branco; Vestido 3 babados: Off / Vermelho / Verde. Cadastros e banco local atualizados. Cereja mantém “Única”; sua amostra decorativa foi solicitada metade off/metade vermelho cereja e fica configurada em `AMOSTRAS_POR_MODELO`, em `js/componentes/cores.js`. [Conferência](../supabase/evidencias/20261119_ordem_cores_e_cereja_local.json).

Primeiro produto: [Vestido 3 babados + laço](recebidos/vestido-3-babados-laco/produto.json), recebido e confirmado em 19/11/2026. Preço informado por peça; o banco calcula o valor da grade completa. Não presumir preço, composição ou estoque de produtos futuros.

**Capa escolhida pelo usuário em 19/11/2026:** a foto **off** passou para a ordem zero; a foto verde/vermelha fica na ordem um. Cadastro e banco local atualizados, mantendo os originais e os dados comerciais. [Conferência](../supabase/evidencias/20261119_vestido_capa_off_local.json).

Segundo produto: [Conjunto básico](recebidos/conjunto-basico/produto.json), confirmado em 19/11/2026: R$30 por conjunto completo de duas peças, um conjunto de cada tamanho 2/4/6/8/10/12, **R$180 por grade e dez grades**. Cada conjunto conta como **uma unidade no mínimo**, sem multiplicar pelas roupas físicas. Tecido mantido como informado, sem atribuir composição a cada roupa. Fotos vermelha/amarela copiadas sem edição e conferidas por SHA-256 no Storage.

Terceiro produto: [Conjunto cereja](recebidos/conjunto-cereja/produto.json), confirmado em 19/11/2026: **R$56 por conjunto completo**, duas peças, tamanhos **2/4/6/8/10**, **R$280 por grade e dez grades**. Tecido literal **Brim/menegotti**, premium e cor única informados pelo usuário. Uma foto original, sem edição. `cores` registra “Única”; não foram inventados nomes de tonalidades, tema ou composição de fibra.

```powershell
npm.cmd run catalogo:cadastrar-local -- catalogo/recebidos/conjunto-cereja/produto.json
```

`premium` e `cor_unica` são indicadores explícitos, padrão `false` para os cadastros anteriores. Cor única exige exatamente uma referência em `cores`; não é inferida pela quantidade de fotos. Novos pedidos demonstrativos guardam essa informação para preservar o histórico.

```powershell
npm.cmd run catalogo:cadastrar-local -- catalogo/recebidos/conjunto-basico/produto.json
```

`tipo_unidade` e `pecas_por_unidade` distinguem a unidade do modelo de suas roupas físicas. Cadastros anteriores sem esses campos usam peça/1. Campos legados `preco_peca_centavos` e `pecas_por_grade` expressam preço e quantidade de unidades comerciais, inclusive conjuntos. O preço principal permanece por grade completa.

Cadastro inicial somente no Docker: `npm.cmd run catalogo:cadastrar-local -- catalogo/recebidos/vestido-3-babados-laco/produto.json`. A ferramenta não aceita destino online nem sobrescreve registros/fotos divergentes. [Estrutura, permissões, testes e próximos passos](../supabase/CATALOGO.md).
