# Experimentar o login local

**Apresentação comercial local em 05/12/2026:** as telas agora têm linguagem para clientes. Não mostram faixa de avaliação, contas/códigos fictícios, depoimentos de exemplo ou botão de reiniciar demonstração. Para conferir no Docker, use as contas A/B/C documentadas abaixo: entre com a senha que você já criou; cadastro/recuperação continuam aceitando somente os números locais autorizados e seus códigos fixos, sem SMS real. Essa restrição de segurança foi preservada. Não usar esses números/códigos online.

O fechamento local usa **Registrar pedido**, abre o diálogo **Combinar pagamento no WhatsApp** com resumo e subtotal, e permite **Continuar no site**. O administrador acessa `http://127.0.0.1:5173/#/painel`; o atalho Administração no rodapé só aparece para a conta autorizada. Confirme/reserve, confira o recebimento no banco e registre o pagamento antes da preparação. Mensagens têm envio manual e não registram contato/envio/pagamento ao abrir o WhatsApp. Nenhum pagamento real deve ser realizado para testar o Docker.

Essa revisão não publica o site nem aplica o pagamento manual no Supabase online. O histórico abaixo descreve etapas anteriores e pode mencionar avisos de demonstração já removidos da interface atual. [Fluxo e limites atuais](supabase/PAGAMENTOS.md).

**Após “testeado”, em 04/12/2026:** preparada também a adaptação do acesso online; não publicada. O link local e os números fictícios abaixo continuam exclusivamente no Docker. Não usar esses números/códigos na nuvem. A futura avaliação online terá sessão própria, celular brasileiro e CAPTCHA real; por enquanto a prévia comum/ZIP continua demonstrativa. [Estado e limites online](INTEGRACAO-SUPABASE.md).


**Conferência final de 04/12/2026:** cadastro/senha/recuperação local, regressão de sessão A/B, contrato simulado do widget e 51 módulos aprovados. Fixture D removida; nenhuma senha A/B redefinida. ZIP atualizado e 70 hashes conferidos; login online continua desativado. [Resultado e limites](supabase/evidencias/20261204_senha_local.json).

**Celular + senha em 04/12/2026:** abra `http://127.0.0.1:5173/#/entrar` com o Docker e `npm.cmd run loja:local` ligados. No primeiro acesso, escolha **Criar conta**, informe um dos números A/B/C abaixo, conclua o Turnstile e use seu código fixo. Só depois da confirmação escolha uma senha de teste com 10 a 64 caracteres, incluindo letras e números. Nos acessos seguintes use **celular + essa senha**; o login comum não pede código. **Esqueci minha senha** confirma o número por código e permite escolher outra senha, sem e-mail. Não use senhas pessoais nos testes.

A recarga conserva a sessão e a etapa de criação de senha, sem guardar a senha nos dados da loja. O Auth recebe a senha e guarda seu hash. O Docker exige mínimo de dez caracteres e letras/números também pela API; a interface limita 64 caracteres/72 bytes. A conta D (`+12025550104` / `445566`) é exclusiva da conferência automática e é removida ao terminar; não apaga A/B/C nem redefine suas senhas.

Turnstile usa o par oficial **de teste** no Docker (precisa de internet para carregar o widget). O segredo fictício é público/documentado e aceita tokens arbitrários no serviço de teste; isso não comprova recusa de tokens inválidos reais. A chave pública fornecida pelo usuário está no arquivo estático com `habilitada: false`, reservada a `guizinj.github.io`; a Secret key real permanece somente no Supabase. Esta etapa não habilita Auth na prévia/ZIP nem altera o Supabase online ou envia SMS reais. Não copiar `supabase/config.toml` para a nuvem.

Conferência: `npm.cmd run testar:senha-local`, `npm.cmd run testar:captcha` e `npm.cmd run testar:login-interface`. O primeiro usa fixture descartável e API/navegador reais locais; o segundo simula somente o SDK do widget para expiração/erro/callback de outra tela; a regressão A/B conserva as senhas existentes usando confirmação OTP diretamente no serviço. Os registros anteriores abaixo descrevem a evolução do projeto.

**Limpeza de comprovantes em 21/11/2026:** tarefa automática no Docker a cada 15 minutos; não depende do cliente estar conectado nem muda o pedido. Para conferir na loja, abra um comprovante já existente e confirme que continua disponível. A remoção de sobras ocorre nos bastidores. Situação técnica: `npm.cmd run limpeza:conferir-local`. [Guia e testes](supabase/LIMPEZA-COMPROVANTES.md). Nenhuma aplicação online nesta etapa.

**Realtime em 21/11/2026:** cliente acompanha mudanças de andamento/comprovante e administração recebe pedidos novos sem F5. Queda de conexão mostra aviso e o retorno refaz a consulta. Confira com cliente A em uma janela e administrador C em outra anônima, ambas no computador; altere um pedido de A pelo painel e observe a janela de A. Antes, Ctrl+F5 nas duas. Sacola preservada. [Explicação, evidência e limites locais](supabase/REALTIME.md). Nenhuma aplicação online nesta etapa.

O login usa o Auth real do Supabase no Docker. Os números e códigos abaixo são fictícios, não enviam SMS e não servem para publicação. Ficha/nome, endereço, favoritos e novos pedidos da conta usam tabelas com RLS no banco local. Sacola e rascunho continuam no navegador. Registrar um pedido é uma ação explícita; entrar na conta não cria pedido nem reserva estoque. Painel local permite consultar, confirmar/reservar, cancelar/devolver reservas e avançar preparação/envio/entrega. Comprovantes privados também foram integrados no Docker; veja a etapa de 21/11/2026 abaixo.

**Pedidos integrados em 20/11/2026:** no catálogo real local, o fechamento registra pedido/itens no banco e Meus pedidos recupera o histórico da conta. Preços, mínimo, composição e identidade são conferidos no banco. Registros demonstrativos antigos não são importados. [Entenda e confira abaixo](#pedidos-no-banco-local).

**Favoritos integrados em 19/11/2026:** corações da conta usam o banco no catálogo real local. Lista de visitante e listas antigas de teste continuam separadas, sem importação automática. Recarregar recupera a conta; sair e reiniciar a demonstração preservam seus favoritos no banco. [Percurso de conferência e evidências](supabase/FAVORITOS.md).

## Abrir

Com Docker Desktop aberto, na pasta do projeto:

```powershell
npm.cmd run banco:iniciar
```

Esse terminal mantém os serviços locais. Em outro terminal, conferir as migrações e abrir a loja:

```powershell
npm.cmd run banco:migrar
npm.cmd run loja:local
```

Abrir <http://127.0.0.1:5173/#/entrar>. Não usar `file://` nem a prévia pública para este teste. Se o banco estiver parado, o servidor de login recusa iniciar. Não é preciso fornecer senha ou chave secreta; o servidor obtém somente a URL e a chave publicável do estado local, validando loopback.

**Catálogo real local integrado em 19/11/2026:** esse comando também consulta os produtos publicados no Docker. O primeiro vestido custa R$125 por grade de cinco tamanhos; duas grades atingem dez peças/R$250. Seu detalhe tem três fotos do Storage (off/vermelho/verde). A sacola desta avaliação usa `lua-kids:prototype:v1:catalogo-local`; exemplos antigos permanecem separados. Novos pedidos da conta são salvos no banco somente após confirmar o fechamento. Nenhuma reserva de estoque é criada. [Detalhes do catálogo](supabase/CATALOGO.md).

| Conta fictícia | Celular | Código fixo |
| --- | --- | --- |
| A | `+12025550101` | `246810` |
| B | `+12025550102` | `135790` |
| C — administrador local | `+12025550103` | `112233` |

O botão de reenvio aguarda 60 segundos. O código fixo continuará igual após o reenvio. Esses códigos não comprovam entrega nem expiração de SMS real. Números diferentes são recusados pela interface de desenvolvimento. O contador é conveniência; limites de segurança precisam ser aplicados/testados no serviço responsável.

## Percurso para entender

1. Adicionar grades à sacola e tentar fechar com pelo menos 10 peças.
2. Entrar com A. A sacola permanece, e o retorno leva ao fechamento.
3. Se a conta já tiver nome, aparecerá um resumo e o celular confirmado, sem pedir para digitá-los novamente. Se faltar nome, o fechamento pede somente esse dado. Usar apenas nomes fictícios.
4. Editar o nome pelo menu da conta, recarregar e conferir a recuperação. Nome é salvo no banco local; telefone vem do Auth e não é editável no formulário do pedido.
5. Abrir **Meu endereço**, salvar dados fictícios e recarregar: o endereço volta do banco local. Ao fechar uma compra, conferir o preenchimento; usar outro destino sem marcar salvar não altera o endereço da conta. Marcar **Salvar ou atualizar este endereço na minha conta** atualiza o banco, preservando o destino de pedidos anteriores.
6. Sair pelo menu da conta. A sacola permanece. Entrar com B: nome/rascunho/endereço de A não devem ser reutilizados. Reiniciar a demonstração preserva a sessão e o endereço do banco.

No catálogo real local, o botão **Registrar pedido de teste** salva no Supabase do Docker. A sacola é esvaziada somente após o banco confirmar a gravação; alterações feitas durante o envio são preservadas. Isso ainda não é a confirmação administrativa que reserva estoque. WhatsApp exige preparar/abrir/enviar a mensagem manualmente. O painel requer conta administrativa para consultar/confirmar esses pedidos.

Para parar: encerrar o terminal da loja com Ctrl+C e executar `npm.cmd run banco:parar` para preservar os dados locais. Se o agente iniciou serviços em segundo plano, ele informará os endereços disponíveis e o estado ao terminar.

## Pedidos no banco local

Objetivo: registrar a seleção de forma confiável e recuperar o histórico pela conta, em vez de depender deste navegador. Tudo nesta etapa é teste no Docker; não foi aplicado ao Supabase online.

1. Entre com a conta A acima e adicione **duas grades do vestido**: dez vestidos, **R$250**. Uma grade do vestido e uma do Conjunto básico também servem: onze unidades, **R$305**. Cada conjunto conta uma unidade, embora contenha duas roupas.
2. Abra o fechamento. Nome e celular vêm da conta; preencha apenas o que faltar e um endereço fictício. Caruaru/PE tem entrega grátis; fora, frete a combinar, sem somá-lo como zero.
3. Clique em **Registrar pedido de teste**. O pedido deve abrir com código `LK-…` e status **Aguardando confirmação**. Ele foi gravado, mas ainda não reservou estoque nem confirmou pagamento.
4. Abra **Meus pedidos**, recarregue e confira o mesmo código. Sair e voltar à conta A, inclusive em outro navegador, recupera o registro. Não há atualização instantânea entre dispositivos; reabrir/recarregar ou retomar o foco consulta o banco.
5. Entre com B: os pedidos de A não aparecem. Um link de pedido alheio não libera acesso. Painel administrativo exige a permissão separada da conta C; A/B continuam clientes.
6. Se o envio perder a conexão, campos e sacola ficam guardados. **Conferir envio anterior**, no fechamento ou em Meus pedidos, recupera o resultado usando a mesma referência, sem criar outro pedido. Se você alterar a sacola depois do envio, a recuperação preserva essa nova seleção.

Sua participação é conferir esse percurso e os textos; não precisa editar SQL, contratar SMS ou enviar a mensagem de teste ao WhatsApp da loja. A etapa posterior de [administração e reserva local](#administração-e-reserva-no-docker) está descrita ao final deste guia.

### O que o banco faz

Migração versionada: `supabase/migrations/20261120000000_criar_pedidos_clientes.sql`. `pedidos_clientes` guarda dono, código, contato/endereço históricos, entrega, subtotal, quantidades e status. `itens_pedidos_clientes` guarda cópias de nome, tecido, cores, tamanhos, composição, foto e preço por grade. Alterar o catálogo ou a conta não reescreve essas cópias. A referência da foto é preservada, sem duplicar os bytes do arquivo; remover o arquivo do Storage pode afetar sua exibição.

Cliente tem apenas SELECT de registros próprios, protegido por concessões e RLS forçado. A única criação exposta é `registrar_pedido`, que exige sessão e identidade esperada. Nome/celular vêm do Auth/ficha, preço/composição vêm do catálogo publicado e o banco confere quantidades inteiras, disponibilidade e mínimo. Cabeçalho e itens são gravados juntos ou nada é gravado. Não há escrita direta de status/preço/reserva por cliente ou promoção por metadados.

A referência UUID do envio é única por conta. Repetir o mesmo conteúdo recupera o código anterior, mesmo com chamadas simultâneas; reutilizar a referência com outro conteúdo é recusado. O navegador guarda apenas a intenção pendente para recuperar uma resposta perdida. Essa intenção não concede acesso nem é importada como pedido real. Apagar os dados do navegador elimina essa referência; antes de refazer uma compra após dúvida, conferir o histórico da conta.

Pedidos aguardando **não disputam nem reservam estoque**. Vários podem solicitar as mesmas grades; a confirmação administrativa local reserva atomicamente e trata falta de estoque. Cancelamento local está descrito ao final deste guia; trilha das demais operações, anexos privados, limites contra criação abusiva e publicação online permanecem para etapas próprias. Cidade/UF são declaradas; não foi implementada conferência geográfica do CEP. CAPTCHA continua adiado até a ativação do Verify, conforme a decisão do usuário.

### Testes reproduzíveis

```powershell
npm.cmd run testar:pedidos-local
```

O teste exige Docker iniciado/migrado e portas 5197/9265/9266 livres. Usa as duas contas fictícias, API direta com chave pública/sessões e dois navegadores isolados. Credencial de operador local fica só em memória para preparar/restaurar os registros desta verificação. Pedidos anteriores, catálogo, fotos, perfis, endereços e favoritos são comparados antes/depois; as sequências de numeração podem avançar, deixando lacunas normais.

Em 20/11/2026 passou, saída 0: visitante/A/B, 32 solicitações inválidas recusadas sem gravação parcial, preço/composição/mínimo/entrega, metadados administrativos/JWT adulterado, repetição concorrente, histórico após mudanças nas fontes, resposta perdida, troca de conta com respostas atrasadas, armazenamento bloqueado depois da gravação, WhatsApp manual, saída e telas 390/1440px. Auditorias de pedidos/favoritos/catálogo/perfis/endereços: **17/15/14/13/13 indicadores verdadeiros**. [Evidência completa](supabase/evidencias/20261120_pedidos_locais.json). A consulta de auditoria de leitura é `supabase/verificacoes/pedidos_clientes.sql`. Falhas de rede/atrasos simulados verificam o tratamento da interface; permissões têm chamadas diretas separadas no mesmo teste.

## O que muda nos arquivos

- `js/servicos/administracao.js`: permissão consultada no banco, histórico administrativo separado da memória dos clientes e confirmação de pedido. [Percurso administrativo](#administração-e-reserva-no-docker).
- `js/servicos/autenticacao.js`: SDK oficial, confirmação, sessão, renovação, saída e leitura/gravação da ficha. A identidade é conferida com `getUser()`; o estado demonstrativo não concede identidade ou privilégios.
- `js/paginas/acesso.js`: telas por hash `#/entrar` e `#/conta`, erros, contador e edição do nome, usando componentes e estilos da loja.
- `js/configuracao-autenticacao.js`: padrão estático desativado. Somente `servidor.mjs --login-local` substitui sua resposta por valores públicos do ambiente local.
- `recursos/bibliotecas/`: distribuição oficial Supabase JS 2.119.2 e licença, fixada também no lockfile, sem CDN ou framework.
- Sessão usa chave separada `lua-kids:auth:local:v1`. Tokens não são gravados no estado demonstrativo nem em logs. SDK mantém sessão/renovação; se o armazenamento estiver indisponível, há modo em memória com aviso.
- Rascunhos/favoritos locais da conta usam espaço `auth-local:<id>`, separado dos perfis antigos. Endereço real é lido do banco; mapas antigos de endereço não são importados nem usados como alternativa.
- `js/servicos/enderecos.js`: adaptação e leitura/escrita das colunas permitidas. `autenticacao.salvarEndereco()` verifica a identidade e rejeita respostas de contas anteriores. Formulários preservam preenchimento/sacola em falhas; falha de leitura oferece nova tentativa sem encerrar a sessão.
- `js/servicos/pedidos-dados.js`: leitura paginada, adaptação das cópias históricas e chamada da função de registro. `pedidos-conta.js`: histórico em memória por sessão, recuperação de envios e proteção da sacola. `autenticacao.js` mantém SDK/sessão privados e descarta respostas de outra identidade. Páginas/eventos reutilizam as telas existentes.

Arquivos estáticos e `node servidor.mjs` mantêm a demonstração anterior sem conectar à nuvem nem tentar usar o Docker do visitante. A ativação hospedada exige etapa própria; não copiar a configuração local com códigos fixos.

## Testes e limites

`npm.cmd run testar:login-interface` usa Chrome/Edge com perfil temporário, servidor de teste na porta 5191/DevTools 9251 e `--catalogo-demo` para conservar as fixtures anteriores de autenticação. Exige banco local iniciado/migrado. Prepara nome ausente nas duas fichas fictícias e grava nomes de teste. Aguarda o intervalo real de reenvio, sem disparar SMS. Capturas ficam ignoradas pelo Git em `.cache/conta-390.png` e `.cache/conta-1440.png`. O modo padrão da loja local usa o catálogo real e tem teste próprio: `npm.cmd run testar:catalogo-interface` (HTTP 5195/DevTools 9255), aprovado incluindo login/saída, sacola e fechamento.

Regressão demonstrativa: `node testes/verificar-modulos.cjs` e `node testes/verificar-navegacao.cjs`. Isolamento RLS: `npm.cmd run testar:perfis-locais`, aguardando pelo menos 60 segundos entre testes de OTP nos mesmos números. Resultados em [INTEGRACAO-SUPABASE.md](INTEGRACAO-SUPABASE.md).

Endereços: `npm.cmd run testar:enderecos-interface` passou em 19/11/2026, incluindo primeira gravação, leitura em outro navegador, recuperação, endereço alternativo, falhas, respostas atrasadas e troca de conta. A preparação remove apenas endereços das duas contas fictícias locais e os recria pela tela. RLS e validações do banco têm teste separado: `npm.cmd run testar:enderecos-locais`. [Detalhes e evidências](supabase/ENDERECOS.md).

Entrega/expiração de SMS real, CAPTCHA, limites contra abuso, ativação/custos do Verify, recuperação de número, pedidos online, MFA administrativo e anexos privados continuam pendentes. Confirmação/reserva e cancelamento estão disponíveis somente no Docker. A saída revoga a renovação; tokens de acesso já emitidos podem continuar válidos até expirar. Emulação de navegador não substitui revisão no aparelho físico. Regras e evidências em [SEGURANCA.md](SEGURANCA.md).

## Administração e reserva no Docker

Etapa local de 20/11/2026. Objetivo: permitir ao dono consultar os pedidos e confirmar a disponibilidade, reservando as grades com validação no banco. A e B permanecem clientes. A terceira conta fictícia, C, foi preparada como administradora **somente no Docker**; nenhum acesso real do dono ou desenvolvedor foi criado online.

1. Atualize a loja com **Ctrl+F5**. Use um pedido de teste que já esteja aguardando; anote seu código e a quantidade disponível do modelo.
2. Saia da conta cliente e entre com **+12025550103**, código **112233**.
3. Abra **Administração** no rodapé ou `http://127.0.0.1:5173/#/painel`. C pode consultar pedidos das contas A/B, buscar código/nome/telefone e filtrar cliente/status. Exemplos antigos do navegador não são importados.
4. Abra o pedido e clique em **Confirmar e reservar estoque**. O diálogo permite voltar sem alterar nada. Confirmar reserva todas as grades e grava status/data/autoria. **Não confirma pagamento** nem envia WhatsApp. Repetir após dúvida de conexão recupera o resultado sem consumir estoque novamente.
5. Recarregue o pedido e confira **Confirmado**. Volte ao catálogo: a quantidade disponível diminui pelas grades reservadas. Entre na conta cliente original e confira a confirmação em Meus pedidos.
6. Ainda como cliente, tente abrir `#/painel`: deve aparecer acesso exclusivo de administrador. Sair da conta administrativa também remove o histórico do painel da tela.

Sua participação é conferir esse percurso com os pedidos fictícios locais. O cancelamento/devolução foi integrado na etapa descrita abaixo; preparar/enviar/entregar e anexar comprovantes continuam sem controles reais liberados. Confirmar um pedido de teste mantém a reserva local; reiniciar a demonstração do navegador não desfaz transações do banco.

### Permissão e transação

Migração aditiva `20261120000100_administracao_e_reserva_pedidos.sql`. A lista `privado.administradores` tem RLS forçado, nenhuma política/concessão para clientes e não está no schema exposto pela API. Operador atribui/revoga o acesso. Nenhuma pessoa é promovida pela migração; `administracao:preparar-local` prepara somente o número fictício C com destino obrigatório em loopback. Nome, metadados editáveis e controles do navegador não concedem permissão.

`consultar_acesso_administrativo()` informa apenas se a sessão atual está autorizada. As políticas de pedido/itens acrescentam leitura administrativa, mantendo isolamento entre clientes; a tela Meus pedidos continua filtrando os próprios registros, inclusive para C. Ficha/endereço/favoritos alheios não receberam novas permissões. As funções usam caminho de busca fixo, execução restrita e autorização do banco, conforme os cuidados de [funções](https://supabase.com/docs/guides/database/functions) e [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) documentados pelo Supabase.

`confirmar_pedido` exige a identidade administrativa esperada e uma permissão ativa; bloqueia o pedido e os produtos em ordem fixa. Confere todos os itens antes de reduzir disponibilidade: modelo publicado, composição igual à histórica e estoque suficiente. Preço e destino históricos são preservados. Qualquer falha desfaz a operação inteira. Pedido já confirmado retorna o mesmo resultado; não repete reserva. `confirmado_em` vem do servidor e `privado.reservas_pedidos` registra pedido/modelo/quantidade/autor/data com vínculo único por item. Cliente e administrador não alteram diretamente estoque, preço, status ou esses registros privados pela API.

Revogação no banco impede novas consultas/ações com o mesmo JWT; uma confirmação já em transação termina antes da revogação adquirir o bloqueio. A interface descarta respostas da conta anterior, limpa a lista ao sair/trocar e confere permissão ao atualizar/retomar foco. Dados legitimamente entregues antes de uma revogação não podem ser apagados remotamente do navegador. Não foi implementado Realtime entre aparelhos.

### Preparação e testes

O terceiro OTP exige reiniciar os serviços se o Docker já estava ativo com a configuração anterior, preservando dados e passando pela conferência de Firewall. Para preparar a conta e testar:

```powershell
npm.cmd run banco:migrar
npm.cmd run administracao:preparar-local
npm.cmd run testar:administracao-local
```

Teste exige portas 5198/9268 livres. API usa chave pública/sessões A/B/C; operador local prepara e remove somente fixtures próprias, comparando pedidos, estoque, perfis, endereços, favoritos, fotos e permissões anteriores. Sessões/credencial de operador ficam em memória; números/códigos são fictícios. Seis confirmações simultâneas do mesmo pedido, dois pedidos disputando a última grade, falta parcial, composição/modelo retirado, dono administrativo forjado, metadados/JWT adulterados e revogação são testados diretamente. Interface verifica login/acesso, filtros, confirmação/recarga, cliente vendo status, falhas de consulta/resposta, troca de conta e saída. [Evidência](supabase/evidencias/20261120_administracao_local.json); auditoria de leitura em `supabase/verificacoes/administracao_pedidos.sql`.

Online permanece com ficha/endereço apenas, conforme o [controle de migrações pendentes](supabase/ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026). Antes de produção: acessos individuais sob controle do dono, MFA/recuperação administrativa, HTTPS, proteção de envios/abuso e validação online. OTP fixo C e a configuração Auth local não podem ir para produção.

Referências consultadas: [OTP por celular](https://supabase.com/docs/guides/auth/phone-login), [eventos da sessão](https://supabase.com/docs/reference/javascript/auth-onauthstatechange) e [renovação automática](https://supabase.com/docs/reference/javascript/auth-startautorefresh).

Também disponível: `npm.cmd run testar:login-condicoes`. Verifica reinício da demonstração sem sair da conta e login/saída com armazenamento bloqueado. Usa servidor local já iniciado em 5173 (ou variável `ORIGEM_LOGIN_LOCAL`), Chrome isolado/DevTools 9252 e os mesmos números fictícios. Se o limite local for atingido, espera 70s e repete uma única vez; não altera limites. Em 19/11/2026, esse teste e o percurso completo de login passaram (saída 0).

## Cancelamento local e devolução

Etapa local de 20/11/2026. Objetivo: cancelar antes do envio e devolver somente as grades efetivamente reservadas, uma única vez. Cliente A/B não pode executar essa operação; C continua a conta administrativa fictícia do Docker.

1. Dê **Ctrl+F5**, entre com **+12025550103 / 112233** e abra Administração.
2. Escolha um pedido **aguardando** e anote o estoque do modelo. Clique em **Cancelar pedido**; Voltar fecha o diálogo sem alterar nada. Confirme: o pedido fica Cancelado e o estoque permanece igual.
3. Escolha um pedido **confirmado** e anote o estoque. Cancele: a quantidade de grades reservadas retorna. Exemplo: duas grades reservadas devolvem duas grades, mantendo a mesma composição.
4. Recarregue: o pedido continua Cancelado, com histórico preservado e sem botão para confirmar/cancelar novamente. Repetir uma solicitação pela API também não devolve mais estoque.
5. Entre na conta cliente original e confira Cancelado em Meus pedidos. A outra conta continua sem acesso. O pedido permanece no histórico com seus preços, itens, endereço e datas anteriores.

Se não houver pedidos para comparar, crie novos testes com A/B. Só o administrador cancela. Pedido em preparação com reserva também pode cancelar; enviado/entregue são recusados. Os controles de andamento foram acrescentados na etapa seguinte, descrita abaixo. O pagamento segue pelo atendimento manual no WhatsApp.

### O que é conferido no banco

A migração versionada `supabase/migrations/20261120000200_cancelar_pedidos_e_devolver_reservas.sql` é aditiva. Não edita migrações aplicadas nem preenche registros fictícios. Pedido ganha `cancelado_em`; cada reserva conserva sua autoria/data originais e recebe `devolvido_em`/`devolvido_por`. O registro `privado.cancelamentos_pedidos` guarda autor/data e se houve devolução, com vínculo único por pedido e sem leitura/escrita direta de clientes ou de C.

A função `cancelar_pedido` confere a identidade esperada e a permissão ativa no banco. Trava o pedido da mesma forma que a confirmação e os produtos em ordem fixa. Sem reserva, cancela sem tocar no estoque; com reserva, exige registro integral das quantidades e devolve todos os itens na mesma transação. Confirmação e cancelamento simultâneos terminam sem reserva ativa quando o cancelamento é aceito. Um pedido cancelado não pode ser reconfirmado por essa operação.

Modelo oculto ainda pode receber de volta sua reserva. Produto excluído, composição alterada, quantidade divergente, reserva ausente/já devolvida ou estouro do limite de estoque bloqueiam toda a operação, preservando o estado anterior. Esses casos exigem conferência do operador; não se recria produto, não se devolve parcialmente e não há botão de correção manual de estoque nesta etapa.

### Testes e limites

Execute `npm.cmd run testar:cancelamento-local` com o Docker iniciado/migrado. Usa as três contas fictícias, API direta com chave pública/sessões e navegador isolado nas portas 5199/9269. Credencial de operador fica somente em memória para preparar/restaurar as fixtures. Pedidos, produtos, fotos, perfis, endereços, favoritos e registros privados anteriores são comparados antes/depois; números de pedidos podem ter lacunas normais após os testes.

Passou em 20/11/2026, saída 0: visitante/A/B, identidade e metadados/JWT forjados, escrita direta negada inclusive a C, revogação, seis cancelamentos concorrentes sem/com reserva, confirmação disputando cancelamento, falhas parciais e preservação histórica. Interface conferiu diálogo/Voltar, estado sem/com reserva, recarga, cliente, mensagem manual com status, falhas antes/depois de gravar, troca de conta, filtro Cancelado e telas 390/1440px. Auditorias cancelamento/administração/pedidos/favoritos/catálogo/perfis/endereços: **16/14/17/15/14/13/13 indicadores verdadeiros**. Dados anteriores preservados e sessões encerradas. [Evidência local](supabase/evidencias/20261120_cancelamento_local.json); consulta de metadados em `supabase/verificacoes/cancelamento_pedidos.sql`. Falhas de rede/atrasos da interface são simulados; permissões e concorrência usam chamadas reais separadas. Emulação não substitui revisão em celular físico.

Nenhuma aplicação/teste online, envio de SMS, CAPTCHA ou operação de pagamento nesta etapa. [Controle das migrações ainda pendentes online](supabase/ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026). O andamento foi acrescentado na etapa abaixo; comprovantes privados, MFA/recuperação e produção continuam pendentes.

## Preparação, envio e entrega no Docker

Etapa local de 20/11/2026. Objetivo: o administrador atualiza o andamento, e o cliente consulta o status e as datas do seu próprio pedido. O banco exige **aguardando → confirmado → preparando → enviado → entregue**. Cancelamento é permitido antes do envio, pelas regras da etapa anterior. Não existe botão para voltar etapas ou reabrir um pedido cancelado/entregue.

### Sua participação

1. Dê **Ctrl+F5** na loja. Se todos os pedidos estiverem cancelados, entre com A (**+12025550101 / 246810**) ou B (**+12025550102 / 135790**) e crie um novo pedido fictício com pelo menos dez unidades em grades completas.
2. Entre com C (**+12025550103 / 112233**), abra **Administração** no rodapé e escolha esse pedido. Confirme e reserve se ainda estiver aguardando. Anote a quantidade disponível nos cards do catálogo.
3. Abra o pedido e clique em **Marcar em preparação**. Voltar fecha o diálogo sem gravar; confirmar registra a etapa. O estoque continua com a mesma quantidade após a reserva inicial.
4. Clique em **Marcar como enviado** somente para simular que o despacho foi feito. O diálogo avisa que o cancelamento pelo painel ficará bloqueado. Depois, clique em **Marcar como entregue** para simular a entrega concluída.
5. Recarregue a página: status e cinco eventos do histórico permanecem. Pedido entregue não oferece próximo avanço nem cancelamento.
6. Saia de C e entre na conta cliente original: consulte o mesmo histórico em **Meus pedidos**. A outra conta cliente continua sem acesso. O cliente não recebe os botões administrativos.

São testes locais: não há SMS, cobrança, envio ao WhatsApp ou despacho real. Pagamento e transporte continuam combinados pelo atendimento. Anexos privados terão etapa própria; a exigência de comprovante para marcar envio ainda precisa ser definida com o dono. Não foi introduzida essa exigência neste passo.

### O que acontece no banco

Migração aditiva `supabase/migrations/20261120000300_avancar_andamento_pedidos.sql`, sem editar versões aplicadas. As três datas novas pertencem ao histórico do pedido; preços, itens, nome, contato e endereço históricos permanecem iguais. `privado.andamentos_pedidos` guarda autor, etapa anterior, nova etapa e data do servidor, com um registro por etapa/pedido e sem acesso direto de clientes ou do administrador pela API.

`avancar_pedido` exige identidade esperada e permissão administrativa ativa no banco. Usa a mesma trava de confirmar/cancelar, valida reserva integral ainda não devolvida e confere os eventos anteriores. Pular etapas, voltar, avançar cancelado ou usar reserva/histórico inconsistentes é recusado sem gravação parcial. Repetir a etapa atual recupera sua data original; se outra pessoa já avançou além dela, a tentativa antiga é recusada e pede atualização. Avançar não desconta novamente, devolve estoque ou confirma pagamento. Enviado/entregue mantêm a reserva contabilizada e não cancelam por essa operação.

Respostas antigas após troca de conta são descartadas. Uma falha de conexão pode ocorrer depois de o banco gravar; a interface tenta reler e orienta conferir o pedido. A repetição não cria outro evento. Abas da mesma origem recebem aviso; outro navegador consulta ao retomar foco ou recarregar. **Atualização contínua entre aparelhos por Realtime permanece pendente.**

### Teste reproduzível

`npm.cmd run testar:andamento-local` executa chamadas diretas pela API com visitante e sessões A/B/C, usando chave pública. Prepara produtos/pedidos/foto fictícios e restaura os dados anteriores. Credencial de operador fica só na memória da ferramenta de teste; não vai ao frontend ou ao relatório. Números de pedido podem apresentar lacunas normais após os testes.

A interface usa servidor de teste 5201 e navegadores isolados 9270/9271. Falhas/atrasos simulados verificam a experiência; permissões, sequência, datas, autoria e concorrência são verificadas separadamente por chamadas reais. Auditoria de metadados: `supabase/verificacoes/andamento_pedidos.sql`. A aplicação online desta décima migração segue pendente no controle.

**Resultado em 20/11/2026: aprovado, saída 0.** Foram 158 chamadas diretas: acesso negado a visitante/A/B e identidade/metadados/JWT forjados, escrita direta negada inclusive a C, revogação, sequência, seis chamadas por etapa, seis disputas avanço/cancelamento, reserva/histórico inconsistentes e preservação das cópias históricas. Interface conferiu diálogo/Voltar, sequência completa, cliente/recarga/mensagem manual, falhas antes/depois da gravação, leitura anterior atrasada, troca C→A, outro navegador ao retomar foco, avisos entre abas, filtros e saída. Confirmação/reserva e cancelamento/devolução pela interface passaram na mesma rodada. Oito auditorias retornaram **16/16/14/17/15/14/13/13 indicadores verdadeiros**; dados anteriores preservados, fixtures/foto removidas e sessões encerradas. Módulos (44) e navegação demonstrativa aprovados. Seis capturas revisadas, incluindo detalhes cliente/administrador em 390/1440px e diálogo de envio no celular. [Evidência com versões, hashes, chamadas e limites](supabase/evidencias/20261120_andamento_local.json). Nenhuma aplicação online ou verificação de produção.

Referências consultadas para funções com permissões restritas e RLS: [funções do banco](https://supabase.com/docs/guides/database/functions), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Comprovantes privados de despacho · 21/11/2026

C pode anexar, substituir ou remover uma foto de despacho de pedido confirmado/em preparação/enviado/entregue. Cliente consulta apenas a do próprio pedido, sem controles administrativos. Formatos JPG/PNG/WebP até 1 MB, conferidos e regravados no servidor. Status, estoque e pagamento não mudam; comprovante não é obrigatório para avançar o envio.

[Guia com passos de conferência, arquitetura e limites](supabase/COMPROVANTES.md). `npm.cmd run testar:comprovantes-local` passou, saída 0, com 149 chamadas diretas, nove auditorias verdadeiras, interface e dados anteriores preservados. [Evidência](supabase/evidencias/20261121_comprovantes_locais.json). Módulos/navegação demonstrativa passaram e capturas 390/1440px foram revisadas. Prévia local 5173 ativa com revisão `20261121-1`; use Ctrl+F5. Nada aplicado online.

Coleta após operações está implementada; agendamento, recuperação prolongada, Realtime, MFA/HTTPS e produção continuam pendentes. Não usar arquivos reais de clientes. Antes de nova etapa, usuário confere anexar/consultar/substituir/remover na loja.
