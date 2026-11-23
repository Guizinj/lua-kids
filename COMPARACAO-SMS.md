# Lua Kids · comparação de custos do login por SMS

Pesquisa em **19/11/2026**, para avaliação do desenvolvedor e do dono. Nenhum serviço contratado, conta criada, SMS enviado ou configuração online alterada nesta etapa. Não há orçamento nem volume mensal definidos.

## Para decidir

**Recomendação técnica: considerar Twilio Verify para o primeiro piloto**, se o dono aprovar o custo adicional. É específico para códigos de acesso; o Supabase o recomenda para esse uso. Twilio comum e Vonage SMS também têm integração disponível. Isso confirma compatibilidade documentada, não entrega testada à nossa conta. [Supabase: provedores e Twilio Verify](https://supabase.com/docs/guides/auth/phone-login?showSmsProvider=Twilio).

O Verify inclui geração de códigos e Fraud Guard, proteção contra disparos fraudulentos. O remetente padrão é gerenciado pelo serviço; número dedicado é opcional. Ainda precisamos configurar CAPTCHA, limites, destinos e monitoramento. [Preço e recursos do Verify](https://www.twilio.com/en-us/verify/pricing).

**Se a prioridade for gastar menos**, avaliar Twilio comum e Vonage após confirmar remetente, condições da conta e entrega. Nos volumes simulados, o aluguel de um remetente pode mudar a comparação: não basta comparar o preço unitário.

## 1. O que cada serviço cobra

| Serviço | Mensagem ao Brasil, com uma parte | Confirmação correta do código | Mensalidade e itens separados |
| --- | --- | --- | --- |
| Twilio comum · Programmable Messaging | **US$ 0,0599 por segmento** | Sem tarifa separada de Verify neste modelo; o Supabase gera/confere o código | Remetente separado. A página brasileira apresenta número internacional a partir de **US$ 1,15/mês**; disponibilidade e capacidade precisam ser confirmadas. |
| Twilio Verify · SMS | Canal SMS internacional usado na simulação: **US$ 0,0599 por envio de uma parte** | **US$ 0,05 por verificação bem-sucedida**, além do canal | Modelo por uso, sem número dedicado adicionado à simulação; opcionais/contratos à parte. |
| Vonage · SMS API | **€ 0,0578 por mensagem de uma parte** | Sem tarifa de Vonage Verify neste modelo; o Supabase gera/confere o código | Não foi somado aluguel ou plano fixo; confirmar condições de conta/remetente antes de tratar o valor como total. |

Fontes: [Twilio SMS Brasil](https://www.twilio.com/en-us/sms/pricing/br), [Verify e link para preços internacionais de SMS](https://www.twilio.com/en-us/verify/pricing), [planilha oficial Vonage](https://dashboard.vonage.com/download_pricing), disponibilizada na [página de preços](https://www.vonage.com/communications-apis/sms/pricing/). Na planilha baixada: tabela SMS, linha 30, BR/Brazil, prefixo 55, EUR 0,0578, vigência informada em 20/04/2026 01:00 UTC. Valores públicos, sujeitos a revisão e condições da conta.

**Vonage aqui significa SMS API, não o produto Vonage Verify.** São ofertas diferentes; não trocar a tabela de uma pela outra. O preço americano de SMS também não se aplica aos clientes brasileiros.

No Twilio Verify, geração/validade do código e conteúdo da mensagem são controlados no serviço Verify; não assumir que os campos correspondentes do Supabase controlem esse provedor. [Configuração da integração](https://supabase.com/docs/guides/auth/phone-login?showSmsProvider=Twilio).

## 2. Cenários mensais, já incluindo reenvios

Premissas: 100, 500 ou 1.000 solicitações que resultem em envios cobrados; um segmento por envio; somente Brasil. Reenvios já estão dentro dessas quantidades, sem contá-los outra vez. Sem descontos, créditos promocionais ou serviços opcionais. No Verify, a coluna usa **V = N confirmações bem-sucedidas**, hipótese conservadora para a taxa de confirmação; com reenvios/tentativas não concluídas, V pode ser menor. Isso não é um teto de cobrança.

| Solicitações/envios por mês | Twilio comum · somente mensagens | Twilio Verify · mensagens + V=N confirmações | Vonage · somente mensagens |
| ---: | ---: | ---: | ---: |
| 100 | US$ 5,99 ≈ **R$ 34,80** | US$ 10,99 ≈ **R$ 63,85** | € 5,78 ≈ **R$ 36,83** |
| 500 | US$ 29,95 ≈ **R$ 174,02** | US$ 54,95 ≈ **R$ 319,27** | € 28,90 ≈ **R$ 184,15** |
| 1.000 | US$ 59,90 ≈ **R$ 348,03** | US$ 109,90 ≈ **R$ 638,54** | € 57,80 ≈ **R$ 368,30** |

Fórmulas reproduzíveis, antes dos adicionais:

- Twilio comum: `N × US$ 0,0599`.
- Verify: `N × US$ 0,0599 + V × US$ 0,05`. Confirmações incorretas/incompletas não geram essa taxa de sucesso no fluxo padrão; os envios ainda podem ser cobrados. [Regra de cobrança Verify](https://www.twilio.com/en-us/verify/pricing).
- Vonage: `N × € 0,0578`.

**Exemplo de remetente para Twilio comum:** somando US$ 1,15/mês, os cenários seriam US$ 7,14 / 31,10 / 61,05, aproximadamente **R$ 41,48 / 180,70 / 354,71**. É um exemplo condicionado a conseguir um número adequado nesse preço, não uma oferta garantida. A tabela principal deixa esse item separado. [Número internacional e tarifa](https://www.twilio.com/en-us/sms/pricing/br).

**Câmbio apenas indicativo:** PTAX de venda, fechamento de **18/11/2026**, último dia completo anterior à pesquisa: US$ 1 = **R$ 5,8102**; € 1 = **R$ 6,3720**. Consulta direta ao [serviço público de câmbio do Banco Central](https://dadosabertos.bcb.gov.br/pt_BR/dataset/taxas-de-cambio-todos-os-boletins-diarios), recurso `CotacaoMoedaDia`, moedas USD/EUR e data `11-18-2026`. Não usar como cotação de cartão ou promessa de fatura. Câmbio da cobrança, spread e tributos podem alterar o total. Os dados e contas estão em [pesquisas/sms-2026-11-19.json](pesquisas/sms-2026-11-19.json).

Solicitações não equivalem a clientes ou visitas: quem continua com a sessão válida não precisa receber um código a cada acesso. O uso real deverá ser medido.

## 3. Adicionais e condições que precisam entrar no orçamento

- **Remetente:** para SMS automático no Brasil, a Twilio documenta uso de número global compatível; número brasileiro de longa numeração é restrito a P2P. Não comprar um número brasileiro apenas por parecer mais apropriado. O remetente internacional pode ser substituído na entrega. [Diretrizes Twilio Brasil](https://www.twilio.com/en-us/guidelines/br/sms).
- **Vonage:** a rota brasileira pode substituir o identificador por número curto; número virtual longo não é a solução para A2P. Confirmar o remetente aceito pela integração e os encargos com o fornecedor. [Restrições brasileiras Vonage](https://api.support.vonage.com/hc/en-us/articles/204017263-Brazil-SMS-Features-and-Restrictions).
- **Mensagem longa:** mais partes aumentam o custo. O piloto precisa conferir a contagem real do texto final, inclusive no trial. [Segmentação Vonage](https://developer.vonage.com/en/messaging/sms/guides/concatenation-and-encoding).
- **Twilio comum:** a página lista taxa de processamento de US$ 0,001 para mensagens com status Failed e proteção opcional contra SMS pumping a US$ 0,025 por mensagem. Não estão incluídas na tabela; conferir aplicabilidade e plano antes de ativar. [Taxas e opcionais](https://www.twilio.com/en-us/sms/pricing/br). O Messaging Service em si é um recurso gratuito, embora o trial possa restringir sua criação. [Descrição do recurso](https://help.twilio.com/articles/223181308).
- **Outros custos:** operadoras, eventuais cadastros/remetentes, recarga inicial, tributos, infraestrutura Supabase, hospedagem e domínio não foram somados. Não assumir que saldo mínimo de recarga seja mensalidade, nem que promoção substitua orçamento recorrente. Só fechar orçamento após confirmar condições da conta.

## 4. Testes gratuitos: o que dá para prometer

| Serviço | Oferta/restrições documentadas | Situação da Lua Kids |
| --- | --- | --- |
| Twilio comum | Trial de 30 dias; 100 SMS; até cinco destinatários verificados, país de cadastro e modelos predefinidos. | Na tela apresentada pelo usuário, criar Messaging Service exigia upgrade. Isso impede prometer integração gratuita por essa rota; não foi contornado. |
| Twilio Verify | Trial informa 40 verificações; SMS também consome as unidades de mensagens. Mesmas restrições gerais de destinatários/país/prazo. | Há um caminho próprio de serviço Verify. A disponibilidade na conta existente e a integração com Supabase precisam ser conferidas antes de prometer um piloto gratuito. |
| Vonage SMS | Crédito inicial de € 2; até cinco números verificados; mensagens de demonstração recebem identificação extra. Sair do trial exige adicionar saldo. | Nenhuma conta Vonage foi criada ou acessada. Não atribuir saldo ou condições a uma conta ainda inexistente. |

Fontes: [trial Twilio](https://www.twilio.com/docs/usage/trials), [passos do trial Verify](https://www.twilio.com/docs/usage/trials/try-out-verify), [crédito de teste Vonage](https://api.support.vonage.com/hc/en-us/articles/204014853-How-do-I-add-test-numbers-during-my-Vonage-API-trial), [restrições Vonage](https://api.support.vonage.com/hc/en-us/articles/212107987-How-can-I-get-full-account-features-enabled). Créditos são temporários, não franquias mensais de produção. Condições públicas não confirmam a elegibilidade da conta do usuário.

O Docker continua sendo o ambiente sem envio real. O trial não substitui teste de entrega: para homologação, ainda será necessário receber SMS em aparelhos nossos e conferir código inválido/expirado e reenvios.

## 5. Decisão e próximo passo

Minha recomendação é **Verify para facilitar o piloto e aproveitar as proteções próprias de OTP**, sujeito à aprovação do custo. **Twilio comum** é alternativa com menor custo-base de confirmação, exigindo orçamento do remetente/proteções. **Vonage** merece considerar uma cotação completa: o valor em euros e o remetente precisam entrar na comparação; não foi demonstrado vencedor de custo total entre as duas rotas de SMS comum.

O dono e o desenvolvedor precisam escolher o produto, um orçamento inicial e quem acompanha consumo/recebe alertas. Contas devem ficar preferencialmente sob controle do dono, com acessos individuais. Ainda não há autorização para contratar ou recarregar.

Só depois: planejar o piloto online, aplicar a migração já testada sem registros fictícios, configurar provedor/CAPTCHA/limites/destinos e verificar pela interface e API. Alertas não garantem bloqueio de gastos. Nenhum controle de segurança foi promovido a verificado por esta pesquisa. Pedidos oficiais, painel e anexos privados continuam fora desta entrega.
