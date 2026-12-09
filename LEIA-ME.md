# Lua Kids

Loja de moda infantil no atacado em HTML, CSS e JavaScript, com Supabase para autenticação, pedidos, estoque, entrega e comprovantes.

Para apagar os dados de teste e escolher os administradores, siga o [guia de manutenção manual](supabase/manutencao/LEIA-ME.md). Os SQLs preservam produtos, fotos e configurações; os arquivos de exclusão são destinados exclusivamente à base em que todos os pedidos e contas atuais foram confirmados como testes.

Reforço de 09/12/2026: sessão ativa em todos os acessos privados da loja; limites de novos pedidos por conta; proteção adicional contra enquadramento e pacote com cabeçalhos para Vercel. Resultado e limites em [SEGURANCA.md](SEGURANCA.md). A preparação da mudança para Vercel foi escolhida pelo usuário; publicação e autorização do novo endereço ainda são etapas separadas.

Para verificar esse reforço com Docker local ativo, execute sequencialmente `npm.cmd run testar:reforco-seguranca`, `npm.cmd run testar:limite-pedidos-interface` e `npm.cmd run testar:enquadramento`. `npm.cmd run seguranca:online -- simular` confere a única nova migração sem alterar o banco hospedado; `aplicar` registra backup das definições e confere preservação dos dados. Não usar as ferramentas antigas de promoção de pagamentos para aplicar esta etapa: elas conferem o histórico anterior de 18 migrações.

## Trabalhar no ambiente local

Requisitos: Node.js 24 ou superior, Docker Desktop, Chrome ou Edge para os testes de interface.

```powershell
npm ci
npm.cmd run banco:iniciar
npm.cmd run loja:local
```

Abra http://127.0.0.1:5173/. Use Ctrl+F5 depois de atualizar os arquivos. Se o servidor já estiver aberto, não inicie outra instância na mesma porta.

Após mudar a CSP ou o código do servidor, reinicie o servidor local. A política pública não contém permissão de loopback; `--login-local` fornece a política correspondente ao Docker na resposta HTTP.

Contas e códigos exclusivos do Docker: [LOGIN-LOCAL.md](LOGIN-LOCAL.md). Não enviar esses dados à nuvem. A conta administrativa pode abrir http://127.0.0.1:5173/#/painel.

## Fluxo atual

1. A cliente registra o pedido e inicia o atendimento pelo WhatsApp com o resumo.
2. A loja confirma a disponibilidade e reserva o estoque.
3. O pedido fica aguardando pagamento.
4. O administrador confere o recebimento no banco e registra o pagamento.
5. Preparação, envio e entrega seguem pelo painel; cliente acompanha pelo site.

Envio do WhatsApp e confirmação de pagamento são manuais. Caruaru/PE tem entrega gratuita; transporte para outras cidades é combinado à parte. Código/link de rastreio são informados pela loja. [Detalhes e limites do pagamento](supabase/PAGAMENTOS.md).

## Estrutura necessária

| Caminho | Finalidade |
| --- | --- |
| index.html, js/, estilos/, recursos/ | Site e suas dependências públicas, imagens, fonte e licenças |
| servidor.mjs | Servidor local e configuração isolada do Docker |
| catalogo/recebidos/ | Cadastros e fotos de origem dos produtos; usados pelas ferramentas de cadastro |
| supabase/migrations/ | Histórico SQL completo para construir e atualizar o banco |
| supabase/functions/ | Acesso privado a comprovantes e serviço de limpeza |
| supabase/verificacoes/ | Auditorias de permissões e integridade |
| supabase/evidencias/ | Resultados dos testes e bases de conferência das ferramentas |
| supabase/preparacoes/ | Configuração parcial para operações online específicas |
| ferramentas/ | Operação local, preparação de migrações e geração dos pacotes |
| testes/ | Regressões de interface, isolamento e operações do banco |
| package.json, package-lock.json, node_modules/ | Comandos e dependências do desenvolvimento |
| .git/ | Histórico do projeto e recuperação de versões |
| publicacao/ | Distribuição gerada: site mínimo, configuração Vercel e instruções do domínio; ignorada pelo Git |
| deploy/ | ZIP atual da distribuição; ignorado pelo Git |
| .cache/ | Backups privados de recuperação; testes e ferramentas recriam seus temporários quando necessário |

As imagens ilustrativas ainda são referenciadas pelo modo demonstrativo e pelo tratamento de imagens ausentes. Fotos originais do catálogo, SDK, fonte, bibliotecas de imagem e respectivas licenças fazem parte das dependências. Não excluir migrações antigas ou evidências usadas pelas ferramentas.

## Conferir alterações

```powershell
npm.cmd run testar:modulos
npm.cmd run testar:captcha
npm.cmd run testar:acesso-online
```

Os comandos acima verificam código e contratos simulados, sem gravar no banco online. Para alterações no fluxo real local, com Docker ativo:

```powershell
npm.cmd run testar:contato-local
npm.cmd run testar:pagamento-local
```

Execute as baterias que gravam fixtures uma por vez. Elas verificam o destino local e removem seus próprios registros. Testes online são operações separadas; não executá-los como parte de uma limpeza de arquivos.

## Publicação futura

Reforço de segurança de 07/12/2026: CSP no HTML e cabeçalhos no pacote Vercel, sem alterar o banco hospedado. Testes reproduzíveis:

```powershell
npm.cmd run testar:seguranca-interface
npm.cmd run testar:seguranca-interface -- --catalogo-publico
npm.cmd run testar:permissoes-leitura
npm.cmd run testar:permissoes-leitura -- --online
```

O último comando consulta apenas metadados de permissões e recusas anônimas no projeto conhecido, sem criar contas ou modificar pedidos. Testes autenticados que gravam fixtures continuam exclusivos do Docker e devem rodar sequencialmente. Resultados, pendências e alcance: [guia de segurança](SEGURANCA.md).

O usuário publica o GitHub Pages. O código público de acesso autoriza https://guizinj.github.io/lua-kids/. O banco online não recebe as configurações de teste do Docker.

**Migração de pagamento concluída em 05/12/2026; banco online com 18 migrações.** Após a publicação pelo usuário, 61 arquivos de interface foram conferidos e as duas migrações aplicadas. Nove conjuntos de auditoria, com 132 indicadores, passaram; teste transacional revertido confirmou pagamento, motivos, isolamento e permissões. Contas, estoque, dados anteriores e numeração preservados; nenhum SMS ou WhatsApp enviado. [Evidência](supabase/evidencias/20261205_pagamentos_online.json).

A interface confirma o contrato do banco antes de habilitar pagamento, motivos e convite de WhatsApp. O navegador publicado abriu catálogo/tela de senha sem exceções; a conferência autenticada do fluxo nas contas de teste ainda depende do usuário. Abra a loja com Ctrl+F5 antes de conferir.

Ordem usada na promoção e mantida para futuras atualizações de contrato:

1. Gerar o pacote com `npm.cmd run github:preparar` e publicar o **conteúdo de site/** no GitHub Pages.
2. Conferir a publicação com `npm.cmd run pagamentos:online -- conferir-publicacao`.
3. Concluir a migração com `npm.cmd run pagamentos:online -- aplicar`. A ferramenta exige os arquivos publicados iguais aos locais, simula apenas as duas migrações novas, salva backup privado e audita o resultado. Não aplica as quatro migrações de coleta, seed ou configuração do Docker.
4. Conferir pedido → confirmação → pagamento → preparação/entrega nas contas de teste hospedadas. Nenhum teste SQL substitui esta conferência no navegador.

A simulação somente leitura continua disponível em `npm.cmd run pagamentos:online -- simular`. Detalhes em [Pagamento e WhatsApp](supabase/PAGAMENTOS.md).

Para preparar a pasta separada e o ZIP atualizados, sem publicar ou alterar o banco:

```powershell
npm.cmd run publicacao:preparar
npm.cmd run testar:publicacao
```

O comando atualiza **publicacao/** e **deploy/Lua-Kids-vercel.zip**. `vercel:preparar` continua como atalho para a mesma geração. Gere novamente após alterar arquivos públicos e antes de cada entrega; não edite a cópia gerada. `testar:publicacao` verifica hashes, arquivos permitidos, cabeçalhos e recusa de credenciais fictícias, sem rede/banco.

Em publicacao/, somente **site/** é a saída pública. **CONFIGURACAO.md** explica domínio/DNS/HTTPS, as duas guardas de origem, Turnstile, Supabase Auth, CORS de comprovantes e os testes antes da liberação. Os identificadores e chaves publicáveis necessários ao navegador acompanham o frontend; segredos, backups, ferramentas, migrações e evidências não entram. A busca por padrões de segredos é uma proteção adicional e não detecta todo tipo de informação sensível.

O endereço de teste escolhido é `https://lua-kids.vercel.app/`. O usuário atualizou manualmente o site e os 75 arquivos publicados correspondem ao pacote preparado, com os cinco cabeçalhos preservados. As duas guardas de login autorizam essa origem exata; navegador isolado exibiu o formulário real online, API do Turnstile carregada e nenhuma violação de CSP ou erro JavaScript. CORS dos comprovantes aceitou Vercel e GitHub após ajuste do usuário e recusou domínios indevidos/acesso sem login. O usuário confirmou login e envio/abertura de comprovante na Vercel. API e interface de comprovantes passaram separadamente no Docker, mas a execução conjunta voltou a atingir limite de CPU; essa condição permanece uma ressalva, conforme [COMPROVANTES.md](supabase/COMPROVANTES.md). Seguir o fluxo manual de publicação que o usuário já utiliza, sem exigir terminal/CLI. Esses testes não certificam capacidade para qualquer carga nem autorizam login em qualquer domínio. Nunca publique a pasta inteira de desenvolvimento. O pacote fica ignorado neste repositório para evitar duplicatas acidentais.

## Referências

- [Estado atual e continuidade](CONTEXTO-PROJETO.md)
- [Organização do código](ORGANIZACAO-DO-CODIGO.md)
- [Segurança](SEGURANCA.md)
- [Banco local e migrações](supabase/LEIA-ME.md)
- [Histórico de preparação online](supabase/ONLINE-DESENVOLVIMENTO.md)
- [Pagamento e WhatsApp](supabase/PAGAMENTOS.md)
- [Proveniência das imagens](IMAGENS-ILUSTRATIVAS.md)
- [Recuperação da versão inicial pelo Git](RESTAURACAO.md)
