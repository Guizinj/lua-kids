# Endereço salvo do cliente · interface local e banco online preparado

## Objetivo e estado

**Interface integrada e testada somente no Docker em 19/11/2026:** Meu endereço consulta e salva em `enderecos_clientes` com a sessão do cliente. O fechamento recupera o endereço e só o atualiza quando a opção de salvar está marcada. Dados da demonstração não são importados. [Evidência da interface](evidencias/20261119_enderecos_interface_local.json).

**Banco online preparado após autorização explícita do usuário:** a mesma migração de endereços foi aplicada no projeto de desenvolvimento `emzmtlpibcripzhzgrgx`. Tabela vazia, histórico com duas versões, auditorias de endereços/perfis com 13 indicadores `true` cada e recusa de leitura anônima por API (401/42501) conferidos. Nenhum endereço fictício ou configuração de Auth importado. Telefone permanece desativado. [Evidência online](evidencias/20261119_enderecos_online.json). Interface, login e testes autenticados A/B online continuam pendentes; os resultados locais não os substituem.

O usuário autorizou adiantar o endereço salvo enquanto o upgrade da Twilio aguarda o proprietário. A migração `20261119000100_criar_enderecos_clientes.sql` foi primeiro aplicada e testada no Docker e depois aplicada online por autorização explícita, em 19/11/2026. A autorização posterior para continuar levou à integração local da tela e do fechamento, sem nova migração ou acesso ao projeto online nessa etapa.

No modo autenticado local, `js/servicos/enderecos.js` adapta os campos do formulário ao banco; `autenticacao.js` fornece a identidade confirmada, recupera o endereço junto da sessão e protege contra respostas de uma conta anterior. A gravação atualiza as sete colunas permitidas e, quando não existe linha, insere com o ID confirmado. Não usa `upsert`, que tentaria atualizar a coluna protegida do proprietário. Complemento vazio vira `null`; CEP perde o hífen. A demonstração estática conserva `LuaKids.contas.salvarEndereco` e seu armazenamento no navegador.

O fechamento prefere o rascunho da própria conta e completa campos ausentes com o endereço do banco. Nome/telefone vêm do perfil/Auth. A marcação `saveAddress` salva no banco somente quando selecionada; falha impede concluir o pedido e mantém a sacola e os campos. Pedidos continuam demonstrativos e guardam cópia do destino, sem alteração retroativa. Edição em Meu endereço não importa mapas antigos e atualiza o próximo preenchimento dessa conta.

## Tabela criada localmente e no desenvolvimento online: `public.enderecos_clientes`

Um endereço por identidade do Auth, preservando a regra atual de endereço único da conta. Ausência de linha significa que o cliente ainda não salvou um endereço; não criar endereço incompleto automaticamente no login.

| Campo | Regra |
| --- | --- |
| `cliente_id` | UUID do Supabase Auth, chave primária e vínculo à conta. Padrão da sessão; cliente não pode mudar o proprietário. |
| `cep` | Oito dígitos no banco; aceitar a formatação com hífen na interface e normalizar antes de gravar. |
| `cidade` | Obrigatória, até 100 caracteres, sem espaços nas pontas. |
| `uf` | Obrigatória, uma das 27 siglas válidas já usadas pelo formulário. |
| `bairro` | Obrigatório, até 160 caracteres, sem espaços nas pontas. |
| `logradouro` | Rua/avenida obrigatória, até 160 caracteres, sem espaços nas pontas. |
| `numero` | Texto obrigatório, até 20 caracteres; preservar letras e possibilidade de informar `S/N`. |
| `complemento` | Opcional, até 160 caracteres; normalizar ausência para não exigir preenchimento. |
| `criado_em` | Gerada pelo banco; cliente não informa nem altera. |

Campos de persistência em português; o adaptador da interface deve preservar os nomes já gravados em inglês (`city`, `street`, `number`, `neighborhood`, `complement`) para não quebrar rascunhos e pedidos demonstrativos. Nome e telefone continuam no perfil/Auth, sem duplicação na tabela de endereço. Validações de formato, campos obrigatórios e limites também devem existir no banco.

## Permissões do banco e comportamento integrado

- RLS habilitado e forçado, concessões mínimas por coluna. Cliente só consulta/cria/atualiza endereço cujo `cliente_id` corresponda à sua sessão. Não usar metadados editáveis para autorizar acesso.
- Visitante sem leitura ou escrita. Cliente não muda o proprietário nem a data. Não acrescentar acesso administrativo ou exclusão sem um fluxo próprio.
- Não copiar endereços demonstrativos existentes para o Supabase automaticamente. Salvar no banco somente após ação explícita do cliente no fluxo integrado.
- Recuperar o endereço da conta autenticada sem inferir dados de pedidos anteriores. Preservar a possibilidade de usar outro destino no fechamento e a opção explícita de salvar esse novo endereço.
- Manter a cópia histórica do pedido, a sacola, o visual e as regras de entrega: Caruaru/PE grátis; demais destinos com frete a combinar. Pedidos continuam demonstrativos até sua etapa própria.
- Proteger operações assíncronas contra saída/troca de conta, resposta atrasada e falha de rede. Falha ao salvar não deve apagar formulário/sacola nem anunciar sucesso.

## Próximas etapas pequenas

1. Modelo explicado ao usuário antes da criação: concluído.
2. Nova migração versionada aplicada no Docker: concluído. A migração de perfis já publicada não foi editada; nenhum reset, seed ou alteração de Auth.
3. API com visitante e clientes A/B: passou. Operações próprias, isolamento de listagem/filtro amplo, criação forjada, identidade/data, exclusão e 41 valores inválidos conferidos. Segundo endereço recusado pela chave primária. Metadados administrativos forjados, inclusive em JWT renovado, não concederam acesso.
4. Interface local integrada: `npm.cmd run testar:enderecos-interface` passou. Primeira gravação/atualização, CEP/complemento, recarga e outro navegador sem cache da loja, troca A/B e resposta atrasada, leitura antiga após escrita, falhas de leitura/gravação, endereço alternativo com/sem salvar, sacola, HTML tratado como texto e histórico de pedidos conferidos. Capturas em 390/1440px sem transbordamento. Falhas/atrasos simulados verificam comportamento da interface; a segurança do banco tem evidência direta separada.
5. Estrutura aplicada no desenvolvimento online após pedido explícito do usuário; histórico, metadados e leitura anônima conferidos. Login e testes autenticados online continuam dependentes da configuração válida do provedor.

## Testes e evidências do banco local

Com o ambiente iniciado pela conferência de Firewall:

```powershell
npm.cmd run banco:migrar
npm.cmd run testar:enderecos-locais
```

O teste usa somente chave publicável e sessões individuais locais. É repetível sem excluir registros: cria quando não há endereço e atualiza os mesmos registros fictícios nas próximas execuções. Aguarde 60 segundos entre execuções que solicitem OTP para essas contas. Metadados forjados são restaurados e somente as sessões abertas pelo teste são encerradas.

Auditoria complementar, somente de leitura e local por padrão na CLI 3.2.0:

```powershell
npm.cmd run supabase -- db query --read-only --file supabase/verificacoes/enderecos_clientes.sql
```

Retornou 13 indicadores `true`; auditoria da ficha existente também manteve os 13 `true`. Histórico possui duas versões, com a nova uma única vez; tabela tem somente os dois endereços fictícios de testes. Simulação final sem migrações pendentes. Complemento ausente é `null`; a integração normaliza texto vazio antes da gravação. Não é verificação de existência física do endereço.

Teste adicional da interface:

```powershell
npm.cmd run testar:enderecos-interface
```

Usa HTTP 5193/DevTools 9253 e um segundo navegador isolado em 9254. Para provar a primeira gravação, a preparação remove **somente os endereços locais** dos dois números fictícios documentados; depois os recria pela interface com sessões individuais. Não executar contra dados reais. Não altera contas, migrações ou o ambiente online. Aguarde pelo menos 60 segundos entre testes de OTP nas mesmas contas. A evidência é escrita apenas após aprovação de todos os cenários.

O iniciador foi corrigido para não imprimir as credenciais locais presentes na saída da CLI: `ferramentas/iniciar-stack-local.cjs` captura stdout/stderr somente em memória e emite mensagem controlada. A conferência do Firewall no PowerShell foi preservada. Nova execução passou sem expor a saída com credenciais.

[Registro da etapa local, comandos, hash e limites](evidencias/20261119_enderecos_locais.json). A aplicação online posterior tem [evidência separada](evidencias/20261119_enderecos_online.json); os testes autenticados A/B locais não foram promovidos a evidência online. Nenhum controle de produção promovido a verificado.

## Participação do usuário

Usuário manteve Docker disponível; não precisa executar SQL no banco online nesta etapa. Agora pode experimentar um endereço fictício em Meu endereço, recarregar e conferir o fechamento nas duas contas locais. O ambiente local permanece ativo. CAPTCHA continua adiado por decisão do usuário até a ativação da Twilio, antes da liberação dos envios reais.

Após a entrega, em 19/11/2026, o usuário informou “conferi, ok”. Aceite da etapa local registrado; não foram especificados os percursos executados manualmente. Isso não amplia as evidências de segurança nem substitui os testes autenticados online pendentes.

Referências: [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [concessões por coluna](https://supabase.com/docs/guides/database/postgres/column-level-security), [regras de segurança do projeto](../SEGURANCA.md).
