# Atualização automática de pedidos no Docker

**Conferência online do usuário em 04/12/2026:** confirmado pedido novo chegando ao painel sem F5 (“agora sim”) e mudança de andamento chegando à cliente sem recarga (“ja testei tbm”). A conferência manual dos dois sentidos no site hospedado está concluída por relato do usuário; substitui essa pendência nas notas da implementação abaixo. Não representa nova bateria automatizada online nem teste entre aparelhos/carga/sessão prolongada. Comprovantes online permanecem desligados.

## Habilitação online em 04/12/2026

Após o usuário observar que um pedido só aparecia no painel com F5, confirmados dois bloqueios: flag online desligada e ausência da tabela/publicação de sinais no Supabase. Aplicada exclusivamente a migração já testada `20261121000200` no projeto de desenvolvimento `emzmtlpibcripzhzgrgx` (16 versões no total), sem aplicar coleta/extensões, seeds, Vault ou configuração Auth local. `npm.cmd run realtime:online -- simular|aplicar|conferir` prepara pacote isolado e valida o plano de uma única migração, hashes do SQL e patrimônio comercial.

Flag online ligada na revisão `20261204-4`. Comprovantes permanecem desligados. O usuário deve publicar os arquivos no GitHub Pages e recarregar cliente e painel uma vez com Ctrl+F5. Depois, conferir pedido novo chegando ao painel e andamento chegando ao cliente sem recarga, em janela normal e anônima. A atualização é por conta, inclusive quando cliente/admin estão em aparelhos diferentes, mas o teste físico entre aparelhos ainda está pendente.

Online: doze auditorias aprovadas, visitante sem leitura REST, isolamento/escrita/sessão inválida testados sob papel `authenticated` e claims simuladas no SQL, com todos os sinais de teste revertidos. Esse teste não substitui autenticação/assinatura WebSocket real; não leu senhas ou JWTs do usuário. Pedidos, itens, estoque, catálogo/fotos e permissão administrativa mantiveram seus hashes. Um endereço mudou durante a atividade simultânea do usuário; a diferença foi registrada sem afirmar que todos os dados permaneceram idênticos. [Evidência online](evidencias/20261204_realtime_online.json).

Bateria existente no Docker executada novamente e aprovada: WebSocket real, dois navegadores isolados, chegada de pedidos/status sem F5, recuperação de rede, revogação de administrador e sessão encerrada; fixtures removidas, dados comerciais locais anteriores preservados. Módulos e teste do acesso online com SDK simulado também aprovados. Nenhum SMS, conta criada ou publicação realizada. **Assinatura positiva WebSocket/interface no projeto hospedado permanece para conferência do usuário.** O restante deste documento descreve a implementação e os testes locais anteriores.

Etapa de 21/11/2026, autorizada pelo usuário. O cliente acompanha o pedido sem recarregar quando a loja confirma, cancela, avança o andamento ou altera o comprovante. O painel recebe pedidos novos. O visual e as regras comerciais permanecem os mesmos.

## Como funciona

1. O banco conclui a operação com as validações existentes.
2. Um gatilho atualiza um aviso mínimo para o cliente do pedido e para cada administrador ativo.
3. O Realtime entrega o aviso às sessões autorizadas daquela conta.
4. A loja consulta novamente pedidos e permissão administrativa. O aviso não contém nem substitui os dados oficiais.

Somente `public.atualizacoes_contas` entra na publicação `supabase_realtime`: `usuario_id`, `sequencia` e `atualizado_em`. Pedidos, nomes, telefones, endereços, itens e arquivos não são publicados por esse canal. A tabela não é histórico nem contador de pedidos: uma operação pode gerar vários sinais, agrupados pela interface.

SELECT exige dono e sessão ainda existente no Auth, com RLS forçado. Cliente, administrador e credencial da API de servidor não escrevem avisos diretamente. Gatilhos privados com `SECURITY DEFINER`, caminho de busca fixo e execução revogada fazem essa escrita. Alterar a permissão administrativa também avisa a conta afetada; administradores revogados deixam de receber sinais de pedidos alheios.

A publicação permite INSERT/UPDATE e exclui DELETE/TRUNCATE. A remoção de comprovante gera uma atualização do aviso, preservando a checagem por RLS. A documentação oficial explica que [DELETE de Postgres Changes não passa pela mesma filtragem RLS](https://supabase.com/docs/guides/realtime/postgres-changes). Não usar `REPLICA IDENTITY FULL` nem publicar as tabelas comerciais para contornar essa limitação.

Escolhemos Postgres Changes para esta etapa pequena. A opção oficial de [Broadcast com autorização privada](https://supabase.com/docs/guides/realtime/authorization) exige considerar o cache das permissões do canal; esta solução consulta a permissão por evento e relê os dados pelas rotas já protegidas. Os detalhes seguem as versões fixadas da CLI/SDK; mudança de versão requer nova conferência.

## Conexão, interface e limites

O SDK privado de Auth mantém o token do Realtime; nenhum JWT ou cliente SDK é exportado para as telas. Troca de conta e saída removem o canal e invalidam respostas antigas. O módulo aguarda a confirmação da assinatura Postgres (`postgres_changes_options.wait`) e faz uma leitura completa ao entrar/reconectar. Assim recupera também alterações ocorridas durante uma queda.

Avisos próximos são agrupados; um aviso durante consulta provoca outra leitura ao terminar. Falha de rede/consulta mostra aviso de informação possivelmente desatualizada e tenta recuperar com intervalo de 5 a 30 segundos. Foco/retorno da aba também confere o banco. Não há consulta periódica enquanto a conexão funciona normalmente. Busca/status/foco do painel e campo do seletor de arquivos são preservados. Imagem aberta perde sua URL temporária quando o comprovante muda ou o acesso é perdido.

Sem conexão não há como recolher imediatamente dados já recebidos. A permissão atual continua sendo validada nas operações de servidor; arquivos já baixados por quem tinha acesso não podem ser recolhidos. Esta etapa não acrescenta Realtime público de estoque, edição manual de produtos, SMS, CAPTCHA ou pagamentos.

Cada mudança escreve um sinal para o cliente e para cada administrador ativo, e cada evento pode gerar releituras REST. [Postgres Changes verifica o acesso de cada assinante e tem limites de escala](https://supabase.com/docs/guides/realtime/postgres-changes#limitations). Antes do online, estimar conexões/mensagens/releituras e custos, revisar cotas do plano e acompanhar o uso. Não considerar essa solução um teto de cobrança nem afirmar capacidade de produção sem teste de carga.

## Arquivos e conferência

- Migração aditiva: `migrations/20261121000200_criar_atualizacoes_contas.sql`, sem dados fictícios ou importação do Auth.
- Auditoria: `verificacoes/atualizacoes_contas.sql`.
- Orquestração: `../js/servicos/atualizacoes-conta.js`; o canal continua privado em `autenticacao.js`.
- Bateria: `npm.cmd run testar:realtime-local`, exclusivamente Docker, com chamadas REST/WebSocket e dois perfis de Chrome separados.
- [Resultado aprovado em 21/11/2026](evidencias/20261121_realtime_local.json): saída 0, 45 chamadas REST diretas, 30 notificações autorizadas observadas, 12 verificações de auditoria e 15 cenários registrados. O relatório contém hashes, chamadas, recusas e limites; metadados isoladamente não comprovam RLS.

REST/WebSocket verificaram A/B/C, assinaturas amplas e filtro alheio, escrita recusada inclusive a C, JWT adulterado, mesmo token após logout, revogação/restauração de C e token explicitamente renovado pela API. O visitante pode aderir ao canal público, mas recebe envelopes de recusa com `new`/`old` vazios; não recebe registros. O teste distingue esses envelopes dos avisos autorizados. Os clientes diretos aguardam `realtime.setAuth()` antes de assinar; assinar antes dessa autenticação produziu diagnóstico de coluna sem permissão. O frontend usa a integração Auth do SDK e foi conferido separadamente.

Dois navegadores isolados verificaram atualizações sem F5/foco, anexar/substituir/remover imagem e revogar sua URL, desconexão real por DevTools, 503 simulado com recuperação automática, aviso durante consulta atrasada, A→B/saída/sacola, seletor aberto e filtros do painel. Módulos (46) e navegação demonstrativa passaram. Capturas `.cache/realtime-{offline|painel}-{390|1440}.png`; móvel offline e painel desktop revisados. Nenhuma exceção ou transbordamento nesses testes. Expiração natural/renovação prolongada, aparelhos externos, carga e custos permanecem pendentes.

O teste usa verificação direta dos três números fixos locais para obter sessões fictícias, sem solicitar outro envio SMS. Mantém a cota de verificações do Auth. Cria e remove somente suas fixtures/arquivos, compara integralmente os registros comerciais anteriores e encerra somente suas sessões. As linhas mínimas de aviso das contas de teste podem permanecer e suas sequências avançam inclusive na limpeza. Não restaurar a sequência para trás: outros assinantes podem já ter recebido a versão maior.

No Docker já criado, foi necessário parar e iniciar a pilha para carregar `[realtime] enabled=true`; `start` sobre a pilha ativa preservou a seleção anterior de serviços. Reinício preservou o hash de pedidos/catálogo e não usou reset/seed/remoção de volumes. As portas extras do contêiner Realtime estão vinculadas a `127.0.0.1`; o acesso da API continua pela porta 54321 protegida pela regra existente. Isso não substitui o teste de acesso externo das portas documentado no guia local.

## Participação do usuário

Com Docker e prévia ativos, atualizar a loja com Ctrl+F5. Usar uma janela com cliente A e outra anônima com administrador C, ambas no computador. Abrir um pedido do cliente e alterar seu andamento pela administração. Conferir se a tela do cliente muda sem F5. Repetir anexar/remover comprovante. Uma guia em cada sessão é suficiente; não sair da conta na mesma janela para simular dois aparelhos.

**Conferência recebida em 21/11/2026:** usuário respondeu “conferido!” após esse roteiro. Etapa local aceita, sem detalhar cada percurso realizado; não amplia as evidências para API/RLS, aparelhos externos ou produção e não autoriza automaticamente outra implementação/publicação.

[Controle das migrações online](ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026): nenhuma aplicação online foi autorizada por esta implementação. A migração recusa uma publicação `supabase_realtime` já ocupada/divergente; revisar o destino e a simulação antes de uma futura aplicação. Configuração de serviço Realtime não é copiada automaticamente pelo SQL nem autoriza enviar `config.toml` local com OTPs fixos para a nuvem.
