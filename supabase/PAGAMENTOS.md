# Pagamento manual e migração online

Implementado e testado em 05/12/2026 no Docker. **Promovido ao online em 05/12/2026**, após a publicação da interface compatível pelo usuário. Banco online com 18 migrações; quatro versões de coleta/extensões continuam adiadas.

## Resultado da promoção

Os 61 arquivos de index/JS/CSS publicados coincidiram com a versão testada. Aplicadas somente as duas migrações de pagamento/motivos, sem seed, roles ou configuração de Auth. Nove auditorias somaram 132 indicadores verdadeiros. Recusas anônimas e CAPTCHA ausente/inválido conferidos. Funções de pagamento, cancelamento e avanço coincidem com as testadas no Docker.

Teste SQL transacional no banco hospedado aprovado: identidade, isolamento A/B, pendência, repetição, versão antiga, correção com motivo, cancelamento, estoque, sessão inexistente e administrador revogado. Fixtures integralmente revertidas; contas e sessões anteriores preservadas. Patrimônio comercial idêntico ao anterior: duas contas, um administrador, zero pedidos, estoque preservado e sequência em 1/is_called=false. Nenhum SMS, e-mail ou WhatsApp enviado. Backup comercial privado registrado na evidência, fora do Git.

A primeira conferência parou apenas por esperar a saída textual `DO` usada pela CLI local; a remota retornou JSON com linhas vazias após executar o teste com sucesso. Corrigida a leitura desse resultado, sem alterar SQL ou permissões. A conferência completa seguinte passou.

[Evidência da migração](evidencias/20261205_pagamentos_online.json). [Navegador publicado](evidencias/20261205_interface_publicada.json): visitante, catálogo real e tela de senha sem exceções, sem login nem escrita de pedidos. **Conferir agora com as contas de teste no site publicado:** pedido, convite WhatsApp, confirmação/reserva, pendência, recebimento/correção, preparação/entrega, cancelamento com motivo e Realtime. O teste SQL usa claims simuladas e não comprova esse percurso autenticado no navegador. Usar Ctrl+F5 nas abas já abertas.

## Promoção em duas etapas — 05/12/2026

Comparação real confirmou 22 migrações locais e 16 online, duas contas/um administrador online, zero pedidos e dez grades por modelo. Somente `20261205000000` e `20261205000100` entram na promoção. As quatro migrações de coleta/extensões continuam adiadas. Nada do Auth/OTPs/CAPTCHA/Twilio local é copiado.

A primeira tentativa foi recusada pela revisão automática: remover `cancelar_pedido(uuid,uuid)` antes de publicar a interface compatível poderia quebrar o cancelamento no site antigo. Aquela tentativa não foi executada. O bloqueio foi resolvido pela publicação e conferência da interface antes da aplicação, sem afrouxar permissões.

A interface de transição consulta as seis colunas novas com `limit(0)` sob a sessão atual. Até existirem, continua com o contrato anterior. Somente o erro de coluna ausente `42703` permite essa compatibilidade; falhas de rede/401/403 não liberam operações. Ao confirmar o novo contrato, não volta ao antigo naquela página. Uma ação administrativa aberta antes da troca é descartada e pede nova conferência; a releitura traz situação/motivo/versionamento novos. O banco continua sendo a autoridade, independentemente de flags editadas no navegador.

1. `npm.cmd run github:preparar` gera `deploy/Lua-Kids-github-pages.zip` apenas com os arquivos públicos e instruções separadas.
2. O usuário publica o conteúdo de `site/` em `https://guizinj.github.io/lua-kids/`.
3. `npm.cmd run pagamentos:online -- conferir-publicacao` compara index, JS e CSS publicados com os arquivos atuais; normaliza somente CRLF/LF.
4. `npm.cmd run pagamentos:online -- aplicar` exige essa conferência, refaz o dry-run e aplica somente as duas migrações testadas. Histórico desconhecido, SQL divergente, seeds ou roles fora do plano são recusados. Backup comercial privado em `.cache/pagamentos-online`, sem senhas/tokens/sessões do Auth.
5. Após aplicar, a ferramenta audita nove conjuntos de permissões, compara funções com o Docker, verifica recusa ao visitante e CAPTCHA ausente/inválido. Executa também `verificacoes/pagamentos_sessoes.sql`: fixtures independentes numa subtransação revertida, sem consumir sequência, sem mensagens, sem usar credenciais de clientes. Confere isolamento A/B, falsificação de identidade, escrita direta, trilha privada, pendência, repetição, versões, correção, cancelamento, estoque, sessão e revogação. Compara patrimônio, contas, sessões e numeração antes/depois.
6. Teste autenticado no navegador hospedado permanece obrigatório: pedido, reserva, recebimento/correção, cancelamento com motivo, WhatsApp e Realtime. O teste SQL usa claims simuladas e não comprova login/Turnstile válido/WebSocket hospedados.

Evidência operacional: `evidencias/20261205_pagamentos_online.json`; teste SQL local: `evidencias/20261205_pagamento_sessoes_local.json`. Publicar este pacote prepara a interface; não altera sozinho o banco. Não voltar a publicar a interface antiga depois da migração. Se houver incidente após aplicar, preservar auditorias e corrigir com migração adicional; não restaurar a rota sem motivo nem desativar a validação de pagamento para contornar o erro.

## Apresentação para clientes no ambiente local — 05/12/2026

A experiência autenticada local usa agora textos comerciais: **Registrar pedido**, **Pedido registrado**, orientações de atendimento e resumo do WhatsApp sem identificações de teste. Removidos a faixa de avaliação, os depoimentos fictícios e o controle público de reiniciar. Cadastro/recuperação explicam a confirmação do celular; login comum mantém senha. Números/códigos fictícios do Docker e orientações de operador ficam em `LOGIN-LOCAL.md`, não na interface. A restrição de números locais e a ausência de SMS real não mudaram.

O rodapé mostra Administração somente após consulta de permissão, sem substituir a proteção da rota e do banco. Mensagens reais administrativas e da cliente usam os dados do pedido da sessão atual e informam envio manual. Abrir a conversa continua sem registrar envio ou pagamento. Não se inventaram Pix, cobrança automática, prazo de entrega, devolução automática ou políticas comerciais. A FAQ orienta atendimento de trocas/cancelamento.

Conferência de conteúdo renderizado adicionada às duas baterias locais, incluindo diálogos. Resultado consolidado: `evidencias/20261205_apresentacao_local.json`. Esta é preparação do código no workspace, sem publicação ou alteração de banco online. Permissões, versões, reserva e regras de pagamento mantidas.

## Contato iniciado pela cliente — 05/12/2026

Ao concluir o fechamento local, a cliente vê um diálogo com o WhatsApp como ação principal, subtotal dos produtos e condição de transporte. Pode conferir a mensagem, abrir o WhatsApp ou escolher **Continuar no site**. O envio é manual. Não se exige o clique para navegar e o site não afirma que a mensagem foi enviada. Escape também fecha o diálogo. Recarga/atualização automática não reabrem o convite; um lembrete fica no pedido aguardando/confirmado com pagamento pendente.

A mensagem usa apenas o histórico do pedido da conta atual: código, nome, grades, tamanhos, preços, total de peças, subtotal e cidade/UF. Caruaru mantém entrega gratuita; outros destinos informam transporte cobrado à parte. Disponibilidade ainda pendente é explicitada. Pedidos pagos/cancelados permitem contato genérico, sem solicitar pagamento. Não inclui endereço completo, telefone da cliente, observações, campos internos ou links locais. Destinatário fixo na configuração `WHATSAPP_LOJA`, nunca recebido do pedido ou da URL.

Esta mudança não adiciona tabela/RPC/campo ou permissão. Abrir o WhatsApp não grava contato, envio ou pagamento; o administrador continua responsável por conferir o recebimento no banco. As sugestões administrativas editáveis permanecem disponíveis para atendimento manual.

`npm.cmd run testar:contato-local` verifica o fechamento real em navegador isolado, mensagem/valores, destinos, navegação/recarga, Escape, Realtime, troca de conta e isolamento RLS, com capturas em 390/1440 pixels. Intercepta a abertura externa, sem enviar SMS ou WhatsApp, limpa apenas as próprias fixtures e compara os dados anteriores. Resultado: `supabase/evidencias/20261205_contato_pedido_local.json`.

## Melhoria de motivos e acompanhamento — 05/12/2026

- **Estoque reservado** fica como informação discreta na identificação administrativa do pedido, fora dos botões de ação. A situação do pagamento permanece no cabeçalho e no acompanhamento; o bloco separado **Pagamento** foi removido da cliente e do administrador. O acompanhamento da cliente mostra **Confirmado · Aguardando pagamento** e registra o recebimento com data/hora.
- A correção de recebimento continua exigindo motivo de até 500 caracteres. O diálogo avisa que o texto será mostrado à cliente. Apenas a última correção fica visível enquanto o pedido estiver ativo e o pagamento pendente. Registrar recebimento novamente limpa motivo/data públicos; cancelar o pedido também limpa essa indicação. A auditoria privada é preservada.
- Cancelar pedido exige motivo significativo de até 500 caracteres, visível no acompanhamento da cliente e na prévia de WhatsApp do pedido cancelado. Não existe rota de cancelamento sem motivo no Docker. Cancelamentos repetidos recuperam o primeiro resultado; motivo diferente recebe conflito e nunca sobrescreve o original.
- A cobrança demonstrativa no WhatsApp usa o subtotal histórico dos produtos. Caruaru informa entrega gratuita; outros destinos informam transporte cobrado à parte, com valor a combinar. Texto continua editável/restaurável; não há envio automático.
- Migração adicional `20261205000100_motivos_visiveis_pedidos.sql`. Novos campos públicos, protegidos pelas permissões do pedido: `pagamento_correcao_motivo`, `pagamento_corrigido_em`, `cancelamento_motivo`. O cancelamento privado recebe uma cópia do motivo. Notas privadas antigas não são copiadas retroativamente.
- A RPC é `cancelar_pedido(p_administrador_id, p_pedido_id, p_motivo)`, com sessão durável válida, administrador ativo e transação/travas existentes. A assinatura antiga foi removida no Docker e no online. O frontend consulta os campos novos após conferir o contrato migrado.
- Teste atualizado: `npm.cmd run testar:pagamento-local`. Evidência da melhoria: `supabase/evidencias/20261205_motivos_local.json`. Inclui isolamento A/B, escrita direta negada, motivos vazios/longos, conflito, repetição, texto escapado, recarga, realtime, edição/restauração de mensagens e telas em 390/1440 pixels.

As descrições abaixo documentam a primeira etapa; esta atualização prevalece sobre a indicação anterior de motivo exclusivamente privado.

## Uso

1. Abra a loja com `npm.cmd run loja:local` em http://127.0.0.1:5173/.
2. Registre um pedido pela cliente. O diálogo convida a chamar a loja no WhatsApp com o resumo pronto; a cliente confere e envia manualmente. O pedido permanece aguardando confirmação, sem reservar estoque ou registrar pagamento.
3. No painel administrativo, confirme para reservar o estoque. Aparece **Aguardando pagamento** e o avanço fica desabilitado.
4. Combine valor final, transporte e pagamento no atendimento iniciado pela cliente. A loja também pode preparar o aviso administrativo editável/restaurável quando necessário; abrir o WhatsApp não registra envio.
5. Depois de conferir o dinheiro recebido no banco da loja, use **Marcar pagamento recebido**. O pedido fica **Pago**, com data/hora, e o avanço é liberado.
6. Antes de preparar, um erro pode ser corrigido em **Desfazer registro de pagamento**, com motivo obrigatório de até 500 caracteres, visível à cliente enquanto pendente. A preparação volta a ser bloqueada.

O registro não cobra, calcula frete, valida Pix ou consulta banco financeiro. Não pressupõe pagamento com base em imagem, status do pedido ou rastreio. O comprovante de despacho continua sendo a foto do envio. Cancelamento não devolve dinheiro automaticamente: um pagamento já registrado fica preservado e eventual devolução é combinada pelo atendimento. Não há prazo automático para cancelar reservas sem pagamento.

## Persistência e permissões

- Migração adicional: `20261205000000_registrar_pagamento_pedidos.sql`. Aplicação local por `npm.cmd run banco:migrar`, sem reset/seed.
- `pedidos_clientes`: `pagamento_status` (`pendente`/`pago`), `pagamento_recebido_em` e `pagamento_versao` UUID. Pedidos antigos recebem pendência, nunca pagamento presumido.
- RPC `registrar_pagamento_pedido(p_administrador_id, p_pedido_id, p_operacao_id, p_versao_base, p_acao, p_motivo)`. Ação `receber` nos estados confirmado/preparando/enviado/entregue; `desfazer` apenas confirmado e pago. Antes da confirmação ou após cancelar não se registra pagamento novo.
- Sessão durável válida e administrador ativo obrigatórios. Travas serializam mudanças de pagamento, andamento e cancelamento. Operação repetida recupera o resultado original; outra operação com versão antiga recebe conflito HTTP 409. Repetir operação antiga não restaura um pagamento posteriormente desfeito.
- Histórico `privado.alteracoes_pagamentos_pedidos`: autor, data, motivo, ação e versões. Sem acesso direto de cliente, administrador ou service role; a RPC faz a escrita autorizada. A cliente consulta somente a situação, datas e motivos destinados a ela no próprio pedido, sem acesso à tabela privada.
- `avancar_pedido` mantém a sequência, a reserva e a idempotência anteriores, mas recusa novos avanços sem pagamento. Legados que já avançaram podem receber registro manual para regularizar o próximo avanço; não se fabrica histórico ou recebimento.
- Mudanças no pedido usam o sinal Realtime já existente; não se publica a tabela de pagamentos nem dados privados adicionais.

## Separação de ambientes e ativação

`servidor.mjs --login-local` injeta `pagamentosHabilitados: true` somente no catálogo real local; serviço exige API em loopback. No online, origem HTTPS, caminho, projeto, chave publicável e Sitekey continuam exatos. A flag agora solicita a ativação, mas os campos/ações dependem também da conferência autenticada do contrato novo. Arquivo local, origens desconhecidas e futuro domínio Vercel não habilitam operações reais. Esta guarda não substitui RLS e autorização dentro das RPCs.

## Verificação

`npm.cmd run testar:pagamento-local` usa produtos e pedidos próprios, sessões de teste locais e navegadores isolados. Não envia SMS ou mensagens de WhatsApp. Confere permissões, versões, operações repetidas, correção, legados, cancelamento, telas, recarga, realtime, troca de conta/pedido e larguras 390/1440. Remove somente as fixtures da rodada e compara os dados anteriores. Se nenhum outro pedido consumir numeração durante a rodada, restaura a posição anterior da sequência com conferência e trava.

Resultado automatizado inicial: `supabase/evidencias/20261205_pagamento_local.json`. Promoção online documentada acima, autorizada pelo usuário e concluída após sua publicação. A aprovação visual/operacional autenticada pelo usuário permanece uma etapa separada.
