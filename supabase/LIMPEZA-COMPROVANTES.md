# Limpeza periódica de comprovantes no Docker

Etapa autorizada em 21/11/2026. Objetivo: remover sobras de substituições e envios interrompidos, mesmo quando ninguém usa a loja. O comprovante atual continua ligado ao pedido; a tarefa não altera pedidos, preços, estoque, pagamento ou destino.

## Entender a tarefa

Uma intenção é registrada no banco antes de guardar a imagem. Se o envio falha, o servidor já tenta limpar a sobra. Agora um relógio do próprio banco também chama a limpeza **a cada 15 minutos**, sem depender de página aberta. Com computador/Docker desligados, a tarefa local não roda; ao retomar, as próximas rodadas recuperam o trabalho pendente.

Cada rodada seleciona até **50 operações**. O banco exclui da seleção a referência atual de qualquer pedido e os uploads cuja intenção ainda está válida (cinco minutos). Intenção vencida é encerrada sob a mesma trava que protege sua conclusão; assim o arquivo escolhido para coleta não pode virar comprovante ativo por uma conclusão atrasada.

O servidor remove pela **API do Storage**, que trata também do arquivo físico. O banco só confirma limpeza após conferir que o objeto realmente desapareceu. Falha de rede ou resposta perdida conserva o trabalho recuperável. Uma imagem que chegue depois de uma remoção confirmada volta a ser encontrada, mesmo com `limpo_em` preenchido. A tarefa seguinte pode removê-la novamente.

Arquivo sem trilha conhecida fica fora da remoção automática e aparece como quantidade para revisão do operador. Essa escolha evita concluir que um arquivo está sem uso por adivinhação. Exclusão manual de pedidos/trilhas, restauração de backup e arquivos produzidos fora do fluxo exigem conferência própria.

## Execução e proteção

O agendamento usa [Supabase Cron/pg_cron com pg_net para chamar Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions). O comando do Cron contém só `select privado.disparar_coleta_comprovantes();`. URL interna e segredo ficam no ambiente do banco. Um token aleatório dedicado de 256 bits é gerado **dentro do banco** e guardado no Vault; nenhuma chave da loja ou senha de administrador é usada como token da tarefa.

A função `limpeza-comprovantes` aceita somente POST do serviço com esse token. JWT de A/B/C, chave publicável, token errado e origem de navegador são recusados. O SDK de servidor faz a remoção; funções privilegiadas no banco validam token, selecionam os caminhos e conferem resultado. A requisição não escolhe arquivos por parâmetros enviados pelo cliente.

Uma única execução periódica tem prazo de **dois minutos**. Chamadas concorrentes recebem “ocupada”; uma execução abandonada vence e é registrada como expirada na próxima rodada. A conclusão da execução antiga é recusada. Chamadas de rede têm prazo de 20 segundos, e o disparador evita enfileirar HTTP mais de uma vez por minuto. O prazo da execução não transforma a remoção em transação entre banco e Storage: ambos continuam sendo conferidos separadamente.

Tabelas de configuração/histórico têm RLS forçado e sem concessões diretas a clientes ou `service_role`. Vault descriptografado, filas/respostas HTTP e dados do Cron também precisam ficar fora do acesso das contas. Respostas/logs da função contêm somente situação e contagens; não incluem token, caminho, nome, telefone ou imagem. O histórico técnico da tarefa é conservado por 30 dias; a trilha de operações dos comprovantes permanece.

## Migrações e permissões das extensões

Arquivos aplicados somente no Docker, sem editar migrações anteriores:

- `20261121000300_agendar_limpeza_comprovantes.sql`: estrutura privada, seleção recuperável, execução com prazo, função de disparo e agendamento inicialmente pausado/sem segredo.
- `20261121000400_restringir_extensoes_da_coleta.sql`: restrição efetiva das concessões de filas/Cron/Vault e verificações que fazem a aplicação falhar se os acessos continuarem amplos.
- `20261121000500_permitir_disparo_privado_da_coleta.sql`: enfileiramento HTTP e sequências somente para o operador `postgres`.
- `20261121000600_permitir_trabalhador_http_da_coleta.sql`: consumo da fila/gravação/expiração de respostas pelo trabalhador local, que usa `pg_net.username=postgres`.

A primeira auditoria encontrou concessões padrão das extensões ainda amplas: elas pertencem a `supabase_admin`, e REVOKE executado pelo operador `postgres` apenas emitiu avisos sem retirar concessões feitas pelo proprietário. Não foi marcado como verificado. As correções foram preparadas **pelo proprietário no contêiner exclusivo Lua Kids**; depois a CLI reexecutou os mesmos SQL idempotentes, conferiu as condições e registrou cada versão uma vez. Não houve reparo fictício do histórico. O trabalhador HTTP recebeu apenas SELECT/INSERT/DELETE necessários nas duas tabelas, e acesso à sequência; clientes continuam sem acesso.

Ferramenta local reproduzível, caso as migrações parem pedindo conferência das extensões:

```powershell
npm.cmd run limpeza:preparar-extensoes-local
npm.cmd run banco:migrar
npm.cmd run limpeza:configurar-local
```

O primeiro comando exige extensões já criadas pela migração inicial. Ele confere a API local e usa o proprietário apenas nas concessões versionadas; não consulta/imprime o token. Nenhum desses comandos aceita destino online. No ambiente hospedado, revisar as concessões e obter o ajuste equivalente com o proprietário/provedor antes de aplicar as correções. Não contornar a verificação final nem usar as permissões locais como prova de segurança online.

## Início, pausa e acompanhamento

`banco:iniciar` confere o Firewall existente, mantém os dados e configura a tarefa após iniciar o Supabase. A CLI experimental pode mudar o IP interno do serviço de funções ao recriá-lo; a ferramenta descobre o endereço local, verifica a função e atualiza a URL privada. O token é reutilizado. Se a tarefa estava pausada, iniciar o banco preserva essa pausa.

```powershell
npm.cmd run limpeza:conferir-local
npm.cmd run limpeza:pausar-local
npm.cmd run limpeza:configurar-local
```

O primeiro comando só consulta a situação: agendamento ativo, último disparo/resultado, quantidade aguardando e quantidade sem trilha para revisão. Não imprime cabeçalhos HTTP, tokens, caminhos ou dados de clientes. O segundo pausa; o terceiro configura/retoma. Pausar não interrompe uma execução já aceita, que pode concluir normalmente. Falhas são guardadas no histórico privado; alertas externos/monitoramento contínuo ainda são etapa de operação.

## Conferência técnica e participação

`npm.cmd run testar:limpeza-local` verifica API direta, ACL/RLS, Storage real, seis chamadas concorrentes, crash entre remoção e confirmação, chegada tardia, upload válido, mais de um lote e relógio real do banco. Para comprovar o caminho Cron → pg_net → função → Storage sem esperar 15 minutos, usa job temporário de **um segundo**, removido ao final. Prazos vencidos usam fixtures de tempo. O teste pausa/restaura o job normal e retoma o Storage mesmo após erro. [Relatório da bateria](evidencias/20261121_limpeza_local.json).

Resultado aprovado, saída 0: **60 chamadas diretas registradas, 13 cenários e auditorias de coleta/comprovantes 19/19**. Objetos e registros comerciais anteriores comparados/preservados; fixtures removidas e serviço de Storage retomado. Arquivos sem trilha foram preservados para revisão, conforme o limite definido.

A regressão `npm.cmd run testar:comprovantes-apos-limpeza` reaproveita os testes existentes de API/interface e grava relatório separado, preservando a evidência histórica anterior. O agendamento é pausado/restaurado nessa bateria para isolar suas fixtures. [Relatório da regressão](evidencias/20261121_comprovantes_apos_limpeza.json). Resultados só devem ser tratados como aprovados após os comandos concluírem e os respectivos relatórios existirem.

Essa regressão também passou, saída 0: **149 chamadas diretas**, nove auditorias 19/16/16/14/17/15/14/13/13 verdadeiras, API/interface, formatos, limites, concorrência, falhas, troca de conta e saída. Registros anteriores preservados, arquivos/fixtures removidos e sessões próprias encerradas. Capturas de cliente 390px e administrador 1440px revisadas; módulos (46) passaram. Nenhuma alteração visual nesta etapa.

Antes da rodada aprovada, houve falha por cota preexistente e uma interrupção com perda de conexão. A cota não foi elevada e os registros do usuário não foram envelhecidos: o teste considera o uso prévio e ajusta apenas suas fixtures. A rodada interrompida teve recuperação separada dos quatro pedidos/produto/arquivos e três sessões Node; nomes das fichas A/B vieram dos artefatos de navegadores de teste anteriores. Ela não tinha cópia durável integral inicial e não é apresentada como aprovada. [Recuperação e limites](evidencias/20261121_recuperacao_regressao_comprovantes.json). A regressão agora guarda o estado anterior/IDs de sessões em `.cache/recuperacao-comprovantes-<rodada>.json`, sem JWT/chaves, removido somente após aprovação. A cópia fica fora do Git e não é servida pela prévia.

Sua conferência será simples: abrir um comprovante que já estava no pedido e confirmar que continua disponível. A limpeza funciona nos bastidores e não cria botão novo na loja.

**Retomada aprovada:** parar/iniciar a pilha existente preservou o hash das 13 tabelas comerciais, o mesmo segredo e a pausa. Após retomada explícita, o disparo pelo banco recebeu HTTP 200/concluída; arquivo atual conferido por SHA-256 e nenhuma fixture/job temporário restante. [Evidência de retomada](evidencias/20261121_retomada_limpeza_local.json). Instalação do zero não foi testada nesta conferência.

## Pendências do online e limites

Nenhuma migração/função/agendamento foi publicada online nesta etapa. [Controle das versões](ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026). Publicar/configurar a função e seu token, revisar permissões do proprietário das extensões, usar URL HTTPS correta e testar API/isolamento no destino são etapas próprias. Não copiar configuração local de Auth, token do Vault ou URL de contêiner para a nuvem.

Quinze minutos correspondem a até 96 disparos por dia quando o serviço está ativo. Custos reais de Functions/Storage, limites, volume de sobras, retenção dos logs nativos do Cron/pg_net e alertas devem ser avaliados antes de produção; essa frequência não é teto de cobrança. Recuperação de dias de indisponibilidade, carga, backup e exclusões feitas fora do fluxo permanecem pendentes. A [documentação do pg_net](https://supabase.com/docs/guides/database/extensions/pg_net) informa que sua fila HTTP não é durável após crash; por isso a próxima rodada volta a consultar as intenções duráveis. A [exclusão física deve usar a API de Storage](https://supabase.com/docs/guides/storage/management/delete-objects), conforme implementado.
