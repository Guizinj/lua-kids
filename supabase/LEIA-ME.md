# Supabase local · Lua Kids

**Atualização em 05/12/2026:** 22 migrações locais, 18 online. Pagamento e motivos promovidos após o usuário publicar a interface compatível e a comparação dos 61 arquivos publicados passar. Aplicadas somente `20261205000000` e `20261205000100`; nove auditorias/132 indicadores e teste SQL transacional hospedado aprovados. Patrimônio, contas e sequência preservados, sem SMS. Navegador visitante publicado conferido; falta o percurso autenticado nas contas de teste do usuário. Auth/OTPs do Docker e as quatro migrações de coleta não acompanham esta etapa. [Conferências e limites](PAGAMENTOS.md). As notas seguintes descrevem etapas históricas.

**Prévia sem Docker em 23/11/2026:** abrir `index.html`/servidor padrão consulta o catálogo público online, com sacola/pedidos/painel demonstrativos próprios e login desativado. ZIP portátil para apresentação no Mac, testado extraído no Chromium Windows; Mac/Safari físico pendentes. Nenhuma alteração de SQL/contas/Edge/Auth nesta etapa, 12 migrações online/17 locais preservadas. O modo `--login-local` continua usando Docker. [Instruções](../LEIA-ME.md#abrir), [evidência](evidencias/20261123_previa_online.json). As notas seguintes descrevem as etapas anteriores.

**Estado mais recente em 22/11/2026:** 12 migrações online/17 locais; função `comprovantes` ativa, bucket privado vazio e visitante/API verificados com arquivo artificial criado/removido nesta etapa. Dados anteriores preservados e zero contas/pedidos online. Origem de navegador fechada na preparação; definir domínio HTTPS e testar A/B/admin/decoder hospedado após o Verify. Frontend continua no Docker. [Controle e conferência no painel](ONLINE-DESENVOLVIMENTO.md#comprovantes-preparados-em-22112026). As cinco migrações seguintes de Realtime/coleta continuam locais; registros abaixo são históricos.

**Estado mais recente em 21/11/2026:** dez migrações online, até criação/administração/cancelamento/andamento dos pedidos, e 17 no Docker. Três produtos/seis fotos preservados; novas tabelas e contas online vazias, nenhum administrador concedido. Auditorias e visitante/API verificados, testes autenticados online aguardam o Verify. A prévia continua no Docker. [Controle atual e conferência pelo usuário](ONLINE-DESENVOLVIMENTO.md#pedidos-preparados-em-21112026). As sete versões de comprovantes/Realtime/coleta continuam locais; registros abaixo são históricos.

**Estado online atualizado em 21/11/2026:** cinco migrações aplicadas (ficha, endereço e três do catálogo), três produtos/seis fotos reais cadastrados no projeto de desenvolvimento. As outras 12 versões continuam somente no Docker. A prévia local não mudou de banco. [Controle atual, resultado e participação](ONLINE-DESENVOLVIMENTO.md#catálogo-aplicado-em-21112026). As contagens e pendências nos registros anteriores abaixo descrevem cada etapa histórica.

Preparado em 19/11/2026. Usa Docker Desktop e Supabase CLI 3.2.0. As versões estão fixadas em `package-lock.json` e `supabase.lock`. A loja preserva HTML/CSS/JavaScript e dados demonstrativos. A interface de login foi integrada somente ao modo local explícito; veja [LOGIN-LOCAL.md](../LOGIN-LOCAL.md).

## Estado atual

**Limpeza periódica em 21/11/2026:** quatro migrações aditivas `20261121000300` a `20261121000600`, total de 17 locais; online continua com duas versões documentadas. Cron/pg_net e função `limpeza-comprovantes`, token dedicado no Vault, lotes limitados, execução com prazo e confirmação da exclusão física. Concessões das extensões foram preparadas pelo proprietário no contêiner Lua Kids e verificadas/registradas pela CLI; `REVOKE` sem efeito não foi tratado como proteção válida. Iniciar o banco atualiza a URL interna e preserva pausa. [Preparação, situação, testes e limites](LIMPEZA-COMPROVANTES.md). Nenhuma porta pública nova, dado importado, SMS/CAPTCHA ou publicação online.

**Realtime em 21/11/2026:** décima terceira migração local `20261121000200`, sem dados importados. Canal de sinais mínimos por conta sob RLS/sessão ativa, com releitura de pedidos/permissão, recuperação de conexão e saída/troca de conta. Realtime habilitado no Docker; parar/iniciar preservou pedidos/catálogo e não removeu volumes. Mapeamentos do contêiner apenas em loopback; acesso externo das portas da API/banco continua com as pendências já documentadas. [Guia e teste em duas janelas](REALTIME.md), [evidência local](evidencias/20261121_realtime_local.json). Só duas migrações têm aplicação online documentada; Realtime online e produção pendentes. Não copiar configuração local de OTPs para a nuvem.

**Comprovantes em 21/11/2026:** duas migrações aditivas e função `comprovantes` aplicadas/testadas somente no Docker. C anexa/substitui/remove; cliente consulta seu pedido via sessão atual. Bucket privado, imagem raster validada/regravada, limites/versionamento/trilha no banco e coleta serializada. `testar:comprovantes-local` passou na API/interface, nove auditorias verdadeiras e fixtures removidas. [Guia e limites](COMPROVANTES.md), [evidência](evidencias/20261121_comprovantes_locais.json). Doze migrações locais no total, somente duas aplicadas online; função/SQL/variáveis online continuam pendentes no controle. Edge Runtime local agora habilitado, usando o acesso protegido da API 54321; mapeamento interno observado da função apenas em 127.0.0.1, sem novo listener 8081/8083/54324. Isso não substitui o teste externo de rede ainda pendente.

**Andamento em 20/11/2026:** décima migração `20261120000300` aplicada/testada somente no Docker. Preparação/envio/entrega seguem a sequência do banco, com datas e autoria privada, reserva íntegra e nenhum novo movimento de estoque. Cancelar após envio ou avançar pedido cancelado é recusado. `testar:andamento-local` passou, saída 0, com 158 chamadas diretas e interface, regressão de confirmar/cancelar, oito auditorias verdadeiras e dados anteriores preservados. [Evidência](evidencias/20261120_andamento_local.json), [como conferir e limites](../LOGIN-LOCAL.md#preparação-envio-e-entrega-no-docker), [controle online](ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026). Anexos privados, Realtime entre aparelhos e configurações de produção continuam pendentes. Registros abaixo descrevem as etapas anteriores.

**Cancelamento/devolução em 20/11/2026:** nona migração `20261120000200` aplicada/testada somente no Docker. Administrador cancela antes do envio, sem aumentar estoque de pedido sem reserva; reserva integral retorna uma vez, com autoria/data e registro privado. API A/B/C e interface/concorrência aprovadas; fixtures removidas/dados anteriores preservados. [Conferência do usuário](../LOGIN-LOCAL.md#cancelamento-local-e-devolução), [evidência](evidencias/20261120_cancelamento_local.json), [pendências online](ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026). Demais status/anexos privados e configurações de produção continuam pendentes.

**Administração/reserva em 20/11/2026:** oitava migração aplicada/testada somente no Docker, lista de permissão e reservas em schema privado. C (+12025550103 / 112233) é administrador fictício; A/B continuam clientes. Painel consulta histórico e confirma/reserva atomicamente, com repetição, concorrência e revogação conferidas pela API. [Explicação e participação](../LOGIN-LOCAL.md#administração-e-reserva-no-docker), [evidência](evidencias/20261120_administracao_local.json), [pendências online](ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026). Cancelamento/devolução, outros status, anexos e MFA administrativo pendentes.

**Pedidos da conta em 20/11/2026:** sétima migração `20261120000000` aplicada somente no Docker. Pedido e itens históricos com RLS, criação atômica pelo banco, preços/composição/mínimo/identidade validados e repetição sem duplicação. Fechamento/histórico integrados; exemplos não são importados. Pedido nasce aguardando, sem reserva de estoque. API visitante/A/B, interface, falhas e isolamento aprovados. [Como entender/testar](../LOGIN-LOCAL.md#pedidos-no-banco-local), [evidência](evidencias/20261120_pedidos_locais.json). Administração/reserva/cancelamento/anexos continuam separados; nada aplicado online.

**Favoritos da conta em 19/11/2026:** sexta migração aplicada somente no Docker, com RLS e API visitante/A/B verificadas. Correlaciona cliente/produto, sem duplicação ou importação da demonstração. Corações integrados no catálogo real local; visitante conserva lista local própria. Recarregar/entrar em outro navegador recupera a lista da conta. [Explicação, testes e conferência](FAVORITOS.md). Nada aplicado online nessa etapa.

**Endereços em 19/11/2026:** segunda migração aplicada no Docker, com API visitante/A/B e validações aprovadas; a tabela local tem somente dois endereços fictícios do teste. Depois, a estrutura foi aplicada também no desenvolvimento online, sem copiar os registros. Online: tabela vazia, histórico/metadados e recusa de leitura anônima pela API conferidos; A/B online pendentes. A interface ainda salva endereço no navegador. [Detalhes e comandos](ENDERECOS.md). O iniciador mantém a saída sensível da CLI em memória e mostra apenas mensagens controladas.

O ambiente foi retomado para testar a interface de login e está ativo para avaliação local do usuário, com dados preservados. O usuário informou posteriormente que o teste do Studio pelo celular terminou em erro de conexão na porta 54323. O usuário aplicou a regra de Firewall como administrador; seus filtros foram conferidos, e os testes reais do Auth pela API passaram novamente para dois clientes fictícios. O Studio respondeu HTTP 200 por loopback. Falta conferir por outro aparelho as portas 54321/54322; o erro relatado na porta 54323 não comprova sozinho o bloqueio das três portas nem sua causa. A primeira migração de perfis/RLS foi aplicada e testada somente localmente; nenhum dado demonstrativo foi importado. Detalhes e comandos em [MIGRACOES.md](MIGRACOES.md).

A CLI usa o recurso experimental `stack`, com versão fixada. Seus contêineres publicam portas em `127.0.0.1`, mas os proxies do processo `supabase` no Windows escutaram em `0.0.0.0` nas portas 54321, 54322 e 54323. Portanto, o endereço anunciado como `127.0.0.1` não comprova sozinho restrição à própria máquina.

## Uma configuração no Windows

Este passo precisa de PowerShell **como administrador**, porque cria uma regra específica de Firewall. A sessão usada pelo agente não tem esse privilégio. O arquivo pode ser revisado antes de executar: `ferramentas/proteger-supabase-local.ps1`.

Na pasta do projeto, executar em PowerShell como administrador:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\ferramentas\proteger-supabase-local.ps1 -WhatIf
```

O `-WhatIf` somente mostra a alteração proposta. Para aplicar, executar o mesmo comando sem `-WhatIf`. A política de execução é alterada somente para esse processo, sem modificar a configuração permanente do Windows.

A regra configura bloqueio de entrada TCP nas portas 54321, 54322 e 54323, usando o valor documentado `RemoteAddress Any` (IPv4/IPv6). O uso por `127.0.0.1` ainda precisa ser testado após aplicar a regra. O script não desativa o Firewall nem altera as regras de outros projetos. Para desfazer somente essa regra, executar o comando com `-Remover`, também como administrador.

**Situação:** a primeira tentativa administrativa foi rejeitada pelo Windows com erro de prefixos de endereço inválidos (`0x80070057`). Os intervalos foram substituídos por `Any` no script e na conferência de inicialização. Após o usuário reaplicar, consultas diretas confirmaram regra ativa, entrada bloqueada, todos os perfis, TCP e somente as três portas previstas, `RemoteAddress Any`; todos os perfis do Firewall estavam ativos. A inicialização passou pela conferência, o teste da API passou e o Studio local respondeu HTTP 200. O usuário relatou erro de conexão pelo celular na porta 54323. Falta conferir as portas 54321/54322 por outro aparelho. A existência da regra, sozinha, não aprova a proteção. Referência: [New-NetFirewallRule, RemoteAddress](https://learn.microsoft.com/en-us/powershell/module/netsecurity/new-netfirewallrule?view=win10-ps#-remoteaddress).

## Uso diário após a configuração

Com Docker Desktop aberto, na pasta do projeto:

```powershell
npm.cmd run banco:iniciar
```

O comando confere a regra/perfis do Firewall antes de iniciar os serviços. Ele bloqueia a inicialização se a proteção estiver ausente ou diferente da configuração prevista. Para um computador novo, instalar as ferramentas com `npm.cmd ci` antes desse comando. Não precisa instalar pacotes para apenas navegar na loja demonstrativa.

- Painel local: <http://127.0.0.1:54323>
- API local: <http://127.0.0.1:54321>
- Testar Auth: `node testes/verificar-autenticacao-local.cjs`.
- Parar preservando os dados locais: `npm.cmd run banco:parar`.

## Contas somente de teste

| Cliente | Número fictício | Código fixo |
| --- | --- | --- |
| A | `+12025550101` | `246810` |
| B | `+12025550102` | `135790` |

São os números de exemplo definidos em `config.toml`. Não recebem SMS. O teste usa o Auth real do Supabase e cria identidades/sessões locais. Os códigos fixos não expiram como um SMS real, e qualquer pessoa que os conheça pode usá-los neste ambiente; não copiar a configuração para o projeto hospedado ou produção.

Os valores `placeholder` do provedor são exemplos locais previstos pela documentação, sem credenciais reais. Não habilitam envios reais. E-mail e login anônimo estão desativados. CAPTCHA e limites de produção ainda serão configurados/verificados em suas etapas. O teste não deve receber números ou dados reais de clientes.

## O que foi testado

Em 19/11/2026, `node testes/verificar-autenticacao-local.cjs` passou, saída 0. Chamadas diretas verificaram telefone ativo/e-mail desativado, solicitação do código, rejeição de código incorreto, confirmação, consulta do usuário, renovação da sessão e saída, incluindo rejeição da renovação após sair, para A/B com identidades diferentes. Tokens/chaves são lidos somente em memória e não são impressos pelo teste.

Isso não testa entrega/expiração de SMS, reenvio e limites, CAPTCHA, RLS, administração, anexos ou a interface do site. Um token de acesso já emitido pode continuar válido até expirar após a saída; o teste confirma o bloqueio da renovação. Evidências e demais pendências em `../INTEGRACAO-SUPABASE.md` e `../SEGURANCA.md`.

O teste adicional `npm.cmd run testar:perfis-locais` passou em 19/11/2026, saída 0, com a migração `20261119000000`: visitantes sem acesso; criação/consulta/alteração próprias; isolamento A/B em listagem, leitura e escrita; dono/data imutáveis; exclusão negada; nomes inválidos recusados; nome ausente permitido; metadados administrativos forjados sem efeito. A consulta `verificacoes/perfis_clientes.sql` confirmou todos os 13 indicadores de permissões/RLS. Isso verifica somente fichas locais; pedidos, anexos e acesso administrativo continuam pendentes.

## Próximas etapas

1. Complementar a verificação por outro aparelho nas portas 54321/54322 quando o ambiente for iniciado novamente. Na porta 54323, o usuário relatou erro de conexão; regra/filtros e funcionamento por loopback já foram conferidos.
2. Concluído somente localmente: migração de perfil/RLS e testes diretos de visitante/clientes A/B. Explicação em [MIGRACOES.md](MIGRACOES.md).
3. Interface implementada no modo local: login/sessão/saída, sacola preservada e nome/telefone da conta no fechamento. Instruções e testes em [LOGIN-LOCAL.md](../LOGIN-LOCAL.md).
4. Alinhar provedor/custos, testar SMS real e homologar as proteções antes de produção.

O usuário informou que restaurou o projeto hospedado. A consulta pública ao Auth voltou a retornar HTTP 200, com telefone desativado. Nenhum comando desta preparação fez login na plataforma, vinculou a CLI ao projeto hospedado ou publicou configurações/migrações.
