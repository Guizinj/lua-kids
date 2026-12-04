# Lua Kids · como ler e continuar o código

**Revisão 20261204-5:** comprovantes habilitados na configuração online e origem exata do GitHub Pages liberada na função existente. `ferramentas/habilitar-comprovantes-online.cjs` confere destino, bucket, 19 indicadores e CORS; `testes/verificar-comprovantes-online.cjs` usa somente fixtures marcadas, credenciais em memória e limpeza por IDs próprios. Sem segredos no pacote público ou nova migração. Apoio local de interface agora abre o seletor antes de definir o arquivo pelo DevTools, como no fluxo real; diagnóstico de falha não inclui sessão/armazenamento. [Guia atual](supabase/COMPROVANTES.md).

**Revisão 20261204-3:** as guardas em configuracao-autenticacao.js e servicos/autenticacao.js passam a habilitar o acesso no endereço normal autorizado, sem consultar o parâmetro acesso. Index referencia a revisão nova dos dois módulos. O teste de ambiente cobre endereço normal, index.html, parâmetro antigo e busca arbitrária, preservando recusa de outras origens/pastas/HTTP e uso demonstrativo em arquivo/localhost. Nenhuma mudança no protocolo Auth/CAPTCHA ou dados. ZIPs regenerados, sem publicação pelo agente.


**Preparação online revisão 20261204-2:** configuracao-autenticacao.js habilita avaliação somente no endereço HTTPS conhecido e com ?acesso=online; a prévia comum continua desativada. autenticacao.js repete guardas de destino e separa session/challenge/profile keys por ambiente; chavePerfil centraliza auth-local/auth-online. armazenamento.js usa :conta-online próprio, sem importar demonstrações; catálogo pode ser online mesmo com Auth habilitado. pedidos-dados.js constrói fotos históricas pelo mesmo validador/origem do catálogo. Canais entre abas também usam o ambiente. Atualizações por Realtime e comprovantes online ficam fechados por flags explícitas até suas etapas. preparar-acesso-online.cjs compara/aplica somente dois campos de política de senha usando config parcial separada do Docker. testar:acesso-online usa SDK simulado; conferir-captcha-online.cjs substitui recursos apenas em DevTools, sem publicar nem solicitar OTP/SMS; o desafio real ficou pendente de conferência manual. O código preparado ainda não foi publicado no GitHub Pages.


**Acesso com senha em 04/12/2026:** `paginas/acesso.js` reúne entrada, confirmação de cadastro e recuperação por código, seguida da definição de senha. `servicos/autenticacao.js` mantém SDK privado, login por senha e indicação de etapa sem persistir credenciais; a definição envia a senha ao Auth com o token da conta validada fixado, evitando alterar outra conta durante troca de aba. `servicos/captcha.js` carrega Turnstile somente no acesso habilitado, renova tokens após tentativas e descarta callbacks de telas antigas. `aplicacao.js` sincroniza o widget após renderizar; eventos continuam delegados. Servidor Docker injeta Sitekey fictícia; configuração estática guarda a Sitekey pública real com Auth desativado. Política de senha e segredo fictício de CAPTCHA apenas em `supabase/config.toml`; nenhum SQL/provedor online alterado. `testar:senha-local` usa fixture D e API/navegador locais; auxiliares antigos de OTP recebem token fictício explícito, sem contornar a proteção na aplicação. Próxima etapa online requer adaptar as guardas de ambiente, seleção de catálogo, origens e testes próprios, sem copiar configurações locais.

**Persistência oficial de entrega em 23/11/2026:** três migrações `20261123000000/000100/000200` criam envio atual, validação e conflito HTTP 409; somente administrador/sessão ativa salva pela RPC, com versão esperada e trilha privada, sem alterar regras do pedido. `pedidos-dados.js` inclui relação `entregas_pedidos` na leitura e adapta o snapshot. `autenticacao.js` mantém SDK privado/guardas de identidade; `administracao.salvarEntrega` serializa a ação e relê o banco, inclusive ao perder resposta. `entrega-pedido.js` compartilha apresentação com a prévia, usa a RPC apenas no pedido real e impede retorno tardio em outra conta; conflitos conservam a leitura nova. `despachos.preparar` compartilha validação visual, mantendo a gravação demonstrativa separada. Mensagem administrativa real lê o cache autorizado do painel. Integração/Auth seguem restritos ao Docker; nenhum acesso anônimo/online habilitado. `entregas:online -- simular|migrar|conferir` prepara só doze versões anteriores + três novas, guardando as cinco antigas pendentes. [Estado online](supabase/ONLINE-DESENVOLVIMENTO.md#entregas-e-rastreamento-preparados-em-23112026), [66 chamadas/API e interface locais](supabase/evidencias/20261123_entregas_locais.json), [11 chamadas online e limites](supabase/evidencias/20261123_entregas_online.json). Recursos revisão `20261123-6`; regressão da prévia/ZIP e 50 módulos aprovados.

**Ajustes pontuais em 23/11/2026:** `fechamento.js` posiciona o mesmo campo `saveAddress` na etapa 02/endereço, sem outro estado ou mudança no salvamento. `avisos.js` mantém um único balão e temporizador; cancela/reinicia uma animação pela Web Animations API a cada chamada, exceto com movimento reduzido. Scripts na revisão `20261123-5`; [conferência da interface e limites](supabase/evidencias/20261123_endereco_avisos.json). Sem alteração de arquitetura, banco ou autorização.

**Entrega e WhatsApp demonstrativos em 23/11/2026:** `servicos/despachos.js` lê/salva o campo opcional `delivery.despacho` nos pedidos do navegador e valida transporte/HTTPS/tamanhos. Não altera os demais campos e não chama o Supabase. `componentes/entrega-pedido.js` compartilha o formulário do painel e a consulta da cliente, omitindo a seção em pedidos reais. `mensagem-whatsapp.js` sugere o aviso administrativo por status/transporte; o texto é editável, pode ser restaurado e atualiza a URL do WhatsApp na digitação, sem registrar envio. A abertura recalcula a sugestão e descarta a edição anterior; aviso demonstrativo fora do texto administrativo e sem URL local do pedido. `eventos.js` delega envio do formulário, edição e restauração; a preferência original da cliente não é substituída. `testar:entrega-previa` confere 44 cenários, incluindo pacote extraído e interface; `testar:modulos` aprovado com 50 módulos. [Evidência e limites](supabase/evidencias/20261123_entrega_previa.json). Nenhuma migração, autorização/RLS, serviço real de transporte ou comunicação automática foi acrescentado. Revisão `20261123-4`; sincronização e persistência protegida no banco ficam após aprovar a prévia.

**Minha conta em 23/11/2026:** `js/paginas/conta.js` atende `#/conta`. No modo demonstrativo reúne identificação, endereço, escolha/saída de perfil; com Auth explícito reutiliza `acesso.montarAcesso`, sem duplicar sessão ou armazenamento. `area-cliente.js` mantém apenas abas/contadores/conteúdo, liberando a largura de pedidos/favoritos. Menu do cliente e menu lateral oferecem Minha conta; endereço e orientação de outro perfil retornam à nova área. Edição de nome, endereço, saída e rolagem continuam nos serviços existentes. [Conferência de interface e limites](supabase/evidencias/20261123_minha_conta.json). A simulação da tela autenticada não comprova Auth/RLS ou escrita real; nenhum serviço do banco mudou. ZIP atualizado na revisão `20261123-3`. As notas anteriores abaixo registram a evolução.

**Área do cliente em 23/11/2026:** `js/componentes/area-cliente.js` monta a lateral e os links de pedidos/favoritos para as duas páginas; o coração do cabeçalho aponta à mesma rota de favoritos. Não guarda outra seleção nem duplica dados da conta. `eventos.js` conserva rolagem/foco ao mudar apenas entre essas duas rotas e libera o espaço reservado ao sair; aba já selecionada não remonta a tela. `aplicacao.js` mantém os contadores atualizados nas duas páginas, sem refazer formulário de fechamento. Erro do catálogo na lista de favoritos mantém a navegação de volta aos pedidos. [Conferência visual/interação e limites](supabase/evidencias/20261123_abas_cliente.json); sem mudança em Auth/RLS/banco. ZIP da apresentação atualizado, com os mesmos arquivos públicos e novos hashes.

**Prévia portátil em 23/11/2026:** `SUPABASE.CATALOGO_PUBLICO=true` habilita a leitura pública online de `catalogo-dados.js` independentemente do Auth. O modo Docker explícito tem prioridade; `--catalogo-demo` seleciona os exemplos. `catalogoDados.ambiente` distingue `online`, `local` e `demonstracao`, com fotos restritas à origem/bucket, erro sem troca silenciosa de catálogo e armazenamento `:catalogo-online` próprio. Login, serviços de conta e escritas oficiais continuam desativados na abertura estática. `ferramentas/preparar-previa.cjs` copia somente index/servidor/js/estilos/recursos para uma pasta nova em `.cache`, inclui instruções/manifesto e gera `previa/Lua-Kids-previa.zip` ignorado pelo Git. Não copia banco, segredos, ferramentas ou estado de navegador. `testes/verificar-previa-online.cjs` confere API pública real, navegador HTTP/arquivo, pacote extraído, falhas simuladas, demonstração e preservação do catálogo online; o apoio registra métodos/URLs sem cabeçalhos/corpos. [Resultado e limites](supabase/evidencias/20261123_previa_online.json), [uso no Mac](LEIA-ME.md#abrir). Não houve aplicação de SQL nem publicação externa nesta etapa.

**Comprovantes online:** `ferramentas/comprovantes-online.cjs` prepara 12 SQL e a função/WASM/licenças idênticos aos testados; modos `simular`, `migrar`, `publicar` e `conferir`. Publica somente `comprovantes`, com origem reservada de preparação e sem copiar Auth local. API de visitante e JPEG artificial 4x4 provam o bloqueio de um arquivo existente; operador mantém chave só em memória, registra caminho/hash antes do upload e remove somente esse objeto, com hash reconferido. Sem contas/pedidos ou dados do Docker. Guarda evidência por etapa e compara catálogo/Storage antes/depois; aceita apenas o projeto de desenvolvimento ainda vazio. [Procedimento e limites](supabase/ONLINE-DESENVOLVIMENTO.md#comprovantes-preparados-em-22112026). As ferramentas de catálogo/pedidos abaixo preservam seus históricos restritos a cinco/dez versões.

**Preparação dos pedidos online:** `ferramentas/pedidos-online.cjs` oferece `simular`, `migrar` e `conferir` para o projeto de desenvolvimento, com dez SQL idênticos aos testados. Usa CLI autenticada para estrutura/auditoria e chave publicável para sondagens da API; não utiliza segredo de servidor no frontend. Guarda cópia do catálogo público em `.cache`, compara hashes de catálogo/Storage e exige contas/tabelas de pedidos vazias. A ferramenta do catálogo descrita abaixo conserva sua restrição histórica a cinco versões e interrompe no estado atual. [Procedimento e escopo dos testes](supabase/ONLINE-DESENVOLVIMENTO.md#pedidos-preparados-em-21112026).

**Ferramenta de operador para o catálogo online:** `ferramentas/catalogo-online.cjs` aceita `simular`, `migrar`, `cadastrar` e `conferir`, restrita ao projeto online de desenvolvimento. Prepara cópias dos cinco primeiros SQL, sem mover/editar os originais; nunca copia a configuração local de Auth. Segredo de servidor só em memória para Storage; a loja não importa essa ferramenta. Cadastro vem dos três JSON recebidos, sem migrar dados do Docker; recusa divergência/estoque existente, perfis ou endereços online para evitar reutilização indevida em produção. [Escopo e testes](supabase/ONLINE-DESENVOLVIMENTO.md#catálogo-aplicado-em-21112026).

A organização foi feita em 28/10/2026 para facilitar a leitura e preparar a evolução para o Supabase, preservando o visual e os fluxos do protótipo. Os arquivos antigos concentrados foram substituídos por módulos pequenos, com funções nomeadas e comentários em português.

## Primeiro: o caminho de uma ação

Quando alguém adiciona um produto, acontece esta sequência:

1. O cartão é montado por `js/componentes/cartao-produto.js`. O botão declara `data-action="add"` e o identificador do modelo.
2. `js/eventos.js` identifica o clique e chama o serviço responsável.
3. `js/servicos/sacola.js` consulta o modelo, confere a disponibilidade e calcula a nova quantidade de grades.
4. `js/servicos/armazenamento.js` altera uma cópia do estado e tenta salvá-la. Se houver falha, a alteração incompleta é descartada.
5. O controlador atualiza o contador do cabeçalho e mostra a mensagem de resultado.

Isso separa a pergunta **“como mostrar?”** da operação **“o que deve mudar nos dados?”**. A demonstração simula regras no navegador. No catálogo real local, criação de pedidos, preços, composição e mínimo são conferidos no banco; reserva/alteração de estoque aguardam etapa própria.

## Ordem recomendada de leitura

| Arquivo ou pasta | O que você encontra |
| --- | --- |
| `index.html` | Estrutura fixa, espaços para telas/diálogos e ordem de carregamento dos arquivos. Continua sendo a entrada padrão da web. |
| `js/aplicacao.js` | Escolha da página por rota, título, navegação ativa e inicialização. Não concentra mais os cálculos ou o armazenamento. |
| `js/navegacao.js` | Leitura de `#/pagina?filtro=valor` e pedido de atualização da tela. O renderizador é registrado na inicialização, evitando dependência circular com as páginas. |
| `js/eventos.js` | Cliques, buscas, formulários, seletores e upload. Os ouvintes são registrados uma vez e atendem elementos criados depois. |
| `js/paginas/` | Funções que montam o HTML do início, catálogo, produto, sacola, fechamento, favoritos, pedidos, painel e orientações. |
| `js/servicos/` | Operações locais de armazenamento, sacola, favoritos, entrega, pedidos e anexos. É o ponto de evolução da persistência real. |
| `js/componentes/` | Fragmentos compartilhados: ícones, marca, cabeçalho, rodapé, cartão, campos, resumo, avisos e mensagem de WhatsApp. |
| `js/dados/demonstracao.js` | Produtos e clientes fictícios e a função que restaura os exemplos iniciais. |
| `js/configuracao.js` | Configurações públicas; nunca deve receber chaves privilegiadas. |
| `js/utilitarios.js` | Seletores do DOM, escape de texto, formatação e caminhos de imagens. |

As pastas e os arquivos usam português sem acentos nos caminhos, facilitando referências e comandos. `index.html`, `js`, extensões e nomes de APIs do navegador seguem as convenções da plataforma.

### Ferramentas locais adicionadas em 19/11/2026

`package.json` e `package-lock.json` fixam a CLI Supabase 3.2.0 como ferramenta de desenvolvimento; não adicionam framework ou build à loja. `supabase/config.toml` e `supabase/supabase.lock` versionam a configuração e os componentes do ambiente Docker. Os scripts em `ferramentas/` preparam/conferem a regra específica de Firewall antes de iniciar. `testes/verificar-autenticacao-local.cjs` exercita o Auth local diretamente pela API, sem usar os dados demonstrativos ou o projeto hospedado. Uso e pendências em [supabase/LEIA-ME.md](supabase/LEIA-ME.md). `supabase/migrations/` guarda as migrações SQL versionadas; `supabase/verificacoes/` contém consultas de auditoria de leitura. `ferramentas/aplicar-migracoes-locais.cjs` confere o destino local antes de aplicar, sem reset/seed. `testes/verificar-perfis-locais.cjs` testa isolamento das fichas pela API com visitante e clientes A/B. Detalhes em [migrações](supabase/MIGRACOES.md). A interface continua com os mesmos scripts tradicionais e rotas por hash.

### Integração da interface de login local · 19/11/2026

`js/configuracao-autenticacao.js` mantém login desativado na distribuição estática. `servidor.mjs --login-local` responde esse arquivo com URL/chave publicável exclusivamente locais. `js/servicos/autenticacao.js` usa o SDK oficial versionado em `recursos/bibliotecas/`, controla sessão e consulta a ficha com RLS. `js/paginas/acesso.js` implementa `#/entrar` e `#/conta`; `estilos/acesso.css` estiliza somente as novas telas. SDK gerencia renovação/persistência; nome/telefone do fechamento vêm da conta confirmada.

A identidade real não vem de `profile` demonstrativo. A projeção local usa `auth-local:<id>` apenas para isolar favoritos, endereços e rascunhos de teste. Antes de aplicar uma consulta assíncrona ao perfil, `sincronizarEstadoPersistido()` recupera gravações recentes de outras abas sem descartar memória em falha de leitura. Isso preserva registros locais, sem prometer transações concorrentes. Pedidos/estoque/anexos continuam demonstrativos.

`testes/verificar-login-interface.cjs` usa o apoio DevTools `testes/apoio/navegador.cjs` e contas fictícias; as regressões anteriores continuam separadas, com login desativado. Instruções e limites em [LOGIN-LOCAL.md](LOGIN-LOCAL.md).

### Banco local de endereços · 19/11/2026

`supabase/migrations/20261119000100_criar_enderecos_clientes.sql` cria endereço único, validações e RLS. `testes/verificar-enderecos-locais.cjs` verifica diretamente a API local com visitante/A/B, sem chaves privilegiadas. `supabase/verificacoes/enderecos_clientes.sql` audita metadados; resultados em `supabase/evidencias/20261119_enderecos_locais.json`. A estrutura também foi aplicada online por autorização explícita, com evidência separada e sem copiar dados.

`js/servicos/enderecos.js`, carregado após `contas.js` e antes de `autenticacao.js`, adapta os nomes antigos dos formulários às colunas em português. O serviço recebe o cliente SDK privado e o ID confirmado pelo Auth; atualiza só colunas permitidas e insere quando não existe endereço. Não usa `upsert` para evitar atualizar o proprietário protegido. `autenticacao.js` controla leitura, gravação e descarte de respostas antigas; `endereco.js` e `fechamento.js` controlam formulários ocupados e erros. A demonstração estática conserva o salvamento no navegador. `testes/verificar-enderecos-interface.cjs` verifica ambos os formulários no modo local, incluindo troca de conta e falhas; evidência em `supabase/evidencias/20261119_enderecos_interface_local.json`.

`ferramentas/iniciar-stack-local.cjs` captura em memória a saída sensível da CLI e é chamado após a conferência do Firewall pelo iniciador PowerShell. [Detalhes e limites](supabase/ENDERECOS.md).

## Como os módulos se comunicam

### Limpeza periódica local · 21/11/2026

Migração `20261121000300` acrescenta configuração/execuções privadas, prazo exclusivo, disparo com Cron/pg_net e reconferência de arquivos que chegaram após uma limpeza. Correções aditivas `20261121000400`/`00500`/`00600` restringem filas/Vault/Cron e conservam os direitos mínimos do trabalhador `postgres`, sem alterar SQL já aplicado. Extensões pertencem a outro papel: a preparação local usa o proprietário nas concessões, e a CLI reexecuta/verifica os SQL antes de registrar versões.

`supabase/functions/limpeza-comprovantes/index.js` valida token dedicado no banco, remove pela API de Storage e confirma ausência real; não aceita caminhos do navegador. `ferramentas/configurar-limpeza-local.cjs` confere exclusivamente o Docker, prepara token no Vault/URL interna e ativa o job de 15 minutos; o iniciador reaproveita a configuração e preserva pausa. Ferramentas de preparação de ACL e consulta de situação não expõem segredos. `testes/verificar-limpeza-local.cjs` cobre API/Storage/falhas/Cron real e preservação dos dados. [Arquitetura, comandos e limites](supabase/LIMPEZA-COMPROVANTES.md). Interface da loja preservada; nada aplicado online.

### Realtime local · 21/11/2026

`autenticacao.js` cria/remove o canal no SDK privado, espera confirmação da assinatura e filtra sinais da conta atual. `js/servicos/atualizacoes-conta.js`, após comprovantes e antes da aplicação, acompanha identidade, agrupa avisos, força releitura de pedidos/permissão e recupera lacunas ao reconectar. Leituras em andamento não descartam avisos novos; geração invalida respostas de outra conta. Falhas mostram aviso e tentativas de 5 a 30 segundos, sem consulta periódica com conexão saudável.

`aplicacao.js` preserva busca/status/foco do painel ao remontar e mantém a proteção do seletor nativo. `comprovantes-conta.js` revoga a imagem em memória ao trocar versão/perder acesso, inclusive quando a tela fica bloqueada. A sacola não participa desse fluxo. Migração `20261121000200` publica somente sinais mínimos por conta sob RLS/sessão ativa, sem DELETE nem tabelas comerciais. Gatilhos avisam cliente/administradores e mudanças de permissão. [Arquitetura, testes e limites](supabase/REALTIME.md); teste `testar:realtime-local`. Estado mais recente substitui as referências históricas abaixo a Realtime ainda pendente no Docker. Online e produção continuam separados.

### Comprovantes privados locais · 21/11/2026

Correção posterior do seletor: `eventos.js` acompanha abertura/`change`/`cancel`; `comprovantes-conta.js` conserva a referência do campo, conta e rota enquanto a janela de arquivos está aberta. `aplicacao.js` adia a remontagem do conteúdo nessa condição. Consultas continuam; seleção/cancelamento libera a atualização, assim como sair, mudar de rota/conta ou perder acesso. Versão exibida do anexo é conferida para não substituir um comprovante atualizado durante a escolha. Regressão específica: `testes/verificar-seletor-comprovante.cjs`, comando `testar:seletor-comprovante`; diagnóstico anterior à correção e resultado posterior têm evidências separadas. Não altera banco/RLS/Edge Function.

`js/servicos/comprovantes-conta.js` controla a operação ocupada e a imagem em memória. `autenticacao.js` mantém o SDK/JWT privados e chama a Edge Function; `pedidos-dados.js` recupera a referência atual junto ao pedido. `paginas/pedidos.js` reaproveita a seção e os estilos existentes; `eventos.js` recebe o arquivo e confirma remoção. Respostas de outra conta/geração são descartadas. Escrita força releitura sem aceitar consulta iniciada antes dela; avisos entre abas conservam o canal existente. Arquivo não vai para o localStorage nem para a sacola.

`supabase/functions/comprovantes/index.js` valida sessão atual e permissões, lê/regrava imagens raster com a dependência WASM fixada e serve o arquivo sem cache/URL compartilhável. Segredo privilegiado existe somente nas variáveis do servidor. Migração `20261121000000` cria bucket privado, metadados com RLS e intenção/trilha privadas; `20261121000100` serializa coleta de arquivos expirados com sua conclusão. As funções privilegiadas não são executáveis por visitante/cliente/C. Não há políticas de acesso direto ao bucket para essas contas.

`supabase/COMPROVANTES.md` descreve limites, recuperação e conferência; `testes/verificar-comprovantes-local.cjs` e `testes/apoio/comprovantes-interface.cjs` exercitam API e navegador. Não alterar migrações já aplicadas; aplicação online exige também publicar/configurar a função e suas dependências, além dos SQL. Realtime, coleta agendada, recuperação prolongada e produção continuam separados.

### Preparação, envio e entrega locais · 20/11/2026

Migração aditiva `20261120000300_avancar_andamento_pedidos.sql` acrescenta as datas `preparando_em`, `enviado_em` e `entregue_em` ao pedido, com coerência de sequência/datas. `privado.andamentos_pedidos` registra autor, etapa anterior, etapa nova e data; sem acesso direto pela API. `avancar_pedido` exige administrador ativo, identidade esperada, reserva íntegra e histórico consistente. Usa a mesma trava de pedido da confirmação/cancelamento. Repetir a etapa atual recupera o evento existente; voltar etapas, pular ou avançar cancelado são recusados. Não consulta o preço atual nem escreve estoque; conserva as cópias históricas e a reserva já feita.

`autenticacao.js` mantém o SDK privado e acrescenta `avancarPedidoAdministrativo`; `administracao.js` compartilha os controles de identidade/geração, ocupação, releitura e avisos com confirmar/cancelar. `eventos.js` captura conta/pedido/etapa ao abrir o diálogo; `paginas/pedidos.js` mostra somente o próximo botão permitido e retira o cancelamento após envio. `pedidos-dados.js` monta a linha do tempo apenas com as datas do banco, sem inventar etapas. Aviso entre abas da mesma origem usa `pedido-atualizado`; outro navegador consulta ao recarregar/retomar foco. Realtime entre aparelhos continua pendente. Anexos privados ficam para outra etapa; envio não exige comprovante enquanto essa regra não for definida.

Teste específico `verificar-andamento-local.cjs` com apoio `apoio/andamento-interface.cjs`; auditoria de metadados `supabase/verificacoes/andamento_pedidos.sql`. A regressão de cancelamento prepara seus estados pela nova operação em vez de alterar o status diretamente. Aplicação online continua pendente no controle de migrações.

### Cancelamento e devolução local · 20/11/2026

Migração `20261120000200_cancelar_pedidos_e_devolver_reservas.sql` acrescenta `cancelado_em`, autoria/data da devolução no registro privado da reserva e um registro privado único de cancelamento. `cancelar_pedido` exige administrador ativo, serializa com a confirmação usando a mesma trava de pedido e valida todos os itens antes de devolver qualquer grade. Repetição devolve o resultado anterior; enviado/entregue e inconsistências não passam. Preço, itens, destino e confirmação históricos são preservados.

Wrappers privados de `autenticacao.js` compartilham conferência de identidade/geração para confirmar e cancelar. `administracao.js` serializa ações da tela, invalida leituras anteriores, atualiza histórico/catálogo e publica aviso na mesma origem. Se perder a resposta mas a releitura confirmar o resultado, atualiza também a disponibilidade, mantendo o aviso para conferência. `eventos.js` captura a conta ao abrir o diálogo e exige confirmação explícita de cancelamento. `pedidos-dados.js` acrescenta o evento Cancelado à linha do tempo, sem completar dados com o catálogo atual; a prévia manual de WhatsApp informa o status do pedido real local. A demonstração estática mantém os fluxos anteriores.

Auditoria `cancelamento_pedidos.sql`; teste `verificar-cancelamento-local.cjs` e apoio `apoio/cancelamento-interface.cjs` com API A/B/C, concorrência, falhas e troca de conta. [Participação e limites](LOGIN-LOCAL.md#cancelamento-local-e-devolução), [pendências online](supabase/ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026).

### Administração e reserva local · 20/11/2026

`js/servicos/administracao.js`, após Auth/pedidos da conta, mantém a lista administrativa em memória por identidade/geração e descarta leituras anteriores a uma confirmação. Wrappers em `autenticacao.js` mantêm o SDK privado, conferem a permissão pelo banco e protegem troca de identidade. `pedidos-dados.js` reutiliza a adaptação histórica, com leitura sem filtro de dono apenas para a consulta administrativa autorizada; RLS continua decidindo o acesso. A consulta de cliente permanece com filtro explícito.

`paginas/painel.js` reutiliza indicadores/filtros/tabela; `paginas/pedidos.js` verifica acesso antes de mostrar detalhe administrativo e oferece somente a confirmação nesta etapa. Upload, cancelamento e demais transições demonstrativas não são usados para os pedidos do banco. Eventos abrem confirmação e aguardam a transação. `pedidos-conta.js` relê o status após aviso na mesma origem; outros navegadores atualizam ao retomar foco/recarregar. Estoque do catálogo já reflete a reserva do banco, sem descontar reservas de exemplos antigos.

Migração `20261120000100`, auditoria `administracao_pedidos.sql`, preparação explícita `ferramentas/preparar-administrador-local.cjs` e testes `verificar-administracao-local.cjs`/`apoio/administracao-interface.cjs`. Nenhum administrador é criado pela migração. [Conferir e entender](LOGIN-LOCAL.md#administração-e-reserva-no-docker), [online pendente](supabase/ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026).

### Pedidos da conta · 20/11/2026

`js/servicos/pedidos-dados.js`, carregado antes de `autenticacao.js`, monta os parâmetros da função `registrar_pedido` e adapta somente as cópias históricas da leitura paginada. Auth mantém o SDK privado, confere `getUser()` antes de registrar e descarta respostas de outra geração/conta. `pedidos-conta.js`, após Auth, controla histórico confirmado em memória, carregamento/erro, avisos entre abas e retomada por foco. Nunca usa pedidos locais antigos como alternativa a uma falha.

`pedidos.js` delega a criação à conta apenas quando Auth e catálogo reais estão ativos. `fechamento.js` mantém consulta/revisão do catálogo e aguarda a confirmação do banco. `pedidosPendentesPorConta` guarda referência e intenção do envio antes da chamada; resposta perdida usa a mesma referência. Sucesso limpa somente sacola/rascunho que continuam iguais aos enviados. Mudanças posteriores, falhas de armazenamento e troca de conta conservam a seleção para revisão. Reiniciar a demonstração preserva referências pendentes. Registros confirmados ficam no banco, sem inserção em `estado.orders`.

`paginas/pedidos.js` usa o histórico da conta para o cliente; `admin=true` continua restrito aos exemplos locais. `mensagem-whatsapp.js` usa o pedido do banco quando solicitado como pedido e identifica teste local, sem envio automático. Migração `20261120000000`, auditoria `pedidos_clientes.sql` e `verificar-pedidos-locais.cjs`/`apoio/pedidos-interface.cjs` verificam API e interface. [Modelo, comandos, participação e limites](LOGIN-LOCAL.md#pedidos-no-banco-local). Confirmação/reserva, permissões administrativas e anexos privados não foram adicionados nesta etapa.

### Favoritos da conta · 19/11/2026

`js/servicos/favoritos-dados.js` executa SELECT paginado/INSERT/DELETE com sessão e dono explícitos, sem UPDATE/upsert. `autenticacao.js` mantém o SDK privado e confere identidade/geração. `favoritos.js` controla a lista confirmada em memória, carregamento, gravação serializada e descarte de respostas antigas. Todos os corações/contadores consultam esse serviço; listas locais antigas são preservadas, sem importação. Visitante/demonstração mantêm persistência local. A aplicação acompanha o serviço sem reconstruir o fechamento por uma atualização de favoritos. Migração local `20261119000500`, auditoria `favoritos_clientes.sql` e teste `verificar-favoritos-locais.cjs` com apoio `testes/apoio/favoritos-interface.cjs`. [Modelo, sincronização e limites](supabase/FAVORITOS.md).


### Catálogo real: preparação local em 19/11/2026

`catalogo/recebidos/` contém as fichas confirmadas e cópias das fotos originais. Não é importado pelo frontend. A migração `20261119000200_criar_catalogo_produtos.sql` cria `produtos`/`fotos_produtos`, com validação interna em schema `privado`, preço/peças gerados e RLS de leitura dos publicados. Fotos de divulgação ficam no bucket público `fotos-produtos`; comprovantes privados serão separados.

`ferramentas/cadastrar-produto-local.cjs` faz o cadastro explícito no Docker usando `ferramentas/apoio/supabase-local.cjs`; destino em loopback obrigatório, credencial privilegiada capturada só em memória, arquivos iguais conferidos por hash e registros divergentes recusados. Não usar essas ferramentas como frontend ou como rota pública de upload. `testes/verificar-catalogo-local.cjs` usa sessões fictícias para chamadas diretas à API; `supabase/verificacoes/catalogo.sql` audita permissões. Interface e demonstração permanecem com o catálogo anterior até a integração própria. [Detalhes](supabase/CATALOGO.md).

### Scripts da loja

`js/servicos/catalogo-dados.js` foi conectado à vitrine local em 19/11/2026, após `demonstracao.js` e antes de `armazenamento.js`. `utilitarios.listarProdutos()` centraliza a escolha explícita da fonte; páginas não capturam mais a lista fictícia. `aplicacao.js` aguarda a leitura inicial antes de recuperar estado/sacola. Configuração dinâmica local contém `catalogoLocal=true`; `--catalogo-demo` é reservado à regressão com fixtures antigas. O servidor padrão/arquivo estático não usa o Docker do visitante.

`armazenamento.js` expõe a chave efetiva e separa a avaliação real em `lua-kids:prototype:v1:catalogo-local`. Reconciliador refaz a disponibilidade a partir da leitura do banco, descontando somente reservas simuladas do navegador; não escreve estoque oficial. Histórico continua com snapshots. Sacola guarda identificadores indisponíveis até remoção explícita. Galeria/filtros/menu/favoritos usam o mesmo catálogo; o fechamento atualiza a leitura antes do pedido de teste. [Teste e limites](supabase/CATALOGO.md#interface-integrada-em-19112026).

Para continuar abrindo a loja diretamente pelo arquivo, usamos scripts tradicionais com `defer`, carregados na ordem do `index.html`. Esta entrega não usa `import`/`export`, framework ou empacotador.

Cada arquivo envolve seu código em uma função executada uma vez. As variáveis internas ficam nesse escopo; os métodos necessários para outros módulos são publicados em um único objeto, `window.LuaKids`.

Exemplo do serviço de sacola:

```javascript
const { calcularTotaisSacola } = window.LuaKids.sacola;
const totais = calcularTotaisSacola();
// totais.total: subtotal em centavos
// totais.pieces: unidades comerciais nas grades
// totais.grades: número de grades
```

Esse encapsulamento organiza dependências. **Não é uma barreira de segurança:** o código do navegador continua público e modificável localmente. As permissões reais continuarão sendo responsabilidade do banco/API, conforme [SEGURANCA.md](SEGURANCA.md).

## Estado e compatibilidade

- Galeria dos cards: `cartao-produto.js` mantém a foto selecionada em um `Map` por modelo e trata a troca sem remontar a página. `eventos.js` delega `card-foto`; os controles ficam fora do link da imagem. Não grava seleção em banco/localStorage nem altera a foto histórica dos pedidos. Modelos com uma foto ficam sem setas; [conferência local](supabase/evidencias/20261119_fotos_cards_local.json).

- Cor única e tecido premium vêm de `cor_unica`/`premium` no banco; no frontend, `corUnica`/`premium`. `obterAvisoCores` centraliza os avisos de cada modelo, sem deduzir pela quantidade de fotos ou cores de históricos antigos. Indicadores são copiados somente para novos pedidos demonstrativos. `testar:cereja-local` confere API/banco/interface e os módulos verificam snapshots; [detalhes](supabase/CATALOGO.md).

- Para conjuntos reais, `tipoUnidade` e `pecasPorUnidade` vêm do banco e são copiados apenas para novos pedidos. `sizes.length` continua sendo a quantidade de unidades comerciais por grade; duas roupas no conjunto não dobram o mínimo. `formatarUnidadesModelo` usa somente o item recebido para mostrar peças/conjuntos, inclusive no histórico. Campos legados do banco estão explicados em [catálogo](supabase/CATALOGO.md). `testar:conjunto-local` testa API/banco/interface sem OTP; fixtures SQL ficam em `testes/dados/`, separadas das auditorias de leitura em `supabase/verificacoes/`.

- A chave continua `lua-kids:prototype:v1`. Os registros existentes não são apagados ou renomeados.
- Os métodos públicos usam português, mas as propriedades já gravadas foram preservadas. Exemplos: `price` é preço em centavos, `sizes` é composição, `quantity` é quantidade de grades, `stock` é estoque, `customer` é cliente e `attachment` é comprovante.
- Use `obterEstado()` para consultar o estado atual e `alterarEstado(funcao)` para alterações. Não guarde uma cópia antiga do estado numa variável global: cada gravação bem-sucedida substitui o objeto atual.
- Pedidos guardam cópias de preço, composição e endereço. O histórico não deve mudar quando o catálogo ou o perfil forem atualizados.
- As imagens foram movidas para `recursos/imagens/`. O utilitário traduz os identificadores antigos (`dress`, `set` etc.) para os arquivos em português, mantendo os pedidos salvos compatíveis.
- O armazenamento local simula gravação por cópia, mas não implementa transações concorrentes, autenticação ou sincronização entre dispositivos.

Na revisão de celular, `js/servicos/contas.js` passou a organizar os dados por cliente. `favoritesByCustomer`, `addressesByCustomer` e `draftsByCustomer` são os mapas persistidos; `favorites` e `checkoutDraft` mantêm a projeção do perfil ativo. A migração acontece ao carregar o estado, uma única vez por revisão. Pedidos antigos continuam com suas cópias históricas. Cores e tecido são copiados somente para novos pedidos.

Novos componentes reutilizáveis: cores, menu, painel de filtros, depoimentos e diálogos HTML de confirmação. A página de endereço edita somente o endereço da conta demonstrativa. Filtros no celular usam os mesmos campos do computador, movidos para o diálogo e restaurados ao fechar; não existem dois formulários com IDs repetidos.

## Estilos e recursos

O CSS deixou de ser compacto e foi separado, preservando sua ordem de aplicação:

1. `estilos/base.css`: cores, tipografia, dimensões gerais, ícones e acessibilidade.
2. `estilos/estrutura.css`: faixa de atacado, cabeçalho, busca, navegação e aviso de demonstração.
3. `estilos/vitrine.css`: banner, botões, cartões, categorias e benefícios.
4. `estilos/rodape.css`: atendimento e navegação inferior.
5. `estilos/paginas.css`: catálogo e demais telas internas, diálogos e painel.
6. `estilos/responsivo.css`: adaptações por largura e redução de movimento.
7. `estilos/ajustes-previa.css`: cores informativas, menu, filtros móveis, confirmações, endereço, depoimentos e contenção da rolagem da tabela de pedidos no celular. A tabela mantém rolagem horizontal interna; a página inteira não deve rolar para os lados.

Os seletores existentes foram mantidos para preservar a apresentação. Para detalhes de imagens e seus prompts, consulte [IMAGENS-ILUSTRATIVAS.md](IMAGENS-ILUSTRATIVAS.md). O servidor opcional agora é executado por `node servidor.mjs`.

## Verificação da refatoração

Verificado em 28/10/2026, com dados fictícios:

- `node testes/verificar-modulos.cjs`: sintaxe, recursos do index, leitura de um estado da versão anterior, totais, entrega, reserva/cancelamento e descarte de alterações com erro.
- `node testes/verificar-navegacao.cjs`: percurso pelo catálogo, filtros, favoritos, sacola, mínimo, fechamento, rascunho, painel, status, upload/rejeição de arquivos, consulta pelo cliente, WhatsApp manual e estados vazios.
- Chrome headless no Windows; páginas representativas em 1440, 768, 390 e 320 pixels, sem transbordamento horizontal. Também conferidos arquivo direto, HTTP local e armazenamento bloqueado, sem erros de execução ou recursos ausentes.
- O teste de navegador mantém capturas na pasta temporária indicada ao terminar. Ele usa um perfil separado e não compartilha os dados do navegador pessoal.

Essas evidências são de regressão funcional. Os controles de produção do guia de segurança permanecem pendentes. Em 30/10/2026, o login dos clientes foi definido como celular + código SMS, sem senha/e-mail; implementação e provedor ainda pendentes, conforme [integração com Supabase](INTEGRACAO-SUPABASE.md).

O teste de navegador também exercita menu, filtros e cancelamento com eventos de toque do Chromium, sem `window.confirm`, além de isolamento entre perfis e endereço salvo. A revisão anterior está preservada conforme [RESTAURACAO.md](RESTAURACAO.md). A avaliação final no Safari/Chrome do aparelho do usuário continua necessária: emulação não equivale ao teste em aparelho físico.

O teste abre uma segunda aba do cliente e confere a atualização de confirmado, em preparação, enviado, entregue e comprovante sem recarregamento. Isso verifica apenas o mecanismo local de `storage`, não Supabase Realtime ou isolamento de produção.
