# Lua Kids · estado atual e continuidade

**Estado atual em 09/12/2026:** usuário pediu revisão e reforço dos três achados e escolheu **preparar a mudança para Vercel**. A migração `20261209000000_reforcar_sessoes_e_limitar_pedidos.sql` foi testada no Docker e aplicada no Supabase conhecido; histórico online agora tem **19 migrações**. Sessão durável e conta ativa são exigidas em todas as 14 políticas privadas e nas operações sensíveis. Novos pedidos: 5/10 minutos, 20/24 horas e 10 aguardando por conta, sob trava contra concorrência; repetição do pedido aceito continua funcionando. [Evidência online](supabase/evidencias/20261209_reforco_seguranca_online.json) confirma definições iguais às locais, auditorias e preservação de dados/contas/sessões/numeração. Não houve configuração de Auth, SMS, CAPTCHA, coleta, bucket ou administradores.

JWTs reais de contas fictícias locais comprovaram recusa após saída, expiração e bloqueio, isolamento A/B, cinco operações administrativas, limites independentes e quatro pedidos concorrentes. Interface preserva sacola após quota e referência após falha incerta. Fluxo SQL de pagamento/correção/cancelamento aprovado com fixtures revertidas; CSP/injeção aprovadas no Chromium. As tentativas intermediárias do novo executor foram corrigidas e suas fixtures removidas; dois números locais consumidos nessa tentativa não foram restaurados por suposição. A rodada final preservou a sequência inicial dela.

Frontend nasce oculto e só se exibe na janela principal. Testes cobrem iframe normal, scripts desativados e guarda bloqueada, sem depender dos cabeçalhos. **Usuário publicou em https://lua-kids.vercel.app/** e quer executar as configurações nos painéis pessoalmente, com orientação passo a passo. Consulta pública confirmou HTTPS 200, quatro arquivos iguais ao pacote anterior, os cinco cabeçalhos (incluindo CSP/frame-ancestors e X-Frame-Options DENY) e quatro caminhos internos com 404: [evidência da publicação](supabase/evidencias/20261209_publicacao_vercel.json). Nenhum login ou escrita remota nessa consulta.

As duas guardas locais agora autorizam somente `https://lua-kids.vercel.app/` e `/index.html`, preservando o GitHub Pages exato. Cache das duas entradas atualizado; testes com SDK simulado cobrem login/saída nas duas origens, recusas de HTTP, porta, caminho, domínio semelhante e prévias, inclusive forçando a primeira guarda. [Evidência local](supabase/evidencias/20261209_enderecos_acesso_online.json). **Usuário confirmou ter adicionado o hostname ao Turnstile, salvo as URLs no Supabase e atualizado ORIGENS_LOJA.** Turnstile/Auth são configurações relatadas, ainda sem conferência do desafio/login no navegador. Consulta pública posterior confirmou preflight 204 para Vercel, 403 para dois domínios indevidos e GET sem token recusado com 401. O GitHub antigo retornou 403, divergindo da lista com os dois endereços orientada ao usuário; não afirmar que foi preservado no serviço. [Conferência CORS](supabase/evidencias/20261209_cors_vercel.json).

**CORS corrigido pelo usuário e reconferido:** depois da primeira recusa ao GitHub descrita acima, o usuário ajustou a lista. Nova consulta confirmou preflight 204 com a origem exata tanto para `https://guizinj.github.io` quanto para `https://lua-kids.vercel.app`. Dois domínios indevidos continuam recusados com 403 e GET sem token pela Vercel continua 401. A evidência `20261209_cors_vercel.json` agora registra essa rodada aprovada. A divergência anterior foi resolvida. Isso verifica a configuração dos endereços e a recusa sem sessão, sem upload/leitura autenticada de arquivos.

**Publicação atualizada pelo usuário e conferida:** após novo envio do link, os 75 arquivos públicos hospedados em `https://lua-kids.vercel.app/` corresponderam por SHA-256 ao pacote atualizado; HTTPS 200, cinco cabeçalhos preservados e quatro caminhos internos com 404. [Conferência da atualização](supabase/evidencias/20261209_publicacao_vercel_atualizada.json). Navegador isolado abriu `/#/entrar`: autenticação ativa/online, página e formulário reais visíveis, campos celular/senha presentes, mensagem de demonstração ausente, Turnstile API carregada, zero violações de CSP/erros de JavaScript/tentativas de escrita no Supabase. [Tela de entrada](supabase/evidencias/20261209_tela_login_vercel.json). Desafio permaneceu em carregamento na inspeção automatizada; não foi concluído nem enviado formulário. Próxima etapa: usuário abrir a tela de entrada e entrar com a mesma conta do GitHub Pages, confirmando CAPTCHA/login manualmente. Não chamar login/SMS/cadastro de aprovados por essa inspeção anônima.

**Login confirmado pelo usuário:** após o roteiro de abrir a tela da Vercel, concluir a verificação e entrar com a conta já usada no GitHub Pages, o usuário respondeu “funcionou”. [Confirmação funcional relatada](supabase/evidencias/20261209_login_vercel_confirmacao_usuario.json). A publicação e a ativação do login na Vercel estão concluídas neste escopo. Essa confirmação não valida por inferência cadastro, recuperação, SMS, saída ou todas as operações comerciais no novo endereço. Explicar agora todos os reforços em palavras simples, conforme pedido do usuário. A pendência de processamento das imagens dos comprovantes permanece separada.

**Investigação de imagens em 09/12/2026:** a pedido do usuário, foi iniciada apenas a pilha local Lua Kids, com a proteção de rede conferida. Outro projeto `projeto-nfc` não foi alterado. Duas execuções conjuntas passaram pelos cenários diretos, mas interromperam um envio posterior na interface; os logs tiveram limite fatal de CPU. Foram feitas medições temporárias (seis JPGs com etapas de imagem entre 212–270 ms, todos HTTP 200); essas medições já foram retiradas e o hash da função/WASM voltou a coincidir com o código antes aprovado. Nenhuma mudança de limite, serviço online ou publicação nesta investigação.

As ferramentas de teste ganharam `--somente-api` e `--somente-interface`, diagnóstico de transporte sem credenciais e espera explícita pelo anexo antes de clicar. **API isolada aprovada: 149 chamadas e nove auditorias. Interface isolada aprovada:** upload/leitura, troca/remoção, resposta perdida, resposta atrasada C→B, saída/URL revogada, dois navegadores/390/1440, sem exceções ou violações CSP. Fixtures removidas, sessões encerradas, 13 tabelas/estoque/numeração preservados. Usuário respondeu **“Já testei e funcionou”** ao roteiro de envio/abertura no site Vercel. [Consolidação](supabase/evidencias/20261209_comprovantes_reverificacao_local.json). Não declarar eliminação definitiva do pico de CPU nem aprovação da execução conjunta: a causa exata não foi isolada. Funcionalidade normal e permissões foram verificadas; a ressalva de recurso local continua registrada. Encerrar apenas a pilha local aberta para os testes, preservando dados e mantendo o outro projeto ativo.

Encerramento conferido: a pilha local Lua Kids foi parada com dados retidos; `docker ps` mostrou somente os cinco contêineres do outro projeto `projeto-nfc`, ainda ativos. Nenhuma nova publicação ou alteração online nesta investigação. Os arquivos públicos e o pacote de publicação não foram regenerados.

**Preferência mais recente:** usuário consegue atualizar manualmente pela pasta e manter `lua-kids.vercel.app`; atualização concluída e conferida acima. Seguir o fluxo manual que ele já utiliza; não insistir em terminal/CLI nem presumir que esse fluxo cria outro projeto. A orientação anterior generalizou o comportamento específico do Vercel Drop. A pasta `publicacao/` e o ZIP foram conferidos e permanecem os entregues; não regenerar por mera atualização de notas internas. Não instalar nem iniciar login/publicação em nome do usuário. Nunca liberar `*.vercel.app`.

As notas de 07/12 e anteriores abaixo são históricas. As ferramentas antigas de promoção de pagamento conferem 18 migrações e recusarão o histórico novo; para esta etapa usar `npm.cmd run seguranca:online -- simular|aplicar|conferir`. Não fazer publicação, commit ou push por inferência.

Atualizado em 07/12/2026 durante o reforço de CSP e testes de segurança. O usuário informou que GitHub Pages é somente para testes, que adquirirá domínio próprio e que as contas dos provedores já estão protegidas. Banco online permanece com 18 migrações; nenhuma alteração online de estrutura, Auth ou dados nesta etapa. O usuário já relatou pedido real e testes funcionais; isso não substitui auditoria completa.

CSP preparada no `index.html` e no servidor local; pacote Vercel atualizado com cabeçalhos. Sem scripts/estilos inline, eval ou curingas. Loopback só é liberado na resposta do servidor `--login-local`. Treze auditorias/187 indicadores e oito recusas anônimas em cada ambiente, mais recusa de JWT forjado, passaram somente por leitura. Testes de injeção/CSP no Chromium, catálogo/fotos públicas, galeria, senha/cadastro/recuperação e regressão completa de pagamento passaram localmente. Comprovantes encontraram limite de CPU do runtime local; acompanhar a evidência específica e não tratar como teste aprovado por inferência. Detalhes e limites atuais: [guia de segurança](SEGURANCA.md).

## Escopo autorizado e preferências

- Explicar todas as alterações e pendências em português simples, sem presumir conhecimento técnico. Usuário reiterou em 09/12/2026 que quer uma explicação completa ao terminar, distinguindo o que já está ativo do que só está preparado.
- Usuário autorizou avançar da versão local para o online, mantendo ou melhorando segurança.
- O próprio usuário publica e configura os painéis da Vercel/Cloudflare/Supabase, com orientação passo a passo. Não fazer commit, push, deploy ou alteração de painel por inferência.
- Primeira tentativa das duas migrações de pagamento foi bloqueada pela revisão automática por incompatibilidade com o site antigo. Resolvido publicando/conferindo primeiro a interface compatível, após confirmação do usuário. Só então as duas versões foram aplicadas. Não restaurar cancelamento sem motivo nem remover a exigência de pagamento.
- Limpeza periódica automática de comprovantes foi adiada pelo usuário. Não ativá-la por inferência.
- Evitar confirmações repetidas para trabalho reversível já autorizado. Preservar estoque, contas, histórico e visual ao implementar melhorias.
- Não enviar mensagens de WhatsApp automaticamente. A abertura da conversa não comprova envio nem contato e nunca registra pagamento.
- Não afrouxar CSP, RLS, limites do runtime, cotas de envio ou validação de arquivos para fazer testes passarem. O hostname de teste é `lua-kids.vercel.app`; um futuro domínio próprio exige nova autorização exata.

## Ambiente e arquivos

Organização de 07/12/2026: `npm.cmd run publicacao:preparar` gera a pasta separada `publicacao/` (somente `site/` como saída pública, `vercel.json`, guia e manifesto) e atualiza `deploy/Lua-Kids-vercel.zip`. O pacote é ignorado pelo Git, não recebe arquivos internos nem segredos e não publica/configura serviços. `npm.cmd run testar:publicacao` confere integridade, exclusões, detecção de credenciais e bloqueio de remoção fora da saída. Regenerar antes de cada entrega; alterações só na origem. Domínio próprio e processamento de comprovantes continuam pendentes conforme o guia. Preservar backups privados local/online e dependências/testes/migrações necessários à manutenção.

Limpeza nessa organização: 263 arquivos/51,59 MB removidos (ZIP antigo do GitHub, estágios de publicação, cópia temporária de migrações, capturas/diagnósticos e recuperações de testes já encerrados). Dois backups privados foram preservados por hash, assim como os logs usados pelo servidor ativo. Código, imagens de origem, testes, ferramentas, dependências instaladas e histórico de migrações continuam necessários. Nenhum banco foi acessado/alterado pela limpeza. [Evidência](supabase/evidencias/20261207_limpeza_arquivos.json).

Nova limpeza em 09/12/2026: removidos 87 arquivos temporários (1.702.037 bytes, aproximadamente 1,62 MB) e 13 pastas vazias em `.cache/`: capturas de tela, logs de testes encerrados, scripts/diagnósticos descartáveis, cópias de preparação de migrações já aplicadas e recuperações de testes cuja limpeza foi confirmada. Os resultados importantes continuam em `supabase/evidencias/`. Os três backups privados foram preservados por SHA-256. A comparação antes/depois confirmou os demais arquivos intactos, incluindo código, imagens, dependências, ferramentas, testes, migrações, `publicacao/` e o ZIP atual em `deploy/`; depois foram atualizados apenas este registro, o guia e a evidência da limpeza. A verificação dos 52 módulos e recursos locais passou. Nenhum banco foi acessado, serviço interrompido ou publicação alterada. [Evidência](supabase/evidencias/20261209_limpeza_arquivos.json).

Manutenção manual preparada em 09/12/2026: o usuário confirmou que todos os pedidos e contas atuais são testes e pediu SQLs para apagar esses dados e escolher novos administradores. O [guia](supabase/manutencao/LEIA-ME.md) acompanha quatro SQLs fora das migrações/publicação: consulta, exclusão dos pedidos com devolução das reservas ainda não devolvidas e reinício em LK-1, exclusão das contas com seus dados vinculados e concessão/revogação individual de ADM. Exigem remover as imagens de comprovantes pelo painel Storage; não apagam arquivos via SQL. Produtos, fotos da vitrine, configurações e regras de segurança são preservados. `atualizacoes_contas` é um aviso de atualização por conta, não histórico de pedidos; não deve ser zerado junto com pedidos, e seus registros são removidos pela FK ao excluir as contas. `node testes/verificar-manutencao-local.cjs` passou no Docker: cenários de estoque/cascatas/contas/ADM e bloqueios por arquivos/pedidos pendentes, todas as transações revertidas, dados e sequência locais anteriores conferidos intactos. [Evidência](supabase/evidencias/20261209_manutencao_teste_local.json). Nenhum acesso, exclusão, cadastro de conta ou alteração de permissão foi executado no projeto hospedado nesta preparação; os passos online ficam para execução manual pelo usuário.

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

## Pagamento, correções e cancelamento · local e online

Confirmação da loja reserva estoque e deixa pagamento pendente. Cliente combina pagamento pelo WhatsApp; administrador registra recebimento após conferir o banco. Preparação e novos avanços ficam bloqueados no frontend e no banco enquanto pendente.

- Situação, data e UUID de versão no pedido; histórico de autor/operações privado.
- RPC registrar_pagamento_pedido exige sessão durável válida, administrador ativo, pedido bloqueado, operação idempotente e versão esperada.
- Recebimento possível em confirmado/preparando/enviado/entregue para regularizar legados; nunca inferir pagamento pelo status.
- Desfazer somente confirmado e pago, antes de preparar, com motivo significativo de até 500 caracteres.
- Motivo/data da última correção visíveis à cliente somente enquanto o pedido ativo estiver pendente, conforme escolha explícita do usuário. Novo recebimento ou cancelamento limpa o snapshot público e preserva auditoria privada.
- Cancelamento exige motivo visível à cliente. Docker e online usam cancelar_pedido(p_administrador_id,p_pedido_id,p_motivo); assinatura antiga removida nos dois bancos.
- Repetição não duplica recebimento/devolução; conflito não sobrescreve outra operação.
- Cancelamento pago preserva recebimento e orienta atendimento de eventual devolução, sem devolver dinheiro automaticamente.
- Comprovante de despacho permanece separado do pagamento. Sem integração financeira ou upload de comprovante de pagamento.
- Migrações adicionais: 20261205000000 e 20261205000100.
- Guarda local: flag true injetada por servidor.mjs --login-local com catálogo real. Online: origem/projeto/CAPTCHA exatos e conferência das seis colunas novas com limit(0), sob sessão, antes da ativação. Até migrar, mantém contrato anterior; rede/permissão não permitem fallback.
- [Guia](supabase/PAGAMENTOS.md), [evidência de pagamento/motivos](supabase/evidencias/20261205_motivos_local.json).

## Contato iniciado pela cliente · local e online

Após registro bem-sucedido, inclusive recuperação de envio, abre diálogo com WhatsApp como ação principal. Continuar no site, Escape e navegação permanecem disponíveis. A cliente escolheu botão principal e lembrete, sem exigir clique para navegar.

Resumo usa código, nome, grades/tamanhos/preços históricos, total de peças, subtotal e cidade/UF. Caruaru informa entrega gratuita; outros destinos, transporte à parte. Não inclui endereço completo, telefone da cliente, observações, tokens ou links locais. Destinatário vem exclusivamente de WHATSAPP_LOJA, atualmente 5581981164812.

Pedido aguardando não é apresentado como confirmado. Pago/cancelado têm contato genérico sem convite para pagar. Clique revalida conta, rota e pedido próprio; não usa cache administrativo. Prévia administrativa segue editável/restaurável.

Dialogo abre uma vez após conclusão da navegação: não consumir a apresentação numa renderização Realtime que antecede o hashchange, pois o roteador fecharia o diálogo logo depois. Recarga/Realtime não reabrem; lembrete permanece no pedido pendente.
[Evidência](supabase/evidencias/20261205_contato_pedido_local.json).

## Online e promoção concluída

Projeto de desenvolvimento emzmtlpibcripzhzgrgx, origem autorizada https://guizinj.github.io/lua-kids/. Acesso usa celular brasileiro e senha; código para cadastro/recuperação. Turnstile real e Twilio Verify ficam nos serviços; segredos não entram no frontend.

Pelos últimos registros, catálogo/fotos, contas/pedidos, reserva/cancelamento/andamento, entregas, Realtime e comprovantes privados já estavam habilitados no desenvolvimento online. Usuário confirmou pedidos/andamento sem F5 e funcionamento dos comprovantes. Não equivale a novo teste automatizado de todos os cenários hospedados.

Pagamento, motivos públicos e diálogo destacado promovidos ao online após publicação pelo usuário e comparação dos 61 arquivos de interface. Aplicadas somente 20261205000000 e 20261205000100, totalizando 18 online/22 locais. Não copiar config.toml do Docker para a nuvem, nem executar migrações pendentes em bloco sem plano/revisão. As quatro migrações de coleta/extensões continuam separadas e adiadas.

Operação: `npm.cmd run pagamentos:online -- simular` agora não deve selecionar migrações. `-- conferir-publicacao` verifica hashes; `-- aplicar` exige essa publicação antes de qualquer aplicação. `-- conferir` audita o banco e executa teste SQL com fixtures revertidas. Backup comercial ignorado pelo Git; patrimônio comparado e preservado. Evidência `supabase/evidencias/20261205_pagamentos_online.json`; duas contas, um administrador, zero pedidos e próximo LK-1 preservados no momento da conferência. CLI remota retorna JSON com rows vazio para DO, ao contrário do texto local; leitor aceita os dois formatos, erros SQL continuam recusados pelo exit code. Navegador visitante publicado passou sem exceções (`20261205_interface_publicada.json`). Não há teste positivo autenticado do navegador hospedado desta versão ainda.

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
