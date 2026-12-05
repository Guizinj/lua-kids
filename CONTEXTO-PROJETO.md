# Lua Kids · estado atual e continuidade

Atualizado em 05/12/2026 após a preparação da migração online. O banco online permanece com 16 migrações; aguarda a publicação da interface de transição pelo usuário. Evidências técnicas e migrações preservadas.

## Escopo autorizado e preferências

- Usuário autorizou avançar da versão local para o online, mantendo ou melhorando segurança.
- O próprio usuário publica o GitHub Pages. Não fazer commit, push, deploy ou publicação por inferência.
- Primeira aplicação das duas migrações de pagamento foi bloqueada pela revisão automática por incompatibilidade com o site publicado. Nenhuma escrita remota ocorreu. Antes de reaplicar, publicar e conferir a interface compatível; não contornar a recusa nem restaurar cancelamento sem motivo após a mudança.
- Limpeza periódica automática de comprovantes foi adiada pelo usuário. Não ativá-la por inferência.
- Evitar confirmações repetidas para trabalho reversível já autorizado. Preservar estoque, contas, histórico e visual ao implementar melhorias.
- Não enviar mensagens de WhatsApp automaticamente. A abertura da conversa não comprova envio nem contato e nunca registra pagamento.

## Ambiente e arquivos

Workspace Windows: C:\\Users\\djpri\\Documents\\Projetos Reais\\lua-kids. Servidor real local: http://127.0.0.1:5173/, comando npm.cmd run loja:local. Supabase Docker Lua Kids: API 127.0.0.1:54321 e banco 127.0.0.1:54322.

Existe outro projeto Docker, projeto-nfc, com portas 55421/55422: não tocá-lo. Ferramentas de operação devem usar ferramentas/apoio/supabase-local.cjs para validar o destino e capturar saídas sensíveis em memória. Não imprimir status bruto da CLI, senhas, tokens ou chaves privilegiadas.

Dependências fixadas no package-lock.json: CLI Supabase 3.2.0, SDK Supabase 2.119.2 e biblioteca de processamento de imagens. node_modules é necessário ao desenvolvimento instalado. A loja não exige build de framework. index.html carrega scripts tradicionais em ordem.

## Estado do banco local após o último reinício

Solicitação explícita do usuário: zerar novamente pedidos e históricos. Removidos LK-1 a LK-4 e relações nas dez tabelas de pedidos, incluindo auditorias de pagamento/entrega. Apenas reservas ainda não devolvidas foram repostas: duas grades do Básico e duas do Cereja, referentes ao LK-2 entregue.

- Zero pedidos e históricos associados.
- Estoque: Básico 10, Cereja 10, Vestido 10 grades.
- Sequência em 1/is_called=false; próximo pedido LK-1, sem criar pedido de conferência.
- Três contas locais, cadastros, fotos, permissões, configurações, migrações e agendamento preservados.
- Nenhum arquivo privado presente em Storage.
- Sinais de Realtime preservados e avançados pela exclusão.
- Simulação com reversão integral feita antes da operação definitiva.
- [Evidência](supabase/evidencias/20261205_reinicio_pedidos_local_atual.json).
- Única cópia privada mantida: .cache/reinicio-pedidos-local-2026-12-05T15-06-30-940Z/backup-comercial.json, ignorada pelo Git, sem senhas/tokens.

Esse retrato é datado: antes de outra limpeza, reler o banco e preservar novos dados. Não assumir que ele continua vazio se o usuário estiver testando.

## Apresentação atual para clientes

Removidos faixa de avaliação, depoimentos fictícios/componente, controle público de reiniciar e identificações de teste no fluxo real de login, endereço, sacola, fechamento, pedido, painel e WhatsApp. Títulos descrevem a ação. FAQ explica compra/entrega/pagamento e encaminha trocas/cancelamentos ao atendimento sem inventar prazo ou política comercial.

Rodapé mostra Administração somente após conferir a permissão; isso não substitui a proteção de rota/banco. Atualizações de conta atualizam esse atalho. O login local conserva números fictícios/OTP fixo e não envia SMS; códigos/instruções operacionais ficam em LOGIN-LOCAL.md.

Modos legados explicitamente demonstrativos permanecem separados do fluxo real; não apresentar uma simulação como compra real. Falha de leitura do catálogo nunca deve usar produtos fictícios como alternativa.

[Conferência comercial](supabase/evidencias/20261205_apresentacao_local.json): telas de visitante, acesso/cadastro/recuperação, conta/endereço, catálogo/produto, favoritos, sacola, fechamento, pedido, painel e diálogos; 390/1440 pixels. Segurança, dados e numeração anteriores preservados.

## Pagamento, correções e cancelamento · somente local

Confirmação da loja reserva estoque e deixa pagamento pendente. Cliente combina pagamento pelo WhatsApp; administrador registra recebimento após conferir o banco. Preparação e novos avanços ficam bloqueados no frontend e no banco enquanto pendente.

- Situação, data e UUID de versão no pedido; histórico de autor/operações privado.
- RPC registrar_pagamento_pedido exige sessão durável válida, administrador ativo, pedido bloqueado, operação idempotente e versão esperada.
- Recebimento possível em confirmado/preparando/enviado/entregue para regularizar legados; nunca inferir pagamento pelo status.
- Desfazer somente confirmado e pago, antes de preparar, com motivo significativo de até 500 caracteres.
- Motivo/data da última correção visíveis à cliente somente enquanto o pedido ativo estiver pendente, conforme escolha explícita do usuário. Novo recebimento ou cancelamento limpa o snapshot público e preserva auditoria privada.
- Cancelamento exige motivo visível à cliente. Local usa cancelar_pedido(p_administrador_id,p_pedido_id,p_motivo); assinatura antiga removida só no Docker. Online mantém chamada antiga de dois argumentos até sua promoção.
- Repetição não duplica recebimento/devolução; conflito não sobrescreve outra operação.
- Cancelamento pago preserva recebimento e orienta atendimento de eventual devolução, sem devolver dinheiro automaticamente.
- Comprovante de despacho permanece separado do pagamento. Sem integração financeira ou upload de comprovante de pagamento.
- Migrações adicionais: 20261205000000 e 20261205000100.
- Guarda local: flag true injetada por servidor.mjs --login-local com catálogo real. Online: origem/projeto/CAPTCHA exatos e conferência das seis colunas novas com limit(0), sob sessão, antes da ativação. Até migrar, mantém contrato anterior; rede/permissão não permitem fallback.
- [Guia](supabase/PAGAMENTOS.md), [evidência de pagamento/motivos](supabase/evidencias/20261205_motivos_local.json).

## Contato iniciado pela cliente · somente local

Após registro bem-sucedido, inclusive recuperação de envio, abre diálogo com WhatsApp como ação principal. Continuar no site, Escape e navegação permanecem disponíveis. A cliente escolheu botão principal e lembrete, sem exigir clique para navegar.

Resumo usa código, nome, grades/tamanhos/preços históricos, total de peças, subtotal e cidade/UF. Caruaru informa entrega gratuita; outros destinos, transporte à parte. Não inclui endereço completo, telefone da cliente, observações, tokens ou links locais. Destinatário vem exclusivamente de WHATSAPP_LOJA, atualmente 5581981164812.

Pedido aguardando não é apresentado como confirmado. Pago/cancelado têm contato genérico sem convite para pagar. Clique revalida conta, rota e pedido próprio; não usa cache administrativo. Prévia administrativa segue editável/restaurável.

Dialogo abre uma vez após conclusão da navegação: não consumir a apresentação numa renderização Realtime que antecede o hashchange, pois o roteador fecharia o diálogo logo depois. Recarga/Realtime não reabrem; lembrete permanece no pedido pendente.
[Evidência](supabase/evidencias/20261205_contato_pedido_local.json).

## Online existente e promoção pendente

Projeto de desenvolvimento emzmtlpibcripzhzgrgx, origem autorizada https://guizinj.github.io/lua-kids/. Acesso usa celular brasileiro e senha; código para cadastro/recuperação. Turnstile real e Twilio Verify ficam nos serviços; segredos não entram no frontend.

Pelos últimos registros, catálogo/fotos, contas/pedidos, reserva/cancelamento/andamento, entregas, Realtime e comprovantes privados já estavam habilitados no desenvolvimento online. Usuário confirmou pedidos/andamento sem F5 e funcionamento dos comprovantes. Não equivale a novo teste automatizado de todos os cenários hospedados.

As melhorias locais de pagamento, motivos públicos e diálogo destacado ainda não foram promovidas. Não copiar config.toml do Docker para a nuvem, nem executar migrações pendentes em bloco sem plano/revisão. As quatro migrações de coleta/extensões também são uma etapa separada e adiada.

Migração preparada: `npm.cmd run pagamentos:online -- simular` seleciona somente duas versões, sem seed/roles/Auth. `npm.cmd run github:preparar` entrega os arquivos públicos para o usuário publicar o conteúdo de site/. Depois `pagamentos:online -- conferir-publicacao` e `-- aplicar`: verificação de hashes publicados obrigatória antes de qualquer aplicação. Backup comercial ignorado pelo Git; auditorias, teste transacional revertido e comparação de patrimônio depois. Evidência `supabase/evidencias/20261205_pagamentos_online.json`. Teste SQL local aprovado sem consumir LK-1. Não há teste positivo autenticado hospedado desta versão ainda.

Comprovantes online: bucket privado comprovantes-despacho, função existente e origem https://guizinj.github.io. Interface limita 1 MB; limite HTTP hospedado acima disso teve timeout inconclusivo, enquanto Docker recusou. Não declarar essa limitação encerrada. [Estado online](supabase/ONLINE-DESENVOLVIMENTO.md), [comprovantes](supabase/COMPROVANTES.md).

Vercel exige origem/caminho exatos nas guardas de configuração/autenticação, hostname no Turnstile e origem nos serviços privados; não liberar *.vercel.app. ZIPs antigos foram removidos nesta organização, não regenerados nem publicados.

## Regras e decisões de implementação

- Atacado em grades completas; mínimo de dez unidades comerciais. Cada conjunto completo conta como uma unidade, mesmo contendo várias roupas.
- Preço/composição/endereço do pedido são snapshots; não preencher históricos com o catálogo atual.
- Cor única/premium vêm de informação explícita, não da quantidade de fotos. Cores sortidas não são escolhidas individualmente.
- Fotos originais e cadastros de catalogo/recebidos são necessários às ferramentas e à recuperação do catálogo. Manter derivadas e procedência das fotos editadas.
- RLS e identidade da sessão no banco decidem acesso; identificadores de perfil na memória não são autorização.
- UI administrativa usa pedido da conta/geração atual; troca de conta/rota fecha diálogos e descarta confirmação.
- Upload privado tem validação/regravação no servidor; não remover magick.wasm nem licenças como se fossem arquivos sobrando.
- Mudanças Realtime são sinais mínimos por conta sob RLS, com releitura dos dados. Não publicar tabelas comerciais ou DELETE.
- Seletor nativo de arquivo exige preservar o input ao voltar o foco; manter proteção existente.
- Abas Meus pedidos/Favoritos conservam rolagem. Aviso da sacola reinicia animação ao clicar novamente.
- Não remover migrações aplicadas, auditorias/evidências lidas pelas ferramentas, bibliotecas, fonte/licenças, dados de fixtures ou recursos usados no fallback.

## Testes e operação

Sem banco: npm.cmd run testar:modulos, testar:captcha, testar:acesso-online (SDK simulado). Com Docker: testar:contato-local e testar:pagamento-local. Executar baterias que alteram fixtures sequencialmente. Testes online exigem autorização distinta e não fazem parte de limpeza de pasta.

Helpers: testes/apoio/navegador.cjs controla Chrome/Edge isolado; ferramentas/apoio/supabase-local.cjs valida API/banco locais antes da CLI. Saídas sensíveis só em memória. execFileSync deve capturar stderr da CLI. Em PowerShell, usar UTF-8 ao passar português para Node.

No Windows, operações recursivas devem resolver/verificar caminhos sob o workspace e usar um único shell. Não remover .git nem resetar o banco para limpar artefatos do projeto.

## Organização da pasta · 05/12/2026

Removidos artefatos temporários, ZIPs desatualizados, extrações duplicadas, capturas/logs/scripts pontuais antigos e materiais de reunião/pesquisa já encerrados. Mantidos código, catálogo de origem, dependências instaladas, funções/migrações/auditorias/evidências, ferramentas, testes, licenças, documentação técnica e uma cópia privada do último reinício local.

LEIA-ME.md foi refeito como guia atual; este contexto foi resumido para não repetir cronologia desatualizada. Detalhes quantitativos e hashes de preservação: supabase/evidencias/20261205_organizacao_projeto.json. Limpeza de arquivos não autoriza mudança de banco ou publicação.
