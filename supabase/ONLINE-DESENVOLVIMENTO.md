# Preparação do banco online de desenvolvimento

## Pagamento e motivos — promoção concluída em 05/12/2026

Antes da promoção: 16 versões online, duas contas, um administrador, zero pedidos e dez grades por modelo. Aplicadas somente `20261205000000_registrar_pagamento_pedidos.sql` e `20261205000100_motivos_visiveis_pedidos.sql`, com os mesmos hashes aprovados no Docker: **18 versões online**. Sem seed, roles ou configuração de Auth. As quatro versões de coleta/extensões continuam adiadas.

A revisão automática impediu a primeira tentativa porque a mudança de assinatura do cancelamento exigia atualizar a interface. Resolvido com interface compatível com os dois contratos, publicada pelo próprio usuário e conferida por comparação de 61 arquivos. Depois da confirmação do usuário, o plano isolado foi aplicado. `pagamentos:online -- conferir-publicacao` verifica index/JS/CSS; `-- aplicar` exige essa etapa antes da simulação/aplicação. Não contornar essa ordem nem liberar cancelamento sem motivo no banco novo.

Nove auditorias/132 indicadores, recusas anônimas e CAPTCHA ausente/inválido aprovados. Teste SQL com claims simuladas e fixtures integralmente revertidas passou; funções coincidem com o Docker. Contas, permissões, catálogo/estoque, dados anteriores e sequência em 1/is_called=false preservados. Nenhum SMS/WhatsApp enviado. Navegador visitante publicado abriu catálogo real/tela de senha sem exceções. Falta conferir o percurso autenticado nas contas de teste do usuário. [Resultado e limites](PAGAMENTOS.md), [evidência operacional](evidencias/20261205_pagamentos_online.json), [navegador](evidencias/20261205_interface_publicada.json). Registros seguintes são históricos.

## Reinício dos pedidos de teste em 04/12/2026

Após autorização explícita do usuário, removido somente LK-9 e seus registros relacionados, devolvendo as duas reservas ainda ativas (uma grade Básico e uma Cereja). Zero pedidos/itens/entregas/comprovantes/trilhas, nenhum arquivo privado presente; três produtos com 10 grades cada, duas contas e permissões/endereços/favoritos/fotos preservados. Backup comercial privado em `.cache`, sem exportar Auth/credenciais. Simulação com rollback aprovada antes da transação definitiva; sequência reiniciada transacionalmente em 1, is_called=false, sem consumir número na conferência. Próximo pedido será LK-1. [Evidência](evidencias/20261204_reinicio_pedidos_online.json). Não alterou migrações, Auth, serviço de arquivos ou frontend; não requer publicar novamente. Limpeza automática periódica continua adiada por preferência do usuário.

## Comprovantes habilitados em 04/12/2026

Origem da função existente passa de marcador reservado para `https://guizinj.github.io`, sem wildcard ou localhost. Bucket continua privado; 16 migrações, nenhuma conta existente promovida, Auth/SMS/CAPTCHA inalterados. `npm.cmd run comprovantes:habilitar-online -- habilitar|conferir` restringe a alteração a ORIGENS_LOJA e audita estrutura/CORS. Flag no frontend ligada na revisão 20261204-5; publicação pelo usuário. Função hospedada exercitada com sessões de três contas temporárias por links administrativos gerados em memória (sem SMS/e-mail), pedidos históricos artificiais e arquivos de teste; não movimenta catálogo/estoque e não prova novo login celular/senha. [Ativação](evidencias/20261204_comprovantes_ativacao.json), [teste hospedado](evidencias/20261204_comprovantes_autenticados_online.json). Limite HTTP hospedado acima de 1 MB inconclusivo por timeout, inclusive sem sessão; interface/Docker recusam o excesso. Coleta periódica/extensões continuam nas quatro migrações pendentes. [Guia e roteiro final](COMPROVANTES.md). Registros abaixo são históricos.

## Realtime habilitado em 04/12/2026

Aplicada somente `20261121000200_criar_atualizacoes_contas.sql` após relato de pedido no painel só com F5: 16 migrações online, publicação exclusiva de `public.atualizacoes_contas`, sem coleta/extensões/seed/Auth. Ferramenta `npm.cmd run realtime:online -- simular|aplicar|conferir`, plano isolado com `--include-all`. Doze auditorias, visitante recusado e RLS com claims simuladas/rollback aprovados; pedidos, itens, catálogo/estoque e permissões preservados. Endereço mudou durante a atividade simultânea e ficou registrado separadamente. [Evidência](evidencias/20261204_realtime_online.json). Flag do frontend habilitada na revisão `20261204-4`; publicação permanece com o usuário. WebSocket/interface hospedados aguardam conferir cliente e painel após atualizar; bateria equivalente real no Docker passou. Comprovantes ainda desativados no frontend. Quatro versões de coleta/extensões permanecem pendentes; não aplicar o config local de OTPs na nuvem. As notas abaixo descrevem o estado anterior.

## Acesso online preparado em 04/12/2026

Depois de o usuário conferir o fluxo local, aplicada somente política mínima de senha no projeto emzmtlpibcripzhzgrgx: dez caracteres, com letras e números. Comandos npm.cmd run acesso:online -- simular|aplicar|conferir usam supabase/preparacoes/acesso-online/supabase/config.toml, **nunca a configuração do Docker**. Diff revisado antes de aplicar: apenas auth.minimum_password_length e auth.password_requirements declarados. Campos comparáveis da configuração e hashes de catálogo/fotos/objetos preservados; nenhuma migração, conta/perfil/pedido/entrega criado, nenhum SMS. Segredos não foram lidos/comparados nem declarados nessa atualização. [Evidência](evidencias/20261204_acesso_online.json).

Código de avaliação preparado, sem commit/push/publicação: exige origem HTTPS guizinj.github.io, pasta lua-kids e ?acesso=online. Prévia comum e ZIP continuam demonstrativos. Sessão, desafios, perfis e armazenamento da conta online não se misturam ao Docker/demonstração; fotos históricas usam a origem online. Realtime online desligado e comprovantes indisponíveis, pois cinco migrações e CORS privado permanecem para etapa posterior. Leitura por recarga/foco continua disponível.

Conferência de ambiente e fluxo com SDK simulado e nova regressão de cadastro/senha/recuperação no Docker passaram, sem provar RLS/funcionamento autenticado hospedado. Tela online foi montada em navegador isolado com arquivos locais sob a origem autorizada, sem publicar; **o Turnstile real não concluiu**, portanto token válido/expirado/reutilizado e SMS seguem pendentes. [Registro](evidencias/20261204_captcha_real.json). Próximo passo: autorização para publicar a versão de avaliação e conferência manual do CAPTCHA antes do primeiro cadastro/SMS; depois A/B/admin e testes autenticados. Não criar/importar fixtures ou liberar produção com base nas provas locais.


Projeto autorizado: `emzmtlpibcripzhzgrgx`. Não usar este procedimento em produção ou em outro projeto.

## Estado e objetivo

### Entregas e rastreamento preparados em 23/11/2026

O usuário esclareceu que “colocar online” significa guardar pedidos/rastreamento no Supabase, e não publicar o site. A estrutura anterior de pedidos já existia. Acrescentadas somente `20261123000000`, `20261123000100` e `20261123000200`, com hashes iguais aos testes locais. Total: **15 migrações online / 20 locais**; as cinco versões de Realtime/coleta permanecem pendentes. Não houve publicação do frontend, ativação de Auth, alteração de origens/Edge, CAPTCHA/SMS ou importação de registros do Docker.

`entregas_pedidos` guarda transporte efetivo, responsável, código/link e orientações separadamente da preferência/endereço histórico. Cliente lê somente sua entrega; administrador ativo pode consultar e salvar pela RPC `salvar_entrega_pedido`. A escrita direta é negada inclusive ao administrador. Sessão durável obrigatória, campos/HTTPS validados no banco, versão esperada evita sobrescrever edições e repetição recupera a gravação sem duplicar a trilha privada `privado.alteracoes_entregas_pedidos`. Salvar envio não confirma pagamento, não muda status/frete/endereço nem movimenta estoque. Dados podem ser preparados/corrigidos pelo administrador em qualquer status; a mensagem continua obedecendo ao status registrado, sem anunciar despacho antes do envio.

`npm.cmd run testar:entregas-local` aprovado: 66 chamadas diretas, 17 indicadores de auditoria e dois navegadores com A/B/C. Isolamento, identidade forjada, escrita direta, URLs/campos inválidos, idempotência, edição concorrente, revogação administrativa/sessão, falhas antes/depois de gravar, recarga, outro navegador, conta trocada durante resposta e 390/1440px. Fixtures removidas e dados anteriores preservados. Primeira rodada encontrou HTTP 500 no conflito de versão; uma nova migração passou a sinalizar HTTP 409, preservando os SQL já aplicados. [Evidência local](evidencias/20261123_entregas_locais.json).

`ferramentas/entregas-online.cjs` prepara pasta mínima com as doze versões anteriores e as três de entregas, sem seeds/roles/Auth/OTPs/funções/jobs. Comandos `npm.cmd run entregas:online -- simular|migrar|conferir`. Aplicação concluída com 11 chamadas diretas: tabela/RPC recusam visitante e JWT inválido, trilha privada fora da API, pedidos/itens continuam negados, catálogo público conserva três modelos/seis fotos e telefone Auth permanece desativado. Auditoria aprovada; hashes de catálogo, fotos, buckets e objetos iguais antes/depois; contas/perfis/pedidos/entregas/trilhas vazios, nenhum administrador concedido. Simulação final sem pendências nesse conjunto. [Evidência online](evidencias/20261123_entregas_online.json).

**O que continua pendente:** ligar e testar o login online com Verify/CAPTCHA/limites, criar acessos reais individualmente e conferir A/B/administrador autenticados no projeto hospedado. A interface oficial de entrega foi integrada/testada no Docker; a abertura estática e o ZIP continuam demonstrativos. O frontend não foi liberado para escritas anônimas. As proteções autenticadas locais não são evidência de produção ou do runtime hospedado. Para conferir agora: Table Editor → `entregas_pedidos`, vazia; a trilha administrativa permanece no schema privado.

**Histórico e recuperação:** SQL são aditivos; nenhum pedido existente foi alterado ou preenchido. Os hashes/contagens preservam evidência dos dados anteriores, não substituem backup/restauração integral. Em falha, manter Auth online desativado e corrigir com nova migração; não resetar o banco nem apagar histórico/dados. As cinco versões mais antigas ainda pendentes exigirão plano explícito e simulação própria de inclusão; não executar `db push` genérico nem `--include-all` sem revisar o conjunto. Ferramentas anteriores recusam o novo histórico por projeto/versão, intencionalmente. As notas anteriores abaixo são históricas.

### Vitrine pública em 23/11/2026

`index.html` e servidor padrão agora leem o catálogo online público sem Docker ou login. Três produtos/seis fotos reais, usando somente chave publicável. Pedidos, painel, reservas, endereços e anexos dessa apresentação são simulações neste navegador; nenhum registro fictício é enviado ao projeto. A chave `:catalogo-online` separa os dados da prévia dos exemplos antigos e do Docker. O erro de conexão não troca produtos reais por fictícios nem remove a sacola. O modo `--login-local` conserva o Docker; `--catalogo-demo` conserva a regressão demonstrativa anterior.

`npm.cmd run testar:previa-online` passou com 28 cenários e sete GET diretos à API: catálogo publicado legível, ficha/endereço/pedidos/comprovantes recusados ao visitante (401/42501) e telefone Auth desativado. Navegador: 61 requisições online somente GET/OPTIONS de produtos/fotos; zero Docker, login/SMS ou escritas online. Seis fotos carregadas; hash dos registros públicos de produtos/fotos igual antes/depois. Falhas, catálogo vazio, alteração de preço, texto HTML e caminho inválido simulados somente na interface. Sacola/recarga, mínimo, pedido/reserva/anexo demonstrativos, galerias/filtros/favoritos, 390/1440px, pacote extraído e abertura por `file:` conferidos. Duas primeiras rodadas interromperam por seletor de teste e CEP obrigatório ausente; teste corrigido sem alterar regras da loja. [Relatório](evidencias/20261123_previa_online.json).

`npm.cmd run previa:preparar` gera `previa/Lua-Kids-previa.zip` com lista explícita de arquivos públicos, instruções e manifesto de hashes. Sem banco, `.env`, ferramentas ou dados de navegador. Extrair tudo e abrir `Lua-Kids/index.html` no Mac com internet; [instruções e alternativa HTTP](../LEIA-ME.md#abrir). Testado no Chromium Windows; Mac/Safari físico ainda pendentes. Nenhuma publicação externa foi feita.

Não houve SQL, alteração de Auth/provedor, CAPTCHA, chaves, permissões ou Edge Functions nesta etapa. Permanecem 12 migrações online/17 locais. A função privada de comprovantes conserva a origem reservada `.invalid`; esta vitrine somente usa REST/fotos públicos e não amplia a origem do serviço privado. Login e operações autenticadas online, proteção de SMS, configuração de domínio/HTTPS e produção continuam pendentes após alinhar Verify com o proprietário. Realtime/coleta periódica continuam locais. As preparações anteriores abaixo são históricas.

### Controle das migrações em 20/11/2026

Lista atualizada em **23/11/2026**, após a preparação autorizada das entregas. O título anterior foi mantido para preservar os links existentes. O histórico foi consultado diretamente no destino; **15 versões estão aplicadas online, contra 20 no Docker**. As cinco versões de Realtime/coleta identificadas como pendentes abaixo continuam somente locais.

| Versão | Alteração | Docker local | Online de desenvolvimento |
| --- | --- | --- | --- |
| `20261119000000` | Ficha do cliente | Aplicada/testada | Aplicada; metadados e recusa anônima verificados |
| `20261119000100` | Endereço do cliente | Aplicada/testada | Aplicada; metadados e recusa anônima verificados |
| `20261119000200` | Catálogo e fotos | Aplicada/testada | Aplicada; auditoria e API de visitante verificadas |
| `20261119000300` | Composição dos conjuntos | Aplicada/testada | Aplicada; composição/preço dos conjuntos conferidos |
| `20261119000400` | Premium e cor única | Aplicada/testada | Aplicada; classificação do Cereja conferida |
| `20261119000500` | Favoritos da conta | Aplicada/testada | Aplicada; metadados e recusa de visitante verificados |
| `20261120000000` | Criação e histórico de pedidos | Aplicada/testada | Aplicada; metadados/API de visitante verificados; criação autenticada pendente |
| `20261120000100` | Permissão administrativa e reserva | Aplicada/testada | Aplicada; estrutura vazia/recusa de visitante verificadas; administrador e reserva online pendentes |
| `20261120000200` | Cancelamento e devolução de reservas | Aplicada/testada | Aplicada; metadados/recusa de visitante verificados; devolução online pendente |
| `20261120000300` | Preparação, envio e entrega com trilha administrativa | Aplicada/testada | Aplicada; metadados/recusa de visitante verificados; transições online pendentes |
| `20261121000000` | Comprovantes privados e operações do servidor | Aplicada/testada | Aplicada; função ativa, bucket/auditorias/visitante verificados; A/B/admin pendentes |
| `20261121000100` | Coleta serializada dos arquivos expirados | Aplicada/testada | Aplicada; trava conferida em metadados; concorrência autenticada online pendente |
| `20261121000200` | Sinais de conta sob RLS para Realtime | Aplicada/testada | Pendente |
| `20261121000300` | Coleta periódica, recuperação e execução com prazo | Aplicada/testada | Pendente |
| `20261121000400` | Restrição das concessões de filas/Cron/Vault | Aplicada/testada | Pendente; exige proprietário das extensões |
| `20261121000500` | Enfileiramento privado pelo operador | Aplicada/testada | Pendente; exige proprietário das extensões |
| `20261121000600` | Direitos mínimos do trabalhador HTTP | Aplicada/testada | Pendente; conferir papel do trabalhador |
| `20261123000000` | Entrega/rastreamento por pedido, RLS e trilha privada | Aplicada/testada | Aplicada; estrutura vazia, auditoria/recusa de visitante verificadas; A/B/admin pendentes |
| `20261123000100` | Validação de porta HTTPS em links de rastreamento | Aplicada/testada | Aplicada; testes de conteúdo autenticados online pendentes |
| `20261123000200` | Conflito de edição de entrega como HTTP 409 | Aplicada/testada | Aplicada; concorrência autenticada online pendente |

Os SQL estão em `supabase/migrations/`, na ordem de versão; relatórios ficam em `supabase/evidencias/`. Migrações preparam estrutura/permissões, sem importar clientes ou pedidos fictícios. Os três produtos reais e suas seis fotos foram cadastrados online separadamente dos SQL, a partir de `catalogo/recebidos/`, conforme o resultado abaixo. Configuração Auth/Verify/CAPTCHA, remoção dos OTPs fixos e criação dos acessos reais exigem conferência própria. Não copiar `supabase/config.toml` local para a nuvem.

### Comprovantes preparados em 22/11/2026

Usuário autorizou explicitamente a implementação online após a explicação do armazenamento privado e da função de autorização. Preflight confirmou as dez versões anteriores, zero contas/pedidos, bucket/metadados ausentes e nenhuma função publicada. A ferramenta `ferramentas/comprovantes-online.cjs` preparou em `.cache/comprovantes-online/` cópias idênticas dos 12 primeiros SQL e dos quatro arquivos de `functions/comprovantes` (código, WASM e licenças); hashes das duas migrações/função/arquivos iguais à evidência local aprovada. Configuração mínima sem Auth/OTPs, seeds, papéis ou outras funções. Simulação mostrou exatamente as duas versões esperadas; a CLI aplicou/registrou ambas com destino explícito e `--skip-vault`, sem reset, reparo de histórico ou importação de dados.

Somente a função **`comprovantes`** foi publicada, com Docker e `static_files` para empacotar `magick.wasm`, sem `--use-api`/`--prune`. Estado conferido: versão 1, `ACTIVE`. O gateway tem `verify_jwt=false` para permitir as chaves novas; **isso não libera a operação**: o código valida o token no Auth, sessão durável e permissões no banco antes de ler/receber a imagem. Não expõe URL pública/assinada. Chaves padrão `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` já estavam disponíveis no ambiente do servidor; seus valores não foram impressos, salvos pela ferramenta ou enviados ao frontend.

**Origem de navegador fechada:** domínio/hospedagem ainda não definidos. Configurada somente a variável `ORIGENS_LOJA=https://preparacao.lua-kids.invalid`, sem wildcard ou localhost. Esse endereço reservado é um marcador de preparação, não o endereço da loja. Antes de conectar o frontend online, trocar pela origem HTTPS confirmada e testar o uso legítimo. Chamadas sem `Origin` continuam exigindo autenticação: CORS não é a autorização dos dados. A prévia local não foi alterada e continua usando Docker.

**Testes online aprovados, saída 0:** nove auditorias com 13/13/14/15/17/14/16/16/19 indicadores verdadeiros e **24 chamadas diretas registradas** de REST/Storage/Function. Foi criado do zero um JPEG branco 4x4, 160 bytes, no bucket privado, sem foto de cliente nem registro de pedido. Existência e SHA-256 confirmados como operador antes das sondagens; visitante não baixou por URL pública/direta nem gerou link, enviou, substituiu, listou ou removeu o arquivo. Após a tentativa de excluir como visitante, o operador confirmou que o arquivo continuava íntegro. Função retornou 401 sem sessão e com token inválido, com `no-store` nos erros sem sessão; origens externas/localhost/`null` recusadas com 403. Preflight do marcador de preparação retornou 204 com origem exata. Metadados e RPC recusaram visitante, trilha privada fora da API pública; telefone permanece desativado no Auth.

O operador usou a credencial somente em memória para criar/conferir/remover a imagem artificial. Exclusão restrita ao caminho do teste, com hash reconferido antes de remover. Download posterior confirmou ausência e SQL retornou zero objetos no bucket privado. Metadados/trilha, contas e pedidos continuam vazios. Produtos, fotos e registros de buckets/objetos anteriores comparados por hash e preservados; nenhuma redefinição de estoque. Simulação final `upToDate=true` neste conjunto. [Relatório com hashes, chamadas e limites](evidencias/20261122_comprovantes_online.json).

**Ainda pendente:** A/B/administrador autenticados online, leitura legítima/isolamento após sessão real, saída/revogação, envio/substituição/remoção pelo fluxo autenticado, decodificação/sanitização WASM no runtime hospedado, limites/concorrência, desempenho/custos e produção. O módulo de imagem foi empacotado; a geração do JPEG artificial ocorreu no Node local, não testa o decoder dentro da função hospedada. A bateria local de 149 chamadas continua local. Nenhuma conta/administrador foi criado para contornar o Verify. Realtime e coleta periódica não foram publicados; a limpeza básica após operações integra a função existente.

Comandos desta etapa, restritos ao projeto de desenvolvimento e ao estado sem contas/pedidos:

```powershell
npm.cmd run comprovantes:online -- simular
npm.cmd run comprovantes:online -- migrar
npm.cmd run comprovantes:online -- publicar
npm.cmd run comprovantes:online -- conferir
```

`publicar` configura o marcador de origem e publica somente essa função; não usar para conectar um domínio definitivo. A ferramenta interrompe diante de contas/dados novos ou histórico/tabelas diferentes. Em falha, conferir o histórico e a evidência antes de retomar, preservando as versões aplicadas, sem reset/reparo/exclusão de tabelas. Se um teste for interrompido após o upload, a evidência guarda caminho/hash da imagem artificial para retomada segura pelo operador; não remover objetos por prefixos amplos. Isso não constitui backup/restauração integral. As ferramentas anteriores `catalogo:online` e `pedidos:online` são históricas, restritas respectivamente a cinco/dez versões, e agora recusam o estado atual.

**Conferência do usuário:** no painel online, Storage → `comprovantes-despacho`, verificar privado e vazio; Edge Functions → `comprovantes`, verificar ativa. A tabela `comprovantes_pedidos` também está vazia. Não anexar documentos reais nesta preparação. Aguardar essa conferência antes de outra etapa.

Fontes oficiais consultadas: [publicação de funções](https://supabase.com/docs/guides/functions/deploy), [variáveis do servidor](https://supabase.com/docs/guides/functions/secrets), [WASM e arquivos estáticos com Docker](https://supabase.com/docs/guides/functions/wasm#bundle-and-deploy), [buckets privados](https://supabase.com/docs/guides/storage/buckets/fundamentals#private-buckets).

### Pedidos preparados em 21/11/2026

Registro da etapa anterior, quando o destino tinha dez versões. Os comandos de `pedidos:online` abaixo são históricos e agora recusam o conjunto com 12 versões; usar a ferramenta de comprovantes para a conferência desta preparação.

Usuário autorizou “vamos nessa” após a proposta de preparar pedidos/permissões aproveitando as migrações locais. A etapa incluiu as cinco versões seguintes: favoritos (anterior no histórico), criação, administração/reserva, cancelamento/devolução e andamento. **Somente estrutura e permissões; nenhum cliente, favorito, pedido, administrador ou comprovante do Docker foi importado.** Nenhum administrador real foi concedido.

Preflight confirmou as cinco versões anteriores, três produtos/seis fotos e zero contas/perfis/endereços. A ferramenta `ferramentas/pedidos-online.cjs` preparou `.cache/pedidos-online/` com cópias idênticas dos dez primeiros SQL; os hashes das cinco novas versões coincidem com os relatórios locais aprovados. Configuração mínima, sem Auth/OTPs, funções Edge, jobs ou segredos locais. Simulação conferiu somente as cinco versões esperadas; aplicação pela CLI com destino explícito, `--skip-vault` e sem seeds/roles. Nenhum SQL aplicado foi editado e não houve reset/reparo de histórico. Simulação final `upToDate=true` nesse conjunto.

Catálogo público anterior copiado para `.cache/pedidos-online/catalogo-anterior.json`; comparação antes/depois dos registros de produtos, fotos, buckets e objetos do Storage por hash retornou igualdade, incluindo seis arquivos. Não houve upload, exclusão física, movimentação ou redefinição de estoque. A cópia é uma precaução limitada ao catálogo público, não um backup completo nem uma restauração ensaiada. Em falha, parar, conferir histórico e comparar com a cópia; não resetar ou apagar automaticamente versões já aplicadas.

**Verificado nesta etapa:** oito auditorias com 13/13/14/15/17/14/16/16 indicadores verdadeiros, respectivamente ficha/endereço/catálogo/favoritos/pedidos/administração/cancelamento/andamento. RLS, concessões, políticas, funções com caminho fixo, chaves/restrições e histórico de migrações conferidos. Rodada final completa: **26 chamadas diretas à API**. Visitante recebe 401/`42501` em leitura/escrita de favoritos/pedidos/itens e nas cinco funções de criação/acesso administrativo/confirmação/cancelamento/andamento. Tabelas privadas fora da API pública (404/`PGRST205`) e schema `privado` não exposto (406/`PGRST106`). Catálogo continua legível; ficha/endereço continuam recusados ao visitante e telefone permanece desativado no Auth. As sete tabelas novas, contas, perfis e endereços permanecem vazios. Os identificadores enviados nas sondagens não criaram registros.

**Limites:** testes autenticados online A/B/administrador, isolamento com sessões reais, preços/mínimo/frete na criação, disputa de estoque, repetição, devolução e transições continuam pendentes. As evidências desses comportamentos no Docker permanecem locais; metadados/recusa de visitante online não os substituem. Não houve alteração no frontend, visual, sacola, login, SMS/CAPTCHA ou pagamento; a prévia continua usando Docker. Comprovantes, Realtime e coleta continuam locais.

[Evidência completa](evidencias/20261121_pedidos_online.json). Histórico da validação: uma interrupção da CLI antes da aplicação foi seguida de consulta ao histórico, que confirmou nenhuma versão nova, e nova simulação. Duas rodadas de conferência passaram nos mesmos 26 testes de API, mas interromperam numa checagem SQL extra: `DO` é recusado em `--read-only`; em seguida a função administrativa também foi recusada ao operador de leitura com SQLSTATE `42501`. Não eram sessões de cliente/admin e não foram aprovadas como testes dessas identidades. A checagem extra foi removida, sem ampliar permissões. A rodada final corrigida passou, saída 0; são 78 chamadas registradas ao todo, incluindo as duas rodadas interrompidas, **não 78 cenários distintos**.

Comandos restritos ao desenvolvimento autorizado, ainda sem contas/pedidos:

```powershell
npm.cmd run pedidos:online -- simular
npm.cmd run pedidos:online -- migrar
npm.cmd run pedidos:online -- conferir
```

A ferramenta interrompe diante de histórico/tabelas fora deste conjunto, contas ou registros novos, ou mudança no catálogo/Storage desde a cópia inicial. A CLI usa sua sessão de operador; a API usa somente a chave publicável, sem segredo no frontend. Próxima participação: conferir no **Table Editor** as tabelas `pedidos_clientes`, `itens_pedidos_clientes` e `favoritos_clientes`, todas vazias; isso é esperado. Não preencher manualmente com dados fictícios. Testes autenticados aguardam o Verify; outra aplicação online exige sua própria etapa.

Fontes oficiais consultadas nesta implementação: [simulação/migrações pela CLI](https://supabase.com/docs/reference/cli/supabase-db-push), [RLS e identidade do Auth](https://supabase.com/docs/guides/database/postgres/row-level-security), [privilégios e segurança das funções](https://supabase.com/docs/guides/database/functions).

### Catálogo aplicado em 21/11/2026

Registro da etapa anterior, quando o destino tinha cinco versões. A ferramenta `catalogo:online` abaixo é restrita àquele estado inicial e agora recusa o histórico com dez versões antes de alterar dados. Para a conferência desta preparação, usar `pedidos:online`; não contornar as guardas nem executar o conjunto completo da pasta raiz sem revisar as outras sete migrações.

**Conferência do usuário:** respondeu “conferido” ao roteiro de Table Editor/Storage. Etapa aceita, sem detalhamento de campos ou reconfirmação do estoque para vendas. Não altera o escopo dos testes registrados nem autoriza automaticamente outras migrações online.

Usuário autorizou com “show, vamos nessa”, após a proposta de migrar somente o catálogo. Preflight online encontrou as duas versões anteriores, ficha/endereço vazios e catálogo/bucket ausentes. A ferramenta `ferramentas/catalogo-online.cjs` preparou em `.cache/catalogo-online/` cópias idênticas das cinco primeiras migrações; os hashes dos três SQL pendentes coincidem com as evidências locais. Configuração mínima, sem Auth, OTPs, funções, jobs ou segredos locais. `db push --workdir ... --remote=emzmtlpibcripzhzgrgx --skip-vault --dry-run` mostrou somente as três versões esperadas; a CLI aplicou e registrou essas versões, sem alterar os SQL, reparar histórico ou executar seeds. Simulação final retornou `upToDate=true` nesse conjunto; as 12 migrações posteriores continuam pendentes online.

Cadastro explícito dos três modelos, **dez grades por modelo como estoque de desenvolvimento**: Vestido 3 babados + laço, R$125/grade de cinco vestidos; Conjunto básico, R$180/grade de seis conjuntos; Conjunto cereja, R$280/grade de cinco conjuntos. Um conjunto conta como uma unidade comercial. Seis arquivos enviados ao bucket público `fotos-produtos`, sem sobrescrita, e baixados para conferência de MIME/SHA-256. O cadastro usa a chave de servidor somente em memória, recuperada pela CLI autenticada; nenhuma credencial foi impressa, salva em arquivo ou enviada ao frontend. Não copiou estoque movimentado, contas, pedidos ou arquivos de comprovantes do Docker.

Os produtos e metadados foram inseridos em transação, inicialmente não publicados. Antes de publicar, a consulta direta de visitante retornou listas vazias nas duas tabelas, embora os três produtos/seis metadados já existissem; não foram criadas fixtures. Após publicar: leitura pública dos três modelos/seis fotos; INSERT/PATCH/DELETE nas tabelas recusados com HTTP 401/`42501`; envio/substituição de imagem recusados com HTTP 400/`AccessDenied`; listagem do Storage vazia; validação privada não exposta como RPC. DELETE foi sondado com identificador ausente e PATCH com valores iguais, evitando apagar ou adulterar dados reais. Ficha/endereço continuam com leitura anônima recusada, vazios e com auditorias aprovadas. Telefone continua desativado no Auth.

**Evidências:** 30 chamadas diretas registradas; auditorias catálogo 14/14, ficha 13/13, endereço 13/13 e composição/classificação 3/3; dados comparados antes/depois das sondagens e fotos íntegras. [Relatório completo](evidencias/20261121_catalogo_online.json). Sem teste autenticado A/B online, SMS, CAPTCHA, reservas ou produção. A distribuição estática e a prévia local não foram alteradas: `loja:local` ainda usa Docker. Quantidades para vendas reais precisam de reconfirmação.

Para conferir no painel do projeto online: **Table Editor → produtos / fotos_produtos** e **Storage → fotos-produtos**. A manutenção continua pelo operador; não foi criada tela de cadastro/estoque. Comandos reproduzíveis nesta pasta:

```powershell
npm.cmd run catalogo:online -- simular
npm.cmd run catalogo:online -- migrar
npm.cmd run catalogo:online -- cadastrar
npm.cmd run catalogo:online -- conferir
```

`migrar` aplica somente o conjunto preparado; `cadastrar` confere dados existentes e não redefine estoque nem sobrescreve fotos divergentes. A ferramenta é restrita ao projeto de desenvolvimento e ao estado desta entrega: interrompe se houver outros históricos/tabelas, perfis ou endereços. Não usá-la para editar produção. A evidência registra cada etapa; falha após upload pode deixar uma foto sem metadados, a conferir pelo operador antes de retomar. Próxima participação: usuário conferir os três modelos e seis fotos no painel. Pedidos/administração permanecem para etapa própria.

**Coleta periódica local em 21/11/2026:** quatro versões acrescentadas, sem consulta/aplicação online. Além dos SQL, a futura etapa exige função `limpeza-comprovantes`, URL HTTPS correta, token exclusivo gerado no Vault do destino e conferência das ACL das extensões. No Docker, `postgres` não retirava concessões feitas por `supabase_admin`; foi necessário ajuste pelo proprietário antes de a CLI reexecutar os SQL idempotentes e registrar as correções. As guardas devem falhar se os acessos continuarem amplos; obter ajuste equivalente com o proprietário/provedor do ambiente hospedado, sem contornar a validação nem usar a ferramenta Docker no online. Conferir também o papel efetivo do trabalhador pg_net. O job nasce pausado/sem configuração; copiar o SQL não configura função, token ou URL. Revisar frequência, custos, limites e monitoramento antes de ativar no destino. [Procedimento e limites locais](LIMPEZA-COMPROVANTES.md).

**Realtime local em 21/11/2026:** acrescentada a migração `20261121000200`, sem consultar/aplicar online. Ela exige publicação `supabase_realtime` vazia ou inexistente antes de configurar somente INSERT/UPDATE dos avisos; divergência faz a aplicação falhar para revisão. Conferir previamente tabelas/eventos já publicados no destino e a simulação. Ativação do serviço, cotas, custo de conexões/mensagens/releituras e testes autenticados online também exigem etapa própria. [Guia e evidências locais](REALTIME.md).

**Atualização local de 21/11/2026:** duas migrações de comprovantes acrescentadas à lista; nenhuma nova consulta/aplicação online. A futura publicação de comprovantes também precisa da Edge Function `comprovantes`, dependência WASM/licenças e variável `ORIGENS_LOJA` com a origem HTTPS correta. Guardar a credencial de servidor no serviço; nunca na configuração pública da loja. A aplicação dos SQL sozinha não publica essa função. Ver [arquitetura, limites e conferência](COMPROVANTES.md).

Antes de aplicar o restante online: conferir o histórico atual do destino e a simulação, comparar hashes com as evidências locais e revisar o conjunto completo de migrações pendentes. A autorização de 22/11/2026 cobre as duas migrações e a função dos comprovantes, com origem de preparação. Realtime/coleta periódica continuam sem aplicação online autorizada; SMS/CAPTCHA, contas/administradores e integração do frontend exigem suas próprias etapas.

**Estado atual:** 12 migrações no desenvolvimento online, até `20261121000100`; função `comprovantes` ativa e bucket privado vazio. Três produtos/seis fotos preservados; zero contas/perfis/endereços/pedidos/metadados/trilhas, nenhum administrador concedido. Origem HTTPS real, frontend online e testes autenticados A/B/administrador continuam pendentes. As instruções seguintes são o **histórico da primeira aplicação em 19/11/2026**, quando só havia uma migração pendente; não representam a simulação atual. Sempre revisar o destino e a lista antes de novas aplicações.

Em 19/11/2026, o usuário compartilhou o resultado de `verificacoes/antes_da_migracao_online.sql` no SQL Editor: `auth_disponivel=true`, `ficha_ja_existe=false`, `historico_existe=false`, `tabelas_publicas=(nenhuma)`. Isso verifica metadados apresentados na captura, sem comprovar RLS ou ausência de usuários no Auth.

A migração já testada no Docker é `migrations/20261119000000_criar_perfis_clientes.sql`. Cria somente a ficha vinculada ao Auth, nome opcional, data gerada pelo banco, concessões mínimas e RLS. Não importa registros. Telefone confirmado permanece no Auth. O frontend, o catálogo, pedidos, sacola e anexos não serão migrados nesta etapa.

Usaremos a CLI oficial já fixada em 3.2.0 para aplicar o mesmo arquivo e manter seu registro em `supabase_migrations.schema_migrations`. Não copiar apenas o SQL de criação no editor e depois declarar o histórico concluído.

## Participação do usuário: autenticar a ferramenta

No terminal do projeto:

```powershell
npm.cmd run supabase -- login
```

Concluir o fluxo no navegador com a conta que acessa o projeto. Seguir eventuais instruções de código somente no navegador/terminal; não enviar token, senha, código de login ou chave secreta ao chat. O login não aplica migrações. A chave publicável da loja não autoriza operações de migração.

## Próxima etapa após o login

Conferir acesso ao projeto exato e fazer somente a simulação:

```powershell
npm.cmd run supabase -- db push --remote=emzmtlpibcripzhzgrgx --skip-vault --dry-run
```

Revisar o destino mostrado e a lista: deve incluir somente `20261119000000_criar_perfis_clientes.sql`. Se houver migrações inesperadas, tabelas já existentes, divergência no histórico ou erro de acesso, investigar antes da aplicação. Não usar reset, reparo de histórico, importação ou credenciais fictícias como correção automática.

O destino está explícito para não depender de projeto vinculado previamente. `--skip-vault` evita sincronizar segredos de configuração local; não acrescentar `--include-seed`, `--include-roles` nem executar `config push`. Não enviar o arquivo local de Auth com números/códigos de teste ao projeto hospedado. `banco:migrar` permanece exclusivamente local.

Somente depois de conferir a simulação, aplicar o mesmo comando sem `--dry-run`, revisar a confirmação da CLI e verificar: versão registrada uma única vez; tabela e políticas; concessões/RLS pela consulta `verificacoes/perfis_clientes.sql`; recusa de acesso anônimo pela API. Registrar separadamente o que de fato foi executado e seus resultados.

Os testes autenticados A/B online continuam pendentes de configuração válida de provedor, mesmo para códigos fixos. Não equivaler inspeção pelo operador a teste de cliente, nem assumir que a migração habilita login ou SMS. CAPTCHA, limites, provedor e remoção dos códigos fixos serão etapas próprias antes da publicação.

Referências oficiais: [migrações](https://supabase.com/docs/guides/deployment/database-migrations), [CLI](https://supabase.com/docs/reference/cli), [requisitos dos testes de telefone](https://supabase.com/docs/guides/auth/testing-auth-flows#test-phone-sign-in-with-test-numbers).

## Resultado em 19/11/2026

Usuário concluiu login pelo navegador; a CLI reconheceu a conta. Preflight repetido diretamente pela CLI confirmou o estado da captura. Simulação mostrou somente a migração esperada; aplicação passou, saída 0, com destino explícito e `--skip-vault`, sem seeds ou importação de papéis. Auditoria de permissões retornou 13 indicadores `true`; a consulta `verificacoes/depois_da_migracao_online.sql` retornou cinco `true`, incluindo tabela vazia e versão registrada uma vez. Simulação final informou `upToDate=true`, sem pendências.

`node testes/verificar-leitura-visitante-online.cjs` passou: visitante recebeu HTTP 401/código `42501` na leitura da ficha pela API. `node testes/verificar-conexao-supabase.cjs` passou: Auth HTTP 200 e telefone desativado. Sem alteração na interface, ativação de SMS ou envio de dados demonstrativos.

[Evidência estruturada com versão, hash, comandos, resultados e limites](evidencias/20261119_perfis_online.json). Verificado somente metadados/histórico e recusa de leitura anônima online; testes autenticados A/B e proteções de abuso continuam pendentes. Próxima participação do usuário: consultar a tabela vazia pelo Table Editor para compreender o que foi criado.
