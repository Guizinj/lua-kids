# Configurar o endereço da loja na Vercel

Esta pasta é uma distribuição estática. Somente `site/` deve ser entregue como conteúdo público. `vercel.json` configura a hospedagem; as instruções e o manifesto ficam fora da saída pública. Não envie a pasta inteira do desenvolvimento.

## Situação deste pacote

O usuário publicou em `https://lua-kids.vercel.app/` em 09/12/2026. Esse é o endereço de teste escolhido antes de adquirir domínio próprio. As duas guardas deste pacote autorizam somente essa origem com caminho `/` ou `/index.html`, além do endereço anterior `https://guizinj.github.io/lua-kids/`. Não liberar qualquer subdomínio `*.vercel.app` nem URLs de prévias automaticamente.

O pacote contém a proteção adicional que mantém a página oculta dentro de outro site, inclusive com scripts bloqueados, e os cabeçalhos `frame-ancestors 'none'`/`X-Frame-Options: DENY`. Na Vercel, preservar os dois cabeçalhos. Depois da publicação, conferir a resposta HTTPS real e a abertura normal no endereço escolhido.

A primeira versão publicada ainda tem as guardas anteriores, restritas ao GitHub Pages. Este pacote atualizado precisa ser enviado novamente ao mesmo projeto da Vercel pelo usuário, após as configurações dos serviços. O usuário confirmou ter salvo Turnstile, URLs do Auth e ORIGENS_LOJA. Consulta pública confirmou que a Vercel foi aceita para comprovantes, dois domínios indevidos foram recusados e o acesso sem login continua bloqueado. O endereço antigo do GitHub retornou 403 nessa consulta; a preservação dele no serviço não foi confirmada. Abrir a vitrine não comprova funcionamento de contas ou pedidos reais. O usuário fará as etapas pessoalmente; nenhum painel foi alterado pela geração do pacote.

Há uma pendência de homologação do processamento de imagens de comprovantes: a regressão local encontrou limite de CPU no serviço. Corrigir e repetir essa bateria antes de liberar essa função. Não aumentar limites nem remover validação para contornar a falha.

## Hospedagem e HTTPS

1. Na Vercel, envie somente a pasta desta distribuição, onde estão `vercel.json` e `site/`, pelo fluxo manual que o usuário já utiliza para atualizar o mesmo projeto. Repositório separado ou CLI são alternativas. Não conecte o repositório inteiro de desenvolvimento como saída pública.
2. Framework: Other; Output Directory: `site`. Instalação e build vazios, já configurados. Não precisa de Docker, npm install ou CLI do Supabase na hospedagem estática.
3. Adicione o domínio em Settings → Domains e configure no registrador os registros DNS indicados pela Vercel. Não inventar IPs: usar os valores fornecidos ao projeto.
4. Escolha a versão principal com ou sem `www`; redirecione a outra para ela e confirme o certificado HTTPS.
5. Em outra hospedagem estática, sirva somente o conteúdo de `site/` e aplique os cinco cabeçalhos de `vercel.json` no servidor. A CSP do HTML, sozinha, não protege contra enquadramento em outro site.

## Atualizar o projeto existente

O usuário informou que consegue atualizar manualmente pela pasta, mantendo `https://lua-kids.vercel.app/`. Seguir esse fluxo conhecido. A CLI não é uma exigência desta entrega.

Enviar a pasta `publicacao/` atualizada, com `vercel.json` ao lado de `site/`. A saída pública continua sendo somente `site/`. A publicação precisa usar os arquivos atuais desta distribuição; a raiz inteira de desenvolvimento não faz parte da entrega.

Depois de concluir a atualização, abrir `https://lua-kids.vercel.app/`, recarregar com Ctrl+F5 e conferir a versão dos arquivos, os cabeçalhos e o login real. As alterações nos painéis de Cloudflare/Supabase não substituem essa atualização dos arquivos.

## Autorizar o endereço exato

Faça as mudanças nos arquivos de origem do projeto e gere novamente a distribuição. Alterações diretamente nesta cópia serão substituídas na próxima geração.

- As guardas em `js/configuracao-autenticacao.js` e `js/servicos/autenticacao.js` já estão preparadas para `https://lua-kids.vercel.app` com caminho `/` ou `/index.html`. Para outro endereço futuro, atualizar as duas, preservando as verificações de projeto, chave publicável, CAPTCHA e ambiente. Não liberar qualquer domínio, curinga ou apenas conferir se é HTTPS.
- No Cloudflare Turnstile, abra o widget existente da Lua Kids → Settings → Hostname Management → Add Hostnames. Adicione `lua-kids.vercel.app`, sem protocolo ou caminho, preservando `guizinj.github.io` enquanto o endereço antigo for usado. Mantenha CAPTCHA habilitado no Supabase e a mesma sitekey pública. Não recriar o widget nem trocar a Secret key por causa do novo endereço.
- No Supabase Auth → URL Configuration, use `https://lua-kids.vercel.app/` como Site URL quando esse for o endereço principal. Revise as Redirect URLs realmente usadas, com endereços exatos; preserve o endereço anterior se continuar em uso. Não transferir para a nuvem as configurações do Docker ou OTPs fixos.
- Na configuração privada das funções de comprovantes, adicione `https://lua-kids.vercel.app` em `ORIGENS_LOJA`, sem barra final. Para manter os dois endereços conhecidos, o valor é `https://guizinj.github.io,https://lua-kids.vercel.app`. Preserve somente as outras origens que ainda precisarem de acesso. Não adicionar `*` nem usar a ferramenta antiga que presume 16 migrações e sobrescreve a lista com apenas a origem antiga.
- Usando o mesmo projeto Supabase, catálogo, contas e pedidos continuam no banco existente. Não importar seed, resetar o banco ou reaplicar migrações por causa da troca de domínio. Outro projeto exige migração separada e conferida.
- A CSP já limita serviços externos. Mudanças de projeto Supabase ou serviços exigem revisar também a CSP e gerar novamente os cabeçalhos; não adicionar `unsafe-inline`, `unsafe-eval` ou curingas.

## Conferir antes de liberar

- No domínio HTTPS: cadastro, CAPTCHA, confirmação inicial, login com senha, saída e recuperação.
- Pedido → atendimento pelo WhatsApp → confirmação → pagamento manual → preparação → entrega. Verificar subtotal, destino do WhatsApp e motivos de cancelamento/correção.
- Duas contas de cliente isoladas, administrador autorizado, atualização entre abas e reconexão.
- Galeria/swipe, sacola, endereço, rastreio válido/ausente e visual no celular.
- Upload, leitura e remoção de comprovante privado, respeitando as permissões, após resolver a pendência de processamento.
- CSP e os demais cabeçalhos na resposta HTTPS; ausência de bloqueios indevidos no console. Confirmar que instruções, manifesto, arquivos internos e backups não são publicados.

## Informações públicas e privadas

URL e chave publicável do Supabase, sitekey do Turnstile, telefone comercial, código do frontend e imagens públicas são necessários ao navegador e ficam visíveis. A proteção dos dados depende das regras do banco/API e da sessão autenticada.

Nunca incluir Auth Token da Twilio, Secret key do Turnstile, chave secreta/service role do Supabase, tokens de sessão, senhas, `.env`, dumps, backups, contas ou pedidos em arquivos de publicação. Esses segredos ficam nos painéis/serviços privados. A geração faz uma busca por padrões conhecidos; isso não garante detectar todo tipo de segredo ou dado pessoal inserido manualmente no código.

## Referências oficiais

- [Configuração estática da Vercel](https://vercel.com/docs/project-configuration/vercel-json)
- [Atualizações após o Vercel Drop](https://vercel.com/kb/guide/vercel-drop-vs-netlify-drop#update-a-site-by-dropping-again)
- [Vincular pasta ao projeto Vercel](https://vercel.com/docs/cli/link)
- [Domínios na Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
- [Hostnames do Turnstile](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
- [URLs do Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)
- [CAPTCHA no Supabase](https://supabase.com/docs/guides/auth/auth-captcha)
