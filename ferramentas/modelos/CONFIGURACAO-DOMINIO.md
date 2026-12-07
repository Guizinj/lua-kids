# Configurar a loja no domínio próprio

Esta pasta é uma distribuição estática. Somente `site/` deve ser entregue como conteúdo público. `vercel.json` configura a hospedagem; as instruções e o manifesto ficam fora da saída pública. Não envie a pasta inteira do desenvolvimento.

## Situação deste pacote

O domínio definitivo ainda não foi informado. O login real continua limitado ao endereço de testes já autorizado no código. Em outro endereço, a aplicação permanece demonstrativa; abrir a vitrine não comprova funcionamento de contas ou pedidos reais. Não liberar para clientes antes de configurar e testar o domínio.

Há uma pendência de homologação do processamento de imagens de comprovantes: a regressão local encontrou limite de CPU no serviço. Corrigir e repetir essa bateria antes de liberar essa função. Não aumentar limites nem remover validação para contornar a falha.

## Hospedagem e HTTPS

1. Na Vercel, importe somente a pasta desta distribuição, onde estão `vercel.json` e `site/`. Use um repositório separado com esse conteúdo ou a CLI nessa pasta. Não conecte o repositório inteiro de desenvolvimento como saída pública.
2. Framework: Other; Output Directory: `site`. Instalação e build vazios, já configurados. Não precisa de Docker, npm install ou CLI do Supabase na hospedagem estática.
3. Adicione o domínio em Settings → Domains e configure no registrador os registros DNS indicados pela Vercel. Não inventar IPs: usar os valores fornecidos ao projeto.
4. Escolha a versão principal com ou sem `www`; redirecione a outra para ela e confirme o certificado HTTPS.
5. Em outra hospedagem estática, sirva somente o conteúdo de `site/` e aplique os cinco cabeçalhos de `vercel.json` no servidor. A CSP do HTML, sozinha, não protege contra enquadramento em outro site.

## Autorizar o endereço exato

Faça as mudanças nos arquivos de origem do projeto e gere novamente a distribuição. Alterações diretamente nesta cópia serão substituídas na próxima geração.

- Em `js/configuracao-autenticacao.js`, autorize a origem HTTPS e o caminho exatos do domínio escolhido.
- Em `js/servicos/autenticacao.js`, atualize a segunda guarda para a mesma origem/caminho. Preserve as verificações de projeto, chave publicável, CAPTCHA e ambiente. Não liberar qualquer domínio, curinga ou apenas conferir se é HTTPS.
- No Cloudflare Turnstile, cadastre o hostname do domínio, sem protocolo ou caminho. Mantenha CAPTCHA habilitado no Supabase e use a sitekey pública correspondente. A Secret key é configurada somente no painel do Supabase.
- No Supabase Auth → URL Configuration, revise Site URL e as Redirect URLs realmente usadas, com endereços exatos de produção. Não transferir para a nuvem as configurações do Docker ou OTPs fixos.
- Na configuração privada das funções de comprovantes, adicione a origem HTTPS exata em `ORIGENS_LOJA`. Preserve somente as outras origens que ainda precisarem de acesso. Não adicionar `*`.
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
- [Domínios na Vercel](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
- [Hostnames do Turnstile](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
- [URLs do Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)
- [CAPTCHA no Supabase](https://supabase.com/docs/guides/auth/auth-captcha)
