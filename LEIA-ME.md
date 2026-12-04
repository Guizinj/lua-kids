# Lua Kids · primeira versão navegável

**Comprovantes online em 04/12/2026 — revisão 20261204-5:** foto do despacho habilitada no painel e consulta privada nos detalhes do pedido da cliente. Publique os arquivos novos e recarregue ambas as sessões com Ctrl+F5. No painel, abra pedido já confirmado e use Anexar foto do despacho (JPG/PNG/WebP, até 1 MB); na conta dona do pedido, use Ver comprovante/Recolher comprovante. Função hospedada e CORS do GitHub Pages testados com fixtures isoladas; conferir agora a interface publicada com suas contas. Coleta periódica continua pendente, sem mudança em pagamento/status/estoque. Tentativa HTTP hospedada acima do limite teve timeout; limite da interface e recusa no Docker conferidos. [Teste e limites](supabase/COMPROVANTES.md). ZIPs atualizados; publicação pelo usuário.

**Realtime online em 04/12/2026 — revisão 20261204-4:** habilitada a estrutura de sinais privados no Supabase (16 migrações) e o acompanhamento automático no site. Depois de publicar os arquivos novos e recarregar cliente/painel uma vez com Ctrl+F5, novos pedidos e mudanças de andamento devem aparecer sem F5. Estrutura e permissões online verificadas; fluxo completo com dois navegadores aprovado no Docker. A conferência positiva com as contas no site hospedado permanece com o usuário. Pedidos/estoque preservados, sem SMS; comprovantes continuam indisponíveis nesta etapa. ZIPs atualizados; publicação no GitHub Pages feita pelo usuário. [Detalhes e limites](supabase/REALTIME.md).

**Endereço normal em 04/12/2026 — revisão 20261204-3:** depois de publicar estes arquivos no GitHub Pages, o acesso real fica disponível em https://guizinj.github.io/lua-kids/, sem ?acesso=online. Para abrir a entrada diretamente: https://guizinj.github.io/lua-kids/#/entrar. Recarregue com Ctrl+F5 depois da atualização. ZIPs da prévia e Vercel atualizados; no arquivo/local a demonstração continua, e a Vercel ainda exige autorizar seu domínio próprio. Publicação a cargo do usuário. As notas antigas sobre o parâmetro registram o estágio anterior.


**Pacote Vercel em 04/12/2026:** [deploy/Lua-Kids-vercel.zip](deploy/Lua-Kids-vercel.zip), separado da prévia para Mac. Extraia e publique a pasta que contém vercel.json; ele usa site/ como saída estática, sem instalação/build. O guia COMECE-AQUI.txt acompanha o pacote. Não inclui Docker, banco, dependências de desenvolvimento ou segredos. Para gerar novamente: npm.cmd run vercel:preparar. ZIP/hashes, catálogo, sacola, recarga e rotas conferidos localmente; [evidência e limites](supabase/evidencias/20261204_pacote_vercel.json). **Login na Vercel exige configurar o domínio exato no código e Turnstile quando esse endereço existir**; a vitrine atual nesse destino é demonstrativa. Nenhuma publicação feita pelo agente; GitHub Pages ficou a cargo do usuário.


**Rastreamento preparado no banco online em 23/11/2026:** a estrutura de pedidos já existia; agora `entregas_pedidos` também foi criada, com leitura por cliente dono e salvamento exclusivo de administrador validado no banco. Nenhum pedido/conta de teste foi levado para o online. Fluxo completo com sessões reais conferido somente no Docker; **a prévia estática continua demonstrativa até ativar/testar o login online com Verify e as proteções combinadas**. São 15 migrações online/20 locais, mantendo cinco de Realtime/coleta pendentes. [Conferência online e limites](supabase/evidencias/20261123_entregas_online.json), [API/interface locais](supabase/evidencias/20261123_entregas_locais.json), [controle e comandos](supabase/ONLINE-DESENVOLVIMENTO.md#entregas-e-rastreamento-preparados-em-23112026). Recursos/ZIP atualizados para revisão `20261123-6`; nenhuma publicação do site foi realizada.

**Ajustes de interface em 23/11/2026:** “Salvar ou atualizar este endereço” fica na etapa **02 · Onde você quer receber?**. O aviso da sacola reaparece com uma animação curta a cada clique, inclusive quando o anterior ainda está visível; respeita a preferência por menos movimento. Recarregue para a revisão `20261123-5`; ZIP atualizado. [Conferência: 12 cenários e limites](supabase/evidencias/20261123_endereco_avisos.json).

**Entrega e avisos em 23/11/2026:** no **Painel demo → pedido → Entrega e rastreamento**, escolha o transporte e salve os dados opcionais. Depois use **Preparar aviso pelo WhatsApp**: o texto segue o status/transporte e permite editar ou restaurar antes da abertura manual. A cliente consulta o envio nos detalhes do mesmo pedido, usando o perfil correspondente em Minha conta. Caruaru continua com entrega gratuita da loja; outros destinos têm transporte por conta da cliente. Tudo permanece demonstrativo no navegador, sem gravar no banco ou consultar transportadoras. Recarregue para a revisão `20261123-4`; [ZIP atualizado para o Mac](previa/Lua-Kids-previa.zip), [44 cenários e limites da conferência](supabase/evidencias/20261123_entrega_previa.json). Não há compartilhamento desses dados entre aparelhos nesta etapa.

**Minha conta em 23/11/2026:** dados, endereço e escolha do perfil demonstrativo ficam em **ícone de cliente → Minha conta**, liberando as telas de Pedidos/Favoritos. As duas abas e o coração continuam funcionando sem voltar ao topo ao alternar. Recarregue para a revisão `20261123-3`; o ZIP já inclui a mudança. [Conferência e limites](supabase/evidencias/20261123_minha_conta.json).

**Abas atualizadas em 23/11/2026:** “Meus pedidos” e “Favoritos” compartilham a área do cliente, permitindo alternar sem abrir o menu nem voltar ao topo. O coração do cabeçalho abre essa mesma área. Recarregue para receber a revisão `20261123-2`; o ZIP abaixo já inclui a mudança. [Conferência e limites](supabase/evidencias/20261123_abas_cliente.json).

**Prévia sem Docker em 23/11/2026:** abrir `index.html` ou executar `node servidor.mjs` agora consulta os três produtos/seis fotos reais do Supabase online. Login permanece desativado; fechamento, pedidos, painel, reservas e anexos são demonstrações somente neste navegador. Visual e regras comerciais preservados. [ZIP para levar ao Mac](previa/Lua-Kids-previa.zip), [testes e limites](supabase/evidencias/20261123_previa_online.json). Requer internet e projeto Supabase ativo; conferir no Mac antes da reunião. As notas datadas abaixo registram estados anteriores.

**Comprovantes preparados online em 22/11/2026:** espaço privado criado e função de acesso publicada no Supabase de desenvolvimento. Testes pela API com arquivo artificial existente passaram; imagem removida, bucket vazio e catálogo/estoque preservados. Agora 12 migrações online/17 no Docker. No painel: Storage → `comprovantes-despacho`, privado/vazio; Edge Functions → `comprovantes`, ativa. A prévia continua no Docker. Origem HTTPS real e testes autenticados/decoder hospedado aguardam suas etapas com o Verify. [Resultado e evidências](supabase/ONLINE-DESENVOLVIMENTO.md#comprovantes-preparados-em-22112026). As notas abaixo são históricas.

**Pedidos preparados online em 21/11/2026:** estrutura de favoritos, pedidos e permissões administrativas, com reserva/cancelamento/andamento já migrados para desenvolvimento. Agora dez migrações online e 17 no Docker. Auditorias e API de visitante conferidas; testes com clientes e administrador autenticados aguardam o Verify. Nenhuma conta/pedido foi copiado e o catálogo/estoque ficaram preservados. Confira no Table Editor `pedidos_clientes`, `itens_pedidos_clientes` e `favoritos_clientes`: estão vazias. A prévia continua usando o Docker. [Resultado, limites e evidência](supabase/ONLINE-DESENVOLVIMENTO.md#pedidos-preparados-em-21112026). As notas anteriores abaixo registram as etapas precedentes.

**Catálogo online de desenvolvimento em 21/11/2026:** três produtos reais e seis fotos já cadastrados no Supabase online; catálogo/permissões conferidos diretamente pela API. Há cinco migrações aplicadas online e 17 no Docker. **A prévia da loja continua usando o Docker**, com visual e sacola preservados; login/SMS e demais recursos online seguem pendentes. Para conferir no painel: Table Editor → `produtos` / `fotos_produtos`; Storage → `fotos-produtos`. [Resultado, comandos e limites](supabase/ONLINE-DESENVOLVIMENTO.md#catálogo-aplicado-em-21112026).

Protótipo local em HTML, CSS e JavaScript puro, com identidade visual baseada na logo enviada. Não precisa instalar pacotes para navegar na demonstração. O `package.json` fixa as ferramentas locais e o SDK oficial Supabase; a distribuição do SDK já está em `recursos/bibliotecas/`, sem exigir instalação para navegar na prévia.

## Abrir

Para apresentar no Mac:

1. Copie `previa/Lua-Kids-previa.zip` para o Mac e extraia o ZIP inteiro.
2. Abra `Lua-Kids/index.html` no navegador, conectado à internet. Não precisa instalar Docker nem pacotes.
3. Abra o vestido e adicione duas grades: dez vestidos, subtotal R$250. Continue para o fechamento usando dados fictícios.
4. O pedido aparece no painel demo do rodapé; confirmação, andamento e comprovante são simulados somente nesse navegador.

O pacote foi extraído e testado em Chromium no Windows. A conferência no Mac/Safari físico fica com você. Se o navegador bloquear arquivos locais e já houver Node instalado no Mac, execute `node servidor.mjs` na pasta extraída e abra **http://127.0.0.1:5173**. Arquivo e HTTP têm armazenamentos separados; mantenha o mesmo modo durante a reunião.

O ZIP contém somente os arquivos públicos do site e instruções em `COMECE-AQUI.txt`. Não leva `.env`, banco Docker, CLI, ferramentas, segredos ou dados salvos nos navegadores deste PC. Para gerar novamente aqui no Windows: `npm.cmd run previa:preparar`. Para conferir pacote/interface/API: `npm.cmd run testar:previa-online`.

Sem parâmetros, `node servidor.mjs` usa o catálogo online com pedidos simulados. `node servidor.mjs --catalogo-demo` conserva a demonstração antiga; `npm.cmd run loja:local` conserva o login/catálogo do Docker. Nenhuma publicação externa é feita por esses comandos.

Registros das etapas locais anteriores:

**Limpeza automática local em 21/11/2026:** o Docker verifica sobras de comprovantes a cada 15 minutos, mesmo sem loja aberta. Só remove arquivos que o banco confirma sem uso; referência atual e uploads válidos preservados. Situação: `npm.cmd run limpeza:conferir-local`. [Como funciona, testes e pendências online](supabase/LIMPEZA-COMPROVANTES.md). Nenhum botão/visual novo ou publicação online.

**Realtime local em 21/11/2026:** pedidos e comprovantes atualizam entre sessões sem F5. Avisos mínimos sob RLS provocam releitura do banco; reconexão recupera mudanças perdidas. Busca do painel, seletor de arquivos e sacola preservados. Somente Docker, com migração versionada; nada aplicado online. [Como funciona e como conferir em duas janelas](supabase/REALTIME.md). Use Ctrl+F5 para carregar a revisão `20261121-4`.

**Correção do envio em 21/11/2026:** a revisão `20261121-2` preserva a escolha do arquivo ao voltar da janela do computador. Use Ctrl+F5. Regressão com foto de 33 KB, retorno de foco, cancelar/substituir e consulta pela API aprovada; [evidência e limites](supabase/evidencias/20261121_seletor_comprovante.json). O usuário confirmou o envio de foto de 92 KB no diálogo do Windows.

**Comprovantes privados em 21/11/2026:** no Docker, C anexa/substitui/remove uma imagem de despacho; cliente consulta somente a de seu pedido. JPG/PNG/WebP até 1 MB, validados/regravados no servidor; arquivos sem URL pública. API, concorrência, limites, falhas e troca de conta verificados, com dados anteriores preservados. Módulos/navegação demonstrativa passaram e visual foi mantido. [Como conferir e limites](supabase/COMPROVANTES.md), [evidência](supabase/evidencias/20261121_comprovantes_locais.json). Duas migrações e função ainda pendentes online; Twilio/CAPTCHA permanecem adiados.

Abra `index.html` com dois cliques no navegador. A navegação usa rotas após `#`, por isso todas as telas funcionam no mesmo documento, inclusive sem servidor.

Se preferir um endereço local, na pasta do projeto execute:

```powershell
node servidor.mjs
```

Abra **http://127.0.0.1:5173**. Encerre o servidor com `Ctrl+C`. Abrir por arquivo e por HTTP utiliza armazenamentos separados; mantenha a mesma forma de acesso durante sua avaliação.

## Login local

**Andamento local em 20/11/2026:** C pode avançar de confirmado para preparação, envio e entrega, em sequência validada no banco. Cada etapa conserva uma data e um autor no registro protegido; não há novo desconto de estoque. Cancelamento fica bloqueado após envio; entregue não tem próximo avanço. [Como experimentar](LOGIN-LOCAL.md#preparação-envio-e-entrega-no-docker). `npm.cmd run testar:andamento-local` passou, saída 0: API, concorrência, falhas/troca de conta e interface, com regressão de confirmar/cancelar e dados anteriores preservados. [Evidência](supabase/evidencias/20261120_andamento_local.json). Módulos/navegação demonstrativa aprovados e capturas 390/1440px revisadas. Décima migração somente no Docker; aplicação online, anexos privados e atualização contínua por Realtime seguem pendentes.

**Cancelamento local em 20/11/2026:** C pode cancelar pedido aguardando sem mexer no estoque, ou devolver a reserva de confirmado/preparando uma única vez. Diálogo permite Voltar; enviado/entregue e inconsistências são recusados no banco. Cliente recupera Cancelado com histórico preservado. `npm.cmd run testar:cancelamento-local` aprovado na API e interface, incluindo repetição/concorrência e rede/troca de conta. [Como conferir e limites](LOGIN-LOCAL.md#cancelamento-local-e-devolução), [evidência](supabase/evidencias/20261120_cancelamento_local.json). Nona migração somente no Docker; [online permanece pendente](supabase/ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026).

**Administração e reserva em 20/11/2026:** terceira conta fictícia **+12025550103 / 112233**, preparada somente no Docker. Abra Administração no rodapé; contas A/B não têm esse acesso. C consulta os pedidos e confirma/reserva estoque no banco, com proteção contra repetição/disputa; pagamento segue pelo WhatsApp. Cancelamento local está descrito acima; demais status e anexos privados permanecem para etapas seguintes. `npm.cmd run testar:administracao-local` passou em API/navegador. [Como conferir](LOGIN-LOCAL.md#administração-e-reserva-no-docker), [evidência](supabase/evidencias/20261120_administracao_local.json). Alterações ainda não aplicadas online estão no [controle de migrações](supabase/ONLINE-DESENVOLVIMENTO.md#controle-das-migrações-em-20112026).

**Pedidos da conta em 20/11/2026:** o fechamento do catálogo real local salva pedido e itens no Docker; Meus pedidos recupera a conta após recarregar ou entrar em outro navegador. RLS limita a leitura ao dono e o banco confere identidade, preços, grades e mínimo. Resposta perdida pode ser conferida sem duplicar; sacola só limpa após confirmar, preservando alterações posteriores. Pedido fica **aguardando, sem reservar estoque**. Consulta/confirmação administrativa local está descrita acima; anexos continuam pendentes, sem importação de exemplos ou escrita online. `npm.cmd run testar:pedidos-local` aprovado pela API e interface. [Entenda e experimente](LOGIN-LOCAL.md#pedidos-no-banco-local), [evidência](supabase/evidencias/20261120_pedidos_locais.json).

**Favoritos na conta:** no catálogo real local, os corações guardam/removem modelos no banco da conta. Recarregar ou entrar em outro navegador recupera a seleção; visitante conserva uma lista própria neste navegador. Não há importação dos favoritos de teste. API A/B, falhas e troca de conta verificadas; visual e sacola preservados. `npm.cmd run testar:favoritos-local`. [Como experimentar e limites](supabase/FAVORITOS.md). Somente Docker, sem alteração online ou SMS real.

**Terceiro modelo real:** [Conjunto cereja na prévia local](http://127.0.0.1:5173/#/produto/conjunto-cereja), tecido **Brim/menegotti**, premium e cor única, com uma foto original. **R$280 por grade de cinco conjuntos** (2/4/6/8/10), dez grades disponíveis. Cada conjunto tem duas roupas e conta como uma unidade no mínimo; duas grades são dez conjuntos/R$560. Filtro premium e avisos por modelo integrados. `npm.cmd run testar:cereja-local` confere API, banco e interface sem OTP. Cadastro somente no Docker.

**Segundo modelo real:** [Conjunto básico na prévia local](http://127.0.0.1:5173/#/produto/conjunto-basico), com duas fotos, tamanhos 2/4/6/8/10/12, **R$180 por grade de seis conjuntos**, dez grades disponíveis. Cada conjunto tem duas roupas, mas conta como uma unidade no mínimo. Duas grades somam 12 unidades/R$360; uma grade desse conjunto e uma do vestido somam 11/R$305. `npm.cmd run testar:conjunto-local` confere banco, API e interface sem solicitar OTP. Cadastro feito somente no Docker; nada enviado ao online.

**Catálogo real na vitrine local:** `npm.cmd run loja:local` mostra o Vestido 3 babados + laço vindo do banco, cinco tamanhos por grade, R$125/grade e dez grades. A galeria tem três fotos: off original como capa, vermelho e verde individuais com edição por IA solicitada pelo usuário; originais preservados. [Arquivos e edição](catalogo/recebidos/vestido-3-babados-laco/EDICAO-FOTOS-IA.md). Filtros, favoritos, galeria e sacola integrados/testados. Duas grades somam dez peças/R$250. Sacola e pedidos de exemplo ficam preservados em armazenamento separado; pedidos novos continuam sendo testes, sem alteração do estoque no banco. Distribuição estática/servidor padrão continuam demonstrativos. Nada do catálogo foi enviado ao banco online nesta etapa. [Modelo, testes e conferência](supabase/CATALOGO.md).

**Endereço salvo:** Meu endereço e fechamento estão integrados e testados no Supabase local/Docker. Salvar grava no banco da conta; recarregar recupera o endereço. No fechamento, outro destino só atualiza a conta quando a opção salvar está marcada. Sacola e destinos históricos foram preservados; dados demonstrativos não são importados. `npm.cmd run testar:enderecos-interface` verifica a interface e `npm.cmd run testar:enderecos-locais` verifica a API/RLS. A estrutura online também está aplicada, ainda sem registros e sem login integrado; A/B online pendentes. [Modelo, evidências e limites](supabase/ENDERECOS.md).

**Banco online de desenvolvimento:** a primeira migração da ficha foi aplicada e registrada em 19/11/2026, com tabela vazia, auditoria de metadados e recusa de leitura anônima pela API conferidas. Login de clientes online e testes autenticados A/B continuam pendentes; telefone permanece desativado. [Procedimento e resultados](supabase/ONLINE-DESENVOLVIMENTO.md).

Para avaliar a próxima etapa com o dono, consulte a [comparação de custos de SMS](COMPARACAO-SMS.md), pesquisada em 19/11/2026. A pesquisa não contratou serviços nem ativou o login hospedado.

O acesso real ao Supabase local foi integrado, com celular/código fictícios, sessão, saída e ficha com RLS. Para experimentar sem SMS, siga [LOGIN-LOCAL.md](LOGIN-LOCAL.md): Docker aberto, `npm.cmd run banco:iniciar`, e em outro terminal `npm.cmd run banco:migrar` e `npm.cmd run loja:local`. Entrar pelo menu da conta ou `#/entrar`. Abertura por arquivo, servidor padrão e prévia pública continuam demonstrativos. Nenhuma configuração hospedada foi ativada.

## O que experimentar

O ambiente Docker de testes de login foi preparado em 19/11/2026, com testes de Auth pela API aprovados para dois usuários fictícios, inclusive após aplicar e conferir a regra de Firewall. Está ativo para avaliação local do usuário, com dados preservados. O usuário confirmou erro de conexão pelo celular ao Studio (porta 54323); a verificação externa das outras duas portas continua pendente. A primeira migração de ficha/RLS também foi aplicada e verificada pela API somente localmente. A interface pode usar o login real somente no modo local explícito; pedidos e painel continuam demonstrativos. Consulte o [guia do ambiente local](supabase/LEIA-ME.md) e a [explicação da migração](supabase/MIGRACOES.md).

1. Explore o catálogo, combine filtros, abra um produto e adicione uma grade à sacola.
2. Observe que uma grade de quatro peças ainda não permite continuar. Complete pelo menos dez peças com grades inteiras.
3. Feche um pedido com dados fictícios. Caruaru/PE mostra entrega gratuita; outros destinos mostram frete a combinar, sem somá-lo como zero ao subtotal.
4. Abra **Painel demo** e o pedido criado. Confirme para reservar as grades; acompanhe as mudanças de status.
5. Anexe uma imagem JPG, PNG ou WebP de até 1 MB, simulando o comprovante do despacho.
6. Volte a **Meus pedidos**, selecione o perfil correspondente e consulte o mesmo anexo e o histórico atualizado.
7. Experimente cancelar um pedido confirmado, antes do envio: sua reserva é devolvida ao estoque demonstrativo.
8. Favorite um produto e recarregue a página para conferir a persistência.
9. No painel, salve o transporte/rastreio em **Entrega e rastreamento**. O botão de WhatsApp mostra uma mensagem editável conforme o andamento; use **Restaurar texto sugerido** para desfazer a edição. O aviso de demonstração fica fora do texto administrativo para aprovação do proprietário. A abertura e o envio no WhatsApp são manuais.

Use **Reiniciar demonstração**, no rodapé, para recuperar o catálogo e os pedidos de exemplo. O checklist da reunião tem outra chave de armazenamento e é preservado.

### Revisão para celular

- O botão de menu abre categorias, favoritos, endereço e atendimento. O acesso ao **Painel de acompanhamento · demo** está no rodapé.
- No catálogo, use **Filtrar e ordenar**, escolha os filtros e toque em **Aplicar filtros**. A busca enviada leva até os resultados.
- Cores são referências do modelo; o envio continua sortido e sujeito a substituição. Não há escolha individual.
- Em **Minha conta**, pelo ícone de cliente, alterne entre Ana e Beatriz para conferir os favoritos separados. Em **Meu endereço**, salve um endereço fictício e confira o preenchimento do próximo pedido.
- No painel, **Cancelar pedido** abre a confirmação dentro da página. **Voltar** mantém o pedido; **Cancelar pedido** confirma a operação e devolve a reserva existente uma única vez.
- Os exemplos do carrossel não são depoimentos reais. O botão flutuante de WhatsApp abre apenas o atendimento manual.

A primeira versão está preservada na tag Git `primeira-versao-aprovada`. Veja [como recuperar a cópia](RESTAURACAO.md).

### Prévia no GitHub Pages

Editar esta pasta não atualiza automaticamente a página pública. Para testar pelo GitHub Pages, é necessário que os arquivos alterados e os novos arquivos entrem no commit, sejam enviados à branch configurada e a publicação termine. Confira especialmente `estilos/ajustes-previa.css`, os novos módulos e `recursos/fontes/`.

O HTML usa um identificador de revisão nas URLs de CSS/JavaScript para evitar que a nova publicação reutilize cópias antigas desses arquivos no navegador. Isso não substitui o envio/publicação dos arquivos.

## Limites da demonstração estática

Esta seção descreve `index.html`/servidor padrão com o catálogo online público. O modo `--login-local` usa o banco Docker para os recursos descritos acima; não libera vendas ou administração de produção.

- Produtos, preços, composição e fotos vêm do cadastro real de desenvolvimento. O estoque informado precisa ser reconfirmado antes de vendas; reservas feitas no painel demo só alteram a simulação local.
- Fotos dos três produtos foram fornecidas pela loja; as versões vermelha/verde individuais do vestido foram editadas por IA a pedido do usuário. Banner e catálogo antigo do modo `--catalogo-demo` conservam imagens ilustrativas. A logo é a original fornecida.
- Não há autenticação nem autorização de produção. A troca de perfis e o painel aberto são somente ferramentas de avaliação.
- Pedidos, favoritos, rascunho do formulário e anexos ficam em `localStorage`, neste navegador e origem. Não existe sincronização entre dispositivos.
- Se o navegador bloquear o armazenamento, a prévia funciona em memória e avisa que os dados serão perdidos ao fechar.
- O link de acompanhamento da mensagem é demonstrativo/local; um cliente em outro dispositivo não receberá os mesmos dados.
- Há URL e chave publicável em `js/configuracao.js`, usadas somente para ler produtos publicados e fotos públicas. O modo local explícito usa Auth e ficha do Supabase no Docker; a distribuição estática continua sem login real. Não há pagamento online, envio automático de WhatsApp ou cálculo de frete nacional.
- O painel não cadastra produtos nem oferece edição manual de estoque. O catálogo antigo de `js/dados/demonstracao.js` fica disponível pelo modo explícito `--catalogo-demo`; falha do catálogo online nunca carrega esses exemplos como substituição.
- A reserva de estoque local serve para validar o fluxo; controle concorrente e transações reais dependerão do Supabase.

## Como o código está organizado

```text
index.html                   Entrada da loja e ordem de carregamento
js/
  aplicacao.js               Inicialização e montagem da página escolhida
  configuracao.js            Chave local, atendimento e rótulos de status
  navegacao.js               Leitura e mudança das rotas
  eventos.js                 Cliques, formulários e alterações dos campos
  utilitarios.js             DOM, textos, dinheiro, datas e caminhos
  dados/                    Catálogo e pedidos fictícios
  servicos/                 Armazenamento, sacola, entrega, pedidos e anexos
  componentes/              Marca, cabeçalho, cartões, avisos e mensagens
  paginas/                  Início, catálogo, produto, fechamento e históricos
estilos/                    CSS legível, separado por área e responsividade
recursos/imagens/            Logo original e imagens ilustrativas
testes/                     Regressões locais e verificação no navegador
servidor.mjs                 Servidor HTTP opcional
```

Para entender por onde começar a leitura, veja [organização do código](ORGANIZACAO-DO-CODIGO.md). As funções e os trechos importantes estão comentados em português. A chave e o formato dos dados locais foram preservados para manter os pedidos, a sacola e os favoritos existentes.

Documentos de referência: [contexto e decisões](CONTEXTO-PROJETO.md), [guia de segurança](SEGURANCA.md) e [imagens ilustrativas](IMAGENS-ILUSTRATIVAS.md). O `checklist-reuniao.html` continua separado da loja.

## Repetir as verificações

Com Node.js 24 ou mais recente, execute:

```powershell
node testes/verificar-modulos.cjs
node testes/verificar-navegacao.cjs
```

O primeiro verifica módulos, referências, compatibilidade dos dados e operações locais sem abrir navegador. O segundo usa Chrome ou Edge instalado, com perfil temporário e janela oculta, para percorrer a interface. Não precisa instalar pacotes. Se o navegador estiver em outro local, informe o caminho em `NAVEGADOR_EXECUTAVEL` antes de rodar o segundo teste. Ele usa as portas locais 5188 e 9243; deixe-as livres e aguarde o encerramento antes de repetir.

Para conferir somente o endereço e a chave publicável do Supabase de desenvolvimento, execute `node testes/verificar-conexao-supabase.cjs`, com acesso à internet. O comando consulta as configurações públicas do Auth; não cria usuários, não envia SMS e não verifica RLS. Veja o resultado e os próximos passos em [integração com Supabase](INTEGRACAO-SUPABASE.md).

## Verificação realizada

Conferido em Chrome headless no Windows, com navegação real da interface: filtros e ordenação, mínimo de peças, cálculo do subtotal, regras de entrega, recuperação da sacola e do rascunho, criação de pedido, confirmação/reserva, bloqueio de estoque insuficiente, cancelamento com devolução, upload e rejeição de anexos inválidos, consulta pelo cliente e prévia do WhatsApp.

Foram verificadas páginas representativas em larguras de 320, 390, 768 e 1440 pixels, sem transbordamento horizontal da página. São simulações de tela; não substituem a avaliação em aparelhos físicos. A abertura direta do arquivo, o servidor HTTP e a navegação com armazenamento bloqueado também foram conferidos, sem erros de JavaScript ou recursos ausentes.

Não coloque dados reais de clientes nesta prévia. Antes de publicar a loja para vendas, conclua autenticação, permissões, armazenamento privado dos comprovantes, catálogo real e demais pendências registradas no contexto.

Tempo real entre aparelhos será implementado com Supabase. A prévia sincroniza apenas abas da mesma origem/navegador; as verificações locais não aprovam permissões de produção. Revise especialmente o cancelamento no Chrome e Safari do seu celular após esta atualização.

Na revisão de 28/10/2026, os testes foram ampliados para migração por cliente, preservação de cores/tecido nos pedidos, eventos de toque do Chromium e sincronização de todos os status e comprovante entre duas abas. Esses testes usam perfis isolados e dados fictícios; não acessam seu navegador pessoal.
