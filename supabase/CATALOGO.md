# Catálogo real · banco e vitrine locais

**Catálogo online de desenvolvimento em 21/11/2026:** após autorização explícita, as três migrações do catálogo foram aplicadas no projeto `emzmtlpibcripzhzgrgx`, com os mesmos hashes testados no Docker. Três modelos reais e seis fotos cadastrados separadamente, sem importar clientes, pedidos ou movimentações locais. Dez grades por modelo são o estoque informado para desenvolvimento; reconfirmar antes de vender. API de visitante verificou rascunhos ocultos antes da publicação, leitura pública depois e recusa de escrita nas tabelas/Storage. Auditorias 14/13/13/3 aprovadas, 30 chamadas diretas registradas e SHA-256 das seis fotos conferidos. [Procedimento e participação do usuário](ONLINE-DESENVOLVIMENTO.md#catálogo-aplicado-em-21112026), [evidência](evidencias/20261121_catalogo_online.json). A loja/visual/sacola continuam com a configuração anterior; `loja:local` usa o Docker. Auth online desativado, A/B online e produção pendentes. As notas abaixo descrevem as etapas locais anteriores.

**Galeria atual do Vestido 3 babados, em 19/11/2026:** off original como capa, vermelho e verde em duas fotos individuais editadas pela IA integrada, com recomposição do cenário a pedido do usuário. As três aparecem no card e no detalhe. Colagem e capa originais preservadas em disco/Storage; atualização atômica somente dos metadados das fotos no Docker, sem alterar produtos, permissões ou migrações. Downloads/ordem conferidos pela API de visitante, repetição do cadastro e módulos aprovados. Setas/ciclo e miniaturas conferidos em navegador isolado, 390/1440px, sem transbordamento, exceções JS, OTP ou chamadas online. Capturas revisadas; emulação não substitui aparelho físico. [Arquivos e instruções da edição](../catalogo/recebidos/vestido-3-babados-laco/EDICAO-FOTOS-IA.md), [evidência e recuperação](evidencias/20261119_vestido_fotos_individuais_ia_local.json). Registros anteriores abaixo documentam as etapas anteriores.

**Cores ajustadas em 19/11/2026:** listas no Docker e cadastros recebidos agora seguem as fotos: Conjunto básico = Vermelho / Amarelo / Branco; Vestido 3 babados = Off / Vermelho / Verde. Apenas a ordem foi alterada, com demais dados conferidos antes/depois pela API pública. Cereja mantém uma única referência “Única”; a pedido do usuário, o componente pinta uma amostra metade off/metade vermelho cereja. A combinação é específica ao modelo em `AMOSTRAS_POR_MODELO`, sem criar duas opções de compra. Cards, detalhe, favoritos, sacola e resumo usam a mesma amostra; componentes históricos usam o ID do próprio item, sem consultar dados atuais do catálogo. Módulos e conferência visual local passaram, incluindo 390/1440px. [Evidência](evidencias/20261119_ordem_cores_e_cereja_local.json). Nenhuma migração, alteração de fotos/preços/estoques ou escrita online.

**Enquadramento atualizado em 19/11/2026:** após esclarecimento do usuário, os cards preenchem toda a área da foto, sem faixas vazias laterais (`object-fit: cover`, centralizado pelo topo para preservar os rostos e sem zoom no hover). A galeria do detalhe mantém a foto inteira com `contain`. Fotos originais e banco preservados; somente apresentação dos cards alterada. Capturas em 390/1440px revisadas, inclusive foto amarela do Conjunto básico e capa off do vestido. [Evidência](evidencias/20261119_fotos_cards_local.json).

## Fotos diretamente nos cards · 19/11/2026

Vitrine inicial, catálogo, relacionados e favoritos reutilizam os cards com galeria. Modelos com mais de uma foto têm setas anterior/próxima e contador; o ciclo retorna à primeira imagem. Modelos de uma foto não mostram controles. A seleção fica em memória por modelo e sobrevive à remontagem por favorito/filtro; cards duplicados do mesmo modelo são atualizados juntos. A foto escolhida no card não seleciona uma cor nem altera dados da compra. Clique na imagem continua abrindo o produto.

A pedido do usuário, aparência reduzida para chevrons de 13px sobre círculos discretos de 22px, sem sombra/borda; área de toque preservada. Conferidos toque/mouse, Enter e foco, favoritos, sacola, início/carrossel e ausência de transbordamento em 390/1440px. Capturas finais com fotos carregadas; módulos aprovados. [Evidência](evidencias/20261119_fotos_cards_local.json). Apenas interface; nenhuma migração, escrita de catálogo ou nova verificação de permissões nesta etapa.

## Capa off e amostras de cores · 19/11/2026

Usuário escolheu a foto off como capa do Vestido 3 babados. Ordem trocada em transação local e no cadastro recebido: off = 0; verde/vermelho = 1. API pública e navegador confirmaram a imagem principal no cartão e detalhe. Sem alteração dos arquivos, dados comerciais, demais produtos ou histórico de pedidos; nenhuma migração nova ou escrita online.

Também solicitou as amostras coloridas ao lado dos nomes, como na demonstração. O componente de cores usa uma paleta de referências visuais por nome quando o item não traz `hex`; códigos explícitos válidos continuam prevalecendo. Estilo circular/borda existentes preservados, com rótulos legíveis e sem botões de escolha. Não são novos atributos comerciais nem tons medidos do tecido; “Única” não identifica uma tonalidade e mantém a referência da foto. Navegador isolado conferiu amostras no vestido, Conjunto básico e sacola; capturas em 390/1440px revisadas, sem transbordamento. Módulos passaram. [Evidência](evidencias/20261119_vestido_capa_off_local.json).

## Terceiro modelo: Cereja, premium e cor única · 19/11/2026

**Conjunto cereja** confirmado pelo usuário: duas peças, tecido **Brim/menegotti**, premium, cor única. **R$56 por conjunto completo**, uma unidade de cada tamanho **2/4/6/8/10**, total de **cinco conjuntos/R$280 por grade**, **dez grades**. Um conjunto conta como uma unidade para o mínimo. Duas grades somam dez unidades/R$560; uma do Cereja e uma do vestido, dez unidades/R$405. Uma foto original em `catalogo/recebidos/conjunto-cereja/` e Storage local, sem edição e conferida por SHA-256. Cor registrada como “Única”, conforme informação recebida, sem inventar tonalidade, tema ou composição de fibras.

Migração aditiva `20261119000400_identificar_premium_e_cor_unica.sql`: indicadores booleanos `premium` e `cor_unica`, obrigatórios e padrão `false`; cor única exige uma referência na lista de cores. Preserva produtos, preços, estoques e permissões anteriores. Tecido premium é classificação informada pela loja. Foto única não implica cor única. Vitrine, filtro premium, favoritos, produto, sacola, resumos e mensagem manual usam os metadados; avisos genéricos passaram a orientar a consulta das cores de cada modelo. Novos pedidos demonstrativos copiam esses indicadores; históricos antigos não recebem classificação do catálogo atual. Alteração desses dados no fechamento exige revisão.

```powershell
npm.cmd run banco:migrar
npm.cmd run catalogo:cadastrar-local -- catalogo/recebidos/conjunto-cereja/produto.json
npm.cmd run testar:cereja-local
```

Teste aprovado, saída 0: leitura da API/foto, dois PATCH anônimos de premium/cor única recusados com HTTP 401/`42501`, quatro configurações inválidas recusadas no banco, auditoria com 14 `true`, migração única e fixtures removidas. SQL de teste em `testes/dados/premium-cor-unica.sql` cria dados não publicados e os remove no mesmo bloco atômico. Interface: filtro premium/combinações, favorito, cor única sem aviso de sortimento, uma grade 5/R$280, duas 10/R$560, seleção com vestido 10/R$405, recarga e estoque. Resumo/mensagem conferidos com fixture demonstrativa só no navegador isolado; nenhum pedido oficial criado. Módulos verificaram cópia histórica de premium/cor única e preservação dos pedidos anteriores. Capturas 390/1440px revisadas. Preços/estoques mantidos antes/depois, sem exceções JS ou recursos ausentes. [Evidência](evidencias/20261119_conjunto_cereja_local.json).

Somente Docker; nenhum OTP, SMS ou acesso online. A/B não repetidos nesta etapa: auditoria de concessões e recusa anônima conferidas. Validações de pedidos/mínimo/reserva no servidor e produção continuam pendentes. [Conferir o Cereja](http://127.0.0.1:5173/#/produto/conjunto-cereja). Referências consultadas: [restrições PostgreSQL 17](https://www.postgresql.org/docs/17/ddl-constraints.html) e [RLS Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Segundo modelo e contagem de conjuntos · 19/11/2026

**Conjunto básico**: alfaiataria + poá/100% algodão, cores amarelo/branco/vermelho, tema laço/verão. Preço confirmado **R$30 por conjunto completo**, com duas peças de roupa. Grade com um conjunto de cada tamanho **2/4/6/8/10/12**: **seis conjuntos, R$180**, estoque informado de **dez grades**. Cada conjunto conta como **uma unidade no mínimo de dez**. Não se multiplicam preço ou mínimo pelas duas roupas físicas; o estoque informado equivale a 60 conjuntos completos.

Migração nova `20261119000300_identificar_unidades_comerciais.sql` acrescenta `tipo_unidade` (`peca`/`conjunto`) e `pecas_por_unidade`, com padrões peça/1 e restrição de consistência. Preserva o vestido e as permissões existentes, sem editar a migração anterior. Nomes legados `preco_peca_centavos` e `pecas_por_grade` representam preço/quantidade de **unidades do modelo**, como explicam os comentários no banco; as colunas geradas e a aritmética do mínimo permanecem iguais. Venda apenas em grades completas.

Fotos originais vermelha/amarela em `catalogo/recebidos/conjunto-basico/` e Storage público local, conferidas por SHA-256. Sem edição ou criação de cor ausente. Tecido mantido como fornecido, sem presumir qual roupa tem qual composição. Tipo/composição vêm da API e aparecem no produto, sacola, resumos e mensagem manual. Novos pedidos demonstrativos guardam esses metadados; históricos antigos não recebem dados atuais do catálogo. Fechamento também exige revisão se mudar essa composição.

```powershell
npm.cmd run banco:migrar
npm.cmd run catalogo:cadastrar-local -- catalogo/recebidos/conjunto-basico/produto.json
npm.cmd run testar:conjunto-local
```

Teste aprovado, saída 0: leitura da API, duas fotos, quatro PATCH anônimos recusados com HTTP 401/`42501`, sete composições inválidas recusadas no banco e auditoria de 14 indicadores `true`. Fixtures SQL exclusivas ficam não publicadas e são removidas no mesmo bloco atômico, em `testes/dados/unidades-comerciais.sql`. A interface conferiu uma grade (6/R$180, mínimo não atingido), duas (12/R$360) e uma com o vestido (11/R$305), recarga, estoque, filtros, galeria e ausência de transbordamento em 390/1440px; capturas revisadas. Preços/estoques do banco preservados. Módulos verificaram snapshots/composição histórica; navegação demonstrativa também passou. [Evidência desta etapa](evidencias/20261119_conjunto_basico_local.json).

Nenhuma nova sessão A/B, OTP, SMS ou chamada online neste teste; auditoria de concessões conferida, resultados autenticados anteriores permanecem separados. Esta etapa não verifica regras de pedidos oficiais no servidor, concorrência ou produção. [Conferir o conjunto](http://127.0.0.1:5173/#/produto/conjunto-basico). O cadastro online permanece pendente.

Referências consultadas nesta etapa: [migrações Supabase](https://supabase.com/docs/guides/deployment/database-migrations) e [restrições PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html).

## Escopo em 19/11/2026

O usuário pediu fotos e informações reais e confirmou que o catálogo deve vir do Supabase. Primeiro produto recebido: **Vestido 3 babados + laço**, tecido alfaiataria, cores verde/vermelho/off, tema Natal. Confirmou **R$25 por vestido**, **uma unidade de cada tamanho 2/4/6/8/10** e **10 grades disponíveis**. Portanto, **5 vestidos por grade, R$125 por grade e 50 vestidos no estoque informado**. A venda continua exclusivamente em grades completas.

As duas fotos foram copiadas sem edição dos arquivos fornecidos, com SHA-256 das cópias igual aos originais. Dados confirmados e originais ficam em `catalogo/recebidos/vestido-3-babados-laco/`. A descrição usa somente características informadas; não foram acrescentadas vendas anteriores, classificação premium ou garantias de composição do tecido.

O banco/Storage foram preparados primeiro; após o usuário autorizar a próxima etapa, **a vitrine foi integrada ao catálogo local**. `npm.cmd run loja:local` passa a exibir os produtos publicados no Docker. A distribuição estática/servidor padrão conserva a demonstração. Nenhuma escrita, migração ou envio de foto ao projeto online nesta entrega. Pedidos, painel e anexos continuam demonstrativos; o produto recebido não foi inserido nos exemplos de clientes/pedidos.

## Interface integrada em 19/11/2026

- `js/servicos/catalogo-dados.js` lê a Data API local com chave publicável, sem sessão privilegiada. Adapta nomes do banco para o contrato existente, pagina a leitura e valida origem/caminho das fotos. A ativação exige configuração explícita local; não consulta o projeto hospedado. Falha/tempo limite mostram nova tentativa; catálogo vazio não recebe exemplos como alternativa.
- Início, carrossel, catálogo, filtros, menu, favoritos e detalhe usam a mesma lista consultada. Busca inclui tema. Fotos vêm do Storage; miniaturas trocam a imagem com estado acessível. `object-fit: contain` mostra os originais completos, inclusive a colagem verde/vermelho. Não houve edição das fotografias.
- O carrossel mantém sua apresentação, com título **Conheça os modelos** no catálogo real. Não há ranking ou quantidade vendida inventada. Cores têm os nomes fornecidos; as amostras visuais por nome foram restauradas a pedido do usuário, conforme ajuste acima. Nenhum código de cor foi adicionado como informação comercial no banco. A opção de cor individual continua ausente.
- Estado da avaliação real usa `lua-kids:prototype:v1:catalogo-local`. A antiga chave `lua-kids:prototype:v1` fica preservada, com sacola e pedidos de exemplo separados. A sessão continua na chave própria do Auth. O novo estado começa sem clientes/pedidos fictícios; nome/endereço vêm da conta autenticada. Sacola/favoritos/pedidos de teste ainda são locais, não sincronizados pelo banco.
- Preços e composição da sacola usam os dados lidos. Estoque é relido e desconta apenas as reservas **simuladas** dos pedidos deste navegador para permitir avaliar o painel; isso não escreve no estoque oficial. Um produto retirado permanece na sacola como indisponível, com ação de remover e bloqueio do fechamento. Falha de leitura não apaga seus identificadores.
- O fechamento relê o catálogo antes de criar pedido demonstrativo. Mudança de preço/tamanhos exige revisão; falha preserva dados/sacola. O mínimo continua dez peças em grades completas: duas grades deste vestido são dez peças e R$250. Esse controle de interface não substitui validação/transação no servidor quando pedidos oficiais forem implementados.

`npm.cmd run testar:catalogo-interface` passou, saída 0: API/fotos reais, busca/filtros, galeria, favorito, mínimo/totais/limite, recarga, separação dos exemplos, falha e recuperação, catálogo vazio, item retirado, login/saída com sacola, fechamento com contato da conta e snapshot correto, revisão de preço, HTML tratado como texto e URL externa recusada. Preço/estoque oficiais antes/depois permaneceram R$125 e dez grades. Falhas, vazio e alterações de resposta foram simulados para conferir a interface; não ampliam a evidência de RLS. Sem exceções JS, recursos ausentes ou chamadas ao Supabase online. Capturas em 390/1440px revisadas, sem transbordamento. Regressões de módulos e navegação demonstrativa também passaram. [Evidência da interface](evidencias/20261119_catalogo_interface_local.json).

Os testes anteriores de login/endereço usam `--catalogo-demo` para manter suas fixtures originais; isso não é o padrão de avaliação do catálogo real. O teste de condições usa o produto correspondente ao modo ativo. Não aumentar limites de OTP para executar testes repetidos.

## Migração `20261119000200_criar_catalogo_produtos.sql`

- `public.produtos`: identificador estável, nome, categoria, tecido, tema, descrição, cores, tamanhos, preço por peça em centavos, estoque em grades e publicação. Uma unidade por tamanho, conforme regra confirmada. Tamanhos/cores obrigatórios e sem repetição; preço positivo e estoque inteiro não negativo.
- `pecas_por_grade` e `preco_grade_centavos`: colunas geradas pelo banco; não aceitam valores fornecidos pelo cliente/operador. O cálculo muda junto com a composição/preço por peça. Estoque continua em grades.
- `public.fotos_produtos`: produto, ordem, caminho e texto alternativo. Caminho relativo restrito à pasta do produto e a JPG/PNG/WebP; vínculo por chave estrangeira. Ordem zero é a capa.
- `privado.lista_catalogo_valida`: função interna das restrições, sem acesso de visitantes/clientes e fora do schema exposto pela Data API. Sem função privilegiada exposta para cadastrar produtos.
- RLS habilitado/forçado nas duas tabelas. Visitantes/clientes têm apenas leitura de produtos publicados e seus metadados de fotos. Não podem editar preço, estoque, publicação ou fotos. Manutenção inicial pelo operador; administração do site permanece em etapa separada.
- Bucket `fotos-produtos` público, até 5 MiB e MIME JPEG/PNG/WebP. **Só fotos de divulgação**, que podem ser acessadas por URL. Não criar políticas para upload, alteração, exclusão ou listagem por visitantes/clientes. Fotos de produtos ocultos não devem ser tratadas como arquivos privados: a URL pública continua pública. Comprovantes de pedidos exigirão outro bucket privado e suas próprias permissões.

O Storage foi habilitado somente em `supabase/config.toml` local; a pilha deste projeto foi parada e retomada com dados preservados e conferência do Firewall. O serviço usa a API existente; não adicionamos porta pública. Não executar `config push` nem copiar a configuração de Auth com códigos fixos para o online.

## Cadastro explícito do produto

```powershell
npm.cmd run banco:migrar
npm.cmd run catalogo:cadastrar-local -- catalogo/recebidos/vestido-3-babados-laco/produto.json
```

A ferramenta aceita apenas arquivos em `catalogo/recebidos` e valida o destino API/DB em loopback. A credencial privilegiada **local** é lida da CLI somente em memória pelo processo Node, sem impressão, gravação ou envio ao frontend. O código de autenticação do cliente não recebe essa credencial.

O cadastro aceita JPEG/PNG com assinatura e tamanho conferidos, incluindo as edições PNG do vestido. Os arquivos são enviados ao Storage e conferidos por hash; não se sobrescreve foto divergente. Metadados são cadastrados em um bloco SQL atômico após os uploads. A CLI 3.2.0 recusa múltiplos comandos preparados; usamos um único bloco `DO`, sem editar o histórico das migrações. Repetição aceita o mesmo cadastro e não redefine estoque/dados divergentes. Se o cadastro falhar depois de um upload, fotos podem permanecer no Storage sem metadados; conferir antes de repetir ou remover pelo operador. Não há upload feito por cliente.

## Testes e limites

```powershell
npm.cmd run testar:catalogo-local
npm.cmd run supabase -- db query --read-only --file supabase/verificacoes/catalogo.sql
```

O teste abre sessões reais dos dois números fictícios locais. Confere diretamente pela API visitante/A/B: leitura publicada, rascunhos ocultos, ausência de escrita nas duas tabelas e bloqueio de alteração/exclusão/listagem/movimentação de fotos. Metadado administrativo forjado em JWT renovado não dá privilégios. Conferidos 29 valores inválidos no banco, colunas geradas, dados do produto e bytes dos dois originais públicos. Fixtures exclusivas são removidas; metadados dos usuários restaurados e somente sessões do teste encerradas. Respeitar intervalo de OTP; nenhuma configuração de limites é elevada pelo teste.

Resultados da etapa do banco: teste da API aprovado, saída 0; auditoria de catálogo com 14 indicadores `true`, perfis e endereços preservados com 13 `true` cada. Repetição do cadastro do mesmo produto passou sem duplicação/substituição de fotos ou redefinição de dados divergentes. `node testes/verificar-modulos.cjs` também passou, preservando os fluxos demonstrativos existentes. Migrações anteriores não foram editadas. A integração visual posterior está descrita acima e não exigiu nova migração.

[Evidência local](evidencias/20261119_catalogo_local.json). Os testes não verificam pedidos oficiais, reserva transacional/concorrência, segurança administrativa, anexos privados ou produção. Publicação e testes online serão próprios; resultados locais não os substituem. Não cadastrar os seis produtos fictícios como produtos reais.

## Conferência pelo usuário e próxima etapa

Abrir a [vitrine local](http://127.0.0.1:5173/#/produto/vestido-3-babados-laco), conferir as três fotos individuais (off/vermelho/verde), dados e sacola. O Studio local em <http://127.0.0.1:54323> permite consultar `produtos` e o bucket `fotos-produtos`. Próxima etapa após a avaliação: preparar a aplicação online da mesma estrutura/cadastro, com auditorias próprias e sem copiar Auth/códigos locais. O painel não ganhou tela de cadastro/edição manual de estoque.

Documentação consultada em 19/11/2026: [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [buckets públicos e privados](https://supabase.com/docs/guides/storage/buckets/fundamentals), [upload pelo SDK](https://supabase.com/docs/reference/javascript/storage-from-upload). Regras de verificação: [SEGURANCA.md](../SEGURANCA.md).
