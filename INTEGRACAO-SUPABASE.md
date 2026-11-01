# Lua Kids · integração com Supabase

Preparação iniciada em 30/10/2026. A configuração pública do projeto de desenvolvimento foi registrada e uma consulta direta às configurações públicas do Auth passou. A aplicação ainda não usa autenticação ou persistência Supabase; nenhuma migração foi aplicada. As regras e os critérios de evidência de [SEGURANCA.md](SEGURANCA.md) continuam valendo.

## Decisões e limites

- Clientes entram com celular e código por SMS, sem senha e sem e-mail.
- Provedor de SMS, contratação e custos ainda precisam ser alinhados com o dono.
- Contas de infraestrutura devem ficar preferencialmente sob controle do dono, com acesso individual do desenvolvedor por convite.
- Preservar visual, navegação por hash e JavaScript modular com nomes/comentários em português.
- Preservar a sacola durante solicitação, confirmação, reenvio, restauração de sessão e saída. A identidade real vem do Supabase Auth, nunca da seleção de perfis locais.
- No fechamento, recuperar nome do perfil real e telefone confirmado da autenticação; mostrar resumo e solicitar somente dados faltantes. Trocar o telefone exige nova verificação. O fluxo de recuperação por perda do número ainda precisa ser definido.
- Não enviar clientes, pedidos, endereços, favoritos ou anexos demonstrativos para o banco real. A sacola com produtos fictícios também não pode virar pedido real.
- Pagamento continua pelo WhatsApp; cadastro de produtos e edição manual de estoque no painel ficam para depois. Demais regras comerciais permanecem em [CONTEXTO-PROJETO.md](CONTEXTO-PROJETO.md).

## Inspeção do código

| Ponto | Situação atual e consequência para a integração |
| --- | --- |
| `js/configuracao.js` | Contém URL e chave publicável do Supabase de desenvolvimento. O registro da configuração ainda não inicia sessão ou chamadas do navegador ao Supabase. |
| `js/servicos/contas.js` | Organiza perfis fictícios e seus dados locais. Não deve fornecer a identidade ou os privilégios de uma sessão real. |
| `js/servicos/armazenamento.js` | Guarda o estado demonstrativo em `lua-kids:prototype:v1`. A sacola pode ser preservada sem importar os registros de clientes. |
| `js/paginas/fechamento.js` | Preenche dados pelo rascunho/perfil local; precisará usar a conta autenticada e pedir apenas o que faltar. |
| `js/servicos/pedidos.js` | Identifica cliente por telefone digitado e cria pedidos locais. Esse mecanismo não serve para atribuir propriedade no banco. |
| `js/aplicacao.js` e `js/eventos.js` | Controlam rotas e saída demonstrativa. Precisarão acompanhar restauração, expiração, renovação e encerramento da sessão real. |
| `js/paginas/pedidos.js` e `js/paginas/painel.js` | Filtram/apresentam dados locais. A autorização futura será aplicada no banco/API, inclusive em acessos que ignoram essas telas. |

Há alterações anteriores ainda não commitadas nesta pasta. A inspeção inicial preservou HTML, CSS e JavaScript. O passo seguinte acrescentou somente a configuração pública em `js/configuracao.js`, um comando de verificação da conexão e documentação, preservando o visual e os fluxos demonstrativos.

## Etapa 1 · preparar a conta e o projeto de desenvolvimento

**Objetivo:** ter um ambiente separado para aprender e testar sem dados de clientes ou envios reais de SMS.

**Motivo:** a titularidade precisa estar clara antes de criar dependências da loja. As permissões e os custos serão configurados e testados nesse ambiente antes da produção.

**Participação do dono e do desenvolvedor:**

1. O dono acessa o [painel do Supabase](https://supabase.com/dashboard), cria sua conta individual e ativa autenticação de dois fatores. O desenvolvedor usa sua própria conta. O acesso às ferramentas de infraestrutura é separado do login dos clientes da loja.
2. O dono cria uma organização para a Lua Kids e convida o desenvolvedor. Mantém o papel de proprietário (`Owner`); escolhem o menor acesso que permita o trabalho. Configurar Auth pode exigir permissões superiores às de `Developer`, que não altera configurações do projeto. Não compartilhar a conta do dono. [Papéis do Supabase](https://supabase.com/docs/guides/platform/access-control).
3. Criam um projeto chamado `lua-kids-desenvolvimento`, conferindo plano e eventuais cobranças antes de concluir. Guardam a senha do banco em um gerenciador de senhas. Não colocar senhas no código, chat ou documentos.
4. Não importar os exemplos locais e não contratar/ativar SMS nesta etapa. A criação do ambiente de produção fica para uma etapa posterior, separada deste projeto.
5. Anotar para a integração somente a URL do projeto e a chave **publicável**, identificada por `sb_publishable_`. Chaves secretas, `service_role`, senha do banco e tokens de gerenciamento não entram no frontend. A chave publicável depende das permissões do banco e não substitui a sessão do usuário. [Chaves de API](https://supabase.com/docs/guides/getting-started/api-keys).

**Teste de conclusão:** dono e desenvolvedor conseguem entrar com contas distintas; o dono confirma a titularidade da organização; o projeto de desenvolvimento está identificado e sem registros de negócio importados. Registrar apenas o resultado, sem credenciais. Esta conferência não verifica RLS, login dos clientes ou proteção contra abuso.

**Situação:** o usuário informou que criou uma conta e um projeto, com nome escolhido por ele, para desenvolvimento. O identificador do projeto é `emzmtlpibcripzhzgrgx`; a URL é `https://emzmtlpibcripzhzgrgx.supabase.co`. URL e chave publicável estão registradas em `js/configuracao.js`, com resposta HTTP 200 na consulta pública do Auth. A API informou telefone desativado. Titularidade do dono, MFA, convites, região e opções de segurança não foram auditados por API; a configuração da tela de criação foi relatada pelo usuário. Nenhum SMS enviado ou dado demonstrativo importado por este trabalho.

## Dependência para começar a testar telefone

Segundo a [documentação de testes do Supabase](https://supabase.com/docs/guides/auth/testing-auth-flows#test-phone-sign-in-with-test-numbers), o ambiente hospedado exige habilitar Phone e configurar um provedor de SMS mesmo quando se usam números de teste. Esses números usam códigos fixos e não recebem SMS. Portanto, ainda não prometer login hospedado funcionando sem a configuração do provedor nem preencher credenciais inventadas para contornar essa exigência.

Depois da etapa 1, alinhar o provedor com o dono ou avaliar uma instalação local de desenvolvimento conforme os requisitos da CLI. Não pressupor que o computador já tenha essa infraestrutura. A escolha e os custos precisam ficar claros antes de habilitar envios reais.

Os números de teste deverão ser exclusivos do desenvolvimento, com prazo de expiração. Não usar números de clientes reais. Remover os números e códigos de teste antes da publicação e conferir que configurações de desenvolvimento não os recriam em produção. O teste com código fixo verifica autenticação e integração; a entrega real do SMS exige uma verificação posterior com o provedor.

## Próximas etapas pequenas

| Etapa | Objetivo e motivo | Participação do usuário | Testes previstos |
| --- | --- | --- | --- |
| 2 · ambiente de autenticação | Definir provedor/custos e preparar números de teste, CAPTCHA e limites para desenvolver sem envios indiscriminados. | Configurar contas próprias de SMS/CAPTCHA, guardar segredos nos serviços e alinhar orçamento. | Requisições diretas sem CAPTCHA, código incorreto/expirado e limites; confirmar ausência de SMS nos testes. |
| 3 · perfil e permissões | Criar migração SQL versionada para perfil ligado ao usuário autenticado, com RLS e concessões mínimas. O telefone confirmado vem do Auth; papel administrativo não pode ser atribuído pelo cliente. | Aplicar em desenvolvimento pelo procedimento que explicaremos e acompanhar os resultados. | Visitante, clientes A/B e administrador; consultar/alterar identificadores e tentar autopromoção diretamente pela API. |
| 4 · login e sessão | Integrar celular, confirmação, reenvio, restauração/renovação, expiração e saída com a interface existente. | Testar dois clientes fictícios e acompanhar o fluxo no celular. | Código válido/inválido, falhas de rede, recarregamento, troca de conta, saída e preservação da sacola; definir e testar o alcance da revogação de sessão. |
| 5 · fechamento | Recuperar conta real e pedir só dados faltantes, preservando rascunho sem misturar clientes. | Avaliar resumo de comprador e dados pedidos. | Retorno ao fechamento após login, nome ausente, telefone confirmado e isolamento de rascunhos. Pedidos continuam demonstrativos até a persistência real estar pronta. |
| 6 · pedidos, administração e anexos | Versionar regras confiáveis no banco/servidor, separar acesso administrativo e usar armazenamento privado. | Definir contas administrativas e pendências comerciais antes da implementação correspondente. | API direta, preços/mínimo/frete adulterados, concorrência, transições, cancelamento, arquivos privados e sincronização entre aparelhos com recuperação após reconexão. |
| 7 · homologação | Conferir operação com o provedor e retirar todos os acessos de teste antes da produção. | Alinhar gastos, atendimento por perda do número e avaliar aparelhos reais. | Entrega real de SMS, remoção de códigos fixos, isolamento completo, monitoramento e verificações essenciais de SEGURANCA.md. |

CAPTCHA e limites devem ser aplicados no Supabase e no provedor, conforme as capacidades de cada serviço. O contador no botão de reenvio não impede chamadas diretas. Antes de liberar SMS real, configurar restrições de destinos conforme a operação aprovada, alertas de consumo, limites/bloqueios disponíveis e responsável pelo acompanhamento; não tratar alertas como garantia de teto de gasto. Referências: [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) e [limites do Auth](https://supabase.com/docs/guides/auth/rate-limits).

Cada etapa deverá registrar objetivo, alterações, participação, testes, resultado e pendências. Migrações do banco ficarão em `supabase/migrations/`, sem importar exemplos locais. Mudanças feitas no painel de Auth/provedor também precisam de registro reproduzível sem segredos; SQL sozinho não configura esses serviços.

## Evidências da preparação

Em 30/10/2026, a inspeção identificou o estado demonstrativo e os pontos de integração acima. Ambiente: Windows, Node.js v24.11.1 e Chromium headless com perfil temporário, usando a árvore de trabalho local com alterações anteriores preservadas. Migração Supabase: nenhuma.

| Comando | Resultado esperado e observado |
| --- | --- |
| `node testes/verificar-modulos.cjs` | Passou, saída 0: sintaxe/recursos, compatibilidade local, preservação da sacola e dados na saída demonstrativa, regras comerciais e descarte de operações locais incompletas. |
| `node testes/verificar-navegacao.cjs` | Passou, saída 0: navegação, fechamento, reserva/cancelamento, anexos locais, isolamento demonstrativo, atualização entre abas, saída demonstrativa, armazenamento bloqueado e abertura direta por arquivo. Sem erros de JavaScript ou recursos ausentes; telas e diálogos conferidos nas larguras exercitadas pelo teste. |

Esses resultados são uma referência funcional anterior à integração. Na inspeção inicial não houve chamadas à API Supabase. Todos os controles de produção de SEGURANCA.md continuam pendentes; emulação de navegador não substitui a avaliação em aparelho físico.

### Configuração pública e primeira chamada à API · 30/10/2026

- **Objetivo e motivo:** registrar o projeto de desenvolvimento e validar o endereço/chave antes da integração de login, sem ativar SMS ou misturar a demonstração com dados reais.
- **Participação:** o usuário criou o projeto e forneceu somente a URL e a chave publicável. Não foram solicitados senha do banco ou segredos.
- **Ambiente e versão:** projeto de desenvolvimento `emzmtlpibcripzhzgrgx`; Windows/Node.js v24.11.1; árvore de trabalho baseada no commit `6b84199`, com alterações anteriores preservadas. Migração: nenhuma.
- **Comando reproduzível:** `node testes/verificar-conexao-supabase.cjs`. Faz somente `GET /auth/v1/settings`, usando a chave publicável do arquivo de configuração. Não cria sessão, usuários ou pedidos e não envia SMS.
- **Resultado esperado/observado:** HTTP 200 e campo booleano `external.phone`; passou, saída 0. O telefone estava desativado (`false`). A primeira tentativa no ambiente restrito falhou por conexão; a repetição autorizada com acesso à rede passou.
- **Regressão:** `node testes/verificar-modulos.cjs` repetido após a alteração de configuração; passou, saída 0. HTML/CSS, rotas e fluxos não foram alterados; não houve necessidade de repetir a navegação completa já executada na inspeção.
- **Limites da evidência:** confirma somente a consulta pública de configurações do Auth. Não verifica RLS, isolamento de clientes, sessão, entrega de SMS, CAPTCHA ou limites. Nenhum controle de produção foi promovido a verificado.
- **Próximo passo:** inspecionar `Authentication > Sign In / Providers > Phone` com o usuário, antes de habilitar telefone ou configurar provedor. Escolha, contratação e custos de SMS continuam pendentes.

### Limitação do teste Twilio · 30/10/2026

- O usuário criou uma conta Twilio em teste limitado e informou ter copiado Account SID/Auth Token diretamente para o formulário Phone do Supabase. Esses dados secretos não foram recebidos ou gravados no projeto. Foi orientado a manter Phone desativado e não salvar ainda; essa configuração não foi auditada por API após o preenchimento.
- Na captura da tela `Communications > Messaging > Services`, a conta exibe somente **Upgrade** e informa que criar/gerenciar um Messaging Service exige upgrade. Isso impede seguir o procedimento de Twilio comum sugerido nesta conta de teste. A orientação anterior de criar o serviço no trial não tinha confirmado essa restrição e foi corrigida.
- Não realizar upgrade, comprar número, inventar SID ou usar chamadas de API para contornar a restrição. Provedor e gastos de produção continuam sem decisão. O teste de Twilio Verify tem regras próprias; a existência desse trial não comprova compatibilidade com o login Supabase. [Regras do trial Verify](https://www.twilio.com/docs/usage/trials/try-out-verify).
- Alternativa recomendada para continuar sem contratar SMS: preparar Supabase local para testar Auth com números/códigos fixos de desenvolvimento, preservando o projeto hospedado. A entrega real de SMS e as configurações de produção precisarão de testes separados. Referências: [ambiente local](https://supabase.com/docs/guides/local-development/cli/getting-started) e [códigos de teste locais](https://supabase.com/docs/guides/local-development/cli/config#auth.sms.test_otp).
- Inspeção somente de leitura: `Get-Command` encontrou Docker e WSL; Supabase CLI não foi encontrada no PATH. `docker info --format '{{.ServerVersion}}'` não conseguiu conectar ao engine e também informou restrição de leitura da configuração Docker neste ambiente. Isso não comprova uma instalação Docker funcional. Não foi feita instalação, inicialização ou alteração de configuração.
- Próximo passo recomendado ao usuário: abrir Docker Desktop e aguardar o engine iniciar. Depois conferir a conexão e preparar a CLI/configuração local em uma etapa própria. Nenhuma configuração local foi aplicada e nenhum controle de segurança foi promovido a verificado.
