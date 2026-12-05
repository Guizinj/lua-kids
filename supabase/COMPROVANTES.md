# Comprovantes de despacho no Docker

**Conferência do usuário em 04/12/2026:** “funcionou ok” após o roteiro de teste dos comprovantes no site online. A interface está aceita por relato geral do usuário, sem detalhamento de cada etapa/formato/aparelho; isso encerra a pendência de conferência manual abaixo. Coleta periódica e resposta HTTP acima de 1 MB permanecem pendentes, sem ampliação da evidência automática nesta confirmação.

## Uso online habilitado em 04/12/2026

Revisão **20261204-5**: comprovantes habilitados no frontend e origem exata `https://guizinj.github.io` liberada na função já existente (versão 2/ACTIVE). Bucket continua privado. Nenhuma nova migração (16 online), publicação de função ou alteração de Auth/Twilio/CAPTCHA/estoque. `npm.cmd run comprovantes:habilitar-online -- habilitar|conferir` altera somente ORIGENS_LOJA e confere 19 indicadores de auditoria, preflight e recusa de origens indevidas. Vercel exige revisar sua origem exata quando houver domínio definido; não substituir a lista de origens sem preservar os destinos em uso.

Depois de o usuário publicar no GitHub Pages e atualizar cliente e administrador com **Ctrl+F5**:

1. No painel, abrir um pedido confirmado e anexar imagem fictícia JPG/PNG/WebP de até 1 MB.
2. Na conta dona do pedido, abrir os detalhes: Ver comprovante e Recolher comprovante. Recarregar também deve recuperar o anexo, sem armazenar a foto no navegador.
3. Substituir/remover pelo painel e conferir a atualização na cliente por Realtime. Outra conta não deve acessar o pedido ou o arquivo.

**Testes:** API hospedada com três contas temporárias marcadas (dona, outra cliente e administrador temporário), autenticadas por links administrativos em memória e verificação no Auth, sem enviar SMS/e-mail ou usar sessões do usuário. Dois pedidos históricos artificiais inseridos para testar arquivos, sem criar produto ou movimentar estoque real; esse arranjo não testa criação/confirmação comercial ou login celular/senha. PNG decodificado/regravado no runtime hospedado, JPEG público de 99 KB, leitura privada/dono/admin, recusa à outra conta/download direto/link assinado, CORS em navegador HTTPS isolado, substituição/remoção idempotente, arquivo forjado, versão antiga, revogação de administrador e sessão após logout exercitados. Fixtures próprias removidas e patrimônio anterior comparado. Sinais de atualização das contas existentes podem avançar; números de pedidos consumidos pelo teste não são restaurados. [Ativação/CORS](evidencias/20261204_comprovantes_ativacao.json), [testes autenticados](evidencias/20261204_comprovantes_autenticados_online.json).

**Limitação observada:** POST de 1.048.577 bytes não respondeu dentro do limite do teste na hospedagem, inclusive sem autenticação, enquanto 1 KB e JPEG de 99 KB sem sessão retornaram 401. Isso não prova recusa HTTP 413 hospedada. O frontend bloqueia arquivos acima de 1 MB antes do envio; a mesma recusa 413 foi conferida no Docker. [Diagnóstico de transporte](evidencias/20261204_comprovantes_limite_transporte.json). Nenhum limite foi elevado para contornar esse resultado.

Bateria local completa de comprovantes/API/interface também passou. O apoio do teste foi corrigido para abrir o seletor por clique antes de definir o arquivo no DevTools, exercitando a preservação do input durante foco/Realtime; o comportamento da loja não foi alterado. Sessões, fixtures e arquivos próprios foram limpos. Módulos e acesso online com SDK simulado aprovados. **Conferência final da interface hospedada pelo usuário ainda pendente.** Coleta periódica online permanece para a etapa posterior; a limpeza após operações continua existente. O restante do guia registra estados anteriores.

**Preparação online em 22/11/2026:** as duas migrações e a função `comprovantes` também foram aplicadas/publicadas no Supabase de desenvolvimento, sem copiar arquivos/contas/pedidos do Docker. Bucket privado vazio, função versão 1/ACTIVE e origem de navegador fechada com marcador `.invalid`, até confirmar o endereço HTTPS real. Nove auditorias (19 indicadores específicos dos comprovantes) e 24 chamadas diretas aprovadas: visitante sem acesso a um JPEG artificial existente, sem escrita/link/listagem e função recusando ausência de sessão/token inválido. Imagem branca 4x4/160 bytes criada do zero, removida e ausência conferida; catálogo/estoque e dados anteriores preservados. **A/B/admin, sessão/saída, decoder/upload/limites e uso legítimo no runtime hospedado continuam pendentes após o Verify.** Frontend segue no Docker; Realtime/coleta periódica somente locais. [Procedimento e conferência no painel](ONLINE-DESENVOLVIMENTO.md#comprovantes-preparados-em-22112026), [evidência](evidencias/20261122_comprovantes_online.json). Os registros abaixo descrevem a implementação e os testes locais anteriores.

Objetivo: o administrador anexa uma imagem ao pedido e somente o cliente daquele pedido ou um administrador ativo pode consultá-la. O arquivo informa o despacho; não comprova pagamento ou recebimento. Não altera status, estoque ou endereço. Comprovante obrigatório para envio ainda depende de decisão do dono.

**Etapa posterior em 21/11/2026:** limpeza periódica implementada/testada no Docker, além da coleta após operações. A cada 15 minutos, função exclusiva do servidor seleciona até 50 sobras, preserva referência atual/upload válido e confirma exclusão física pela API. Falhas, execução abandonada e arquivo que chega depois de removido são recuperáveis. [Funcionamento, auditoria, comandos e limitações](LIMPEZA-COMPROVANTES.md), [evidência da coleta](evidencias/20261121_limpeza_local.json). Realtime local já foi implementado/conferido em etapa própria: [guia](REALTIME.md). Os registros anteriores abaixo não ampliam o alcance para online/produção.

## Como funciona

`comprovantes_pedidos` guarda a referência atual, tamanho, hash e data; RLS permite leitura ao dono do pedido e à administração. Nenhuma conta do navegador, inclusive C, escreve essa tabela ou envia diretamente ao bucket. `comprovantes-despacho` é privado, separado das fotos públicas de produtos.

`functions/comprovantes/index.js` valida o JWT no Auth, a existência/validade da sessão e as permissões no banco. Consulta entrega a imagem com `Cache-Control: no-store`, após reconferir acesso e versão. Não cria URL pública ou assinada. O navegador mantém uma URL `blob:` temporária, revogada ao sair, trocar de conta, mudar de página ou ocultar a aba. Uma cópia já baixada por alguém autorizado não pode ser recolhida.

No envio, o servidor aceita JPG, PNG ou WebP de até 1 MB. Assinatura e tipo precisam coincidir; um decodificador raster explícito lê os pixels e grava JPEG sem os metadados originais. Resolução máxima: 4096 pixels por lado e 8 megapixels no total. A cópia gerada também precisa caber em 1 MB. Nome original não é usado como HTML, caminho ou nome de download. Formatos como SVG/PDF não são aceitos.

O banco cria uma intenção durável antes do upload. Administrador, pedido, versão esperada, operação, data, conclusão e hash ficam na trilha privada. Uma operação pendente por pedido, validade de cinco minutos e limite de **10 operações por hora e 30 por dia por administrador**; tentativas de imagem inválida também consomem cota. Resposta perdida pode ser conferida consultando o pedido. Identificador repetido não grava outra versão; versão antiga não substitui/remove a nova. Cancelamento ou revogação antes da conclusão impedem publicar o arquivo.

Substituição/remoção retiram a referência antiga. Coleta limitada roda após operações e, agora, periodicamente no Docker; usa trava na intenção para não apagar um upload sendo concluído. Falha/crash entre Storage e banco pode deixar arquivo sem uso inacessível. A intenção permite localizá-lo e recuperar a limpeza; arquivos sem trilha exigem revisão. Recuperação prolongada, carga/custos e operação online permanecem pendentes. Não prometer atomicidade entre banco e filesystem.

## Conferência na loja

**Correção de 21/11/2026:** a janela de arquivos fazia o site perder a seleção ao retomar o foco e atualizar o pedido. A revisão `20261121-2` preserva o campo durante a escolha e o libera ao selecionar/cancelar, sem reter a tela após mudar de conta/rota ou perder permissão. Atualize a página com Ctrl+F5. A versão exibida do comprovante também é conferida antes de substituir uma imagem. [Diagnóstico reproduzido](evidencias/20261121_seletor_comprovante_diagnostico.json), [regressão aprovada](evidencias/20261121_seletor_comprovante.json): imagem de 33.391 bytes, retorno de foco, upload único/download/hash pela API, cancelar/reabrir/substituir e saída/navegação. Diálogo real do Windows ainda depende de confirmação do usuário; o teste intercepta o seletor do navegador e dispara o retorno de foco. Não modifica as permissões ou limites do servidor.

1. Acesse [a loja local](http://127.0.0.1:5173), atualize com Ctrl+F5 e tenha um pedido fictício confirmado.
2. Entre com C: **+12025550103 / 112233**. Em Administração → pedido, use **Anexar foto do despacho**. Escolha uma foto fictícia JPG/PNG/WebP de até 1 MB.
3. Use **Ver comprovante** para abrir a imagem e **Recolher comprovante** para fechá-la. Abrir novamente faz outra consulta autenticada. Recarregue e confira novamente; substitua a imagem se quiser conferir essa ação.
4. Entre com o cliente do pedido em Meus pedidos e abra o comprovante. Outra conta não deve ver esse pedido nem arquivo.
5. Volte a C e experimente **Remover anexo**: Voltar conserva; confirmar remove. Consulte de novo pelo cliente.

Não usar comprovantes reais de clientes neste desenvolvimento. Os códigos fixos são exclusivos do Docker. Atualização automática entre navegadores já usa Realtime no modo local; verificação com aparelhos externos continua pendente.

## Implementação e validação

Migrações `20261121000000_criar_comprovantes_privados.sql` e `20261121000100_serializar_limpeza_comprovantes.sql`. Funções privilegiadas só executáveis pela credencial de servidor, mantida nas variáveis do ambiente da Edge Function. O frontend recebe somente chave publicável e sessão do usuário.

`npm.cmd run testar:comprovantes-local` passou em 21/11/2026, saída 0, com visitante/A/B/C, 149 chamadas diretas registradas de REST/Storage/Function e navegadores isolados. Nove auditorias: 19/16/16/14/17/15/14/13/13 indicadores verdadeiros. Inclui formatos reais/forjados, tamanho/resolução, seis substituições simultâneas, repetição/versão antiga, cotas, revogação/sessão encerrada e rede/troca de conta. Contratos internos do servidor conferiram conclusão recusada depois de coleta/expiração, cancelamento ou revogação entre etapas. Dados anteriores preservados, arquivos/fixtures removidos e sessões encerradas; captura visual 390/1440px revisada. Módulos (45) e navegação demonstrativa passaram. [Evidência com hashes, cenários e limites](evidencias/20261121_comprovantes_locais.json). Auditoria: `verificacoes/comprovantes_pedidos.sql`.

Biblioteca `@imagemagick/magick-wasm` **0.0.46**, fixada em `package-lock.json` para ferramentas/testes e no import da função. `magick.wasm` copiado do artefato x86 dessa versão; avisos/licenças em `functions/comprovantes/LICENCAS-IMAGENS.txt` e `LICENCA-MAGICK-WASM.txt`. Não é carregada no frontend. O exemplo oficial do Supabase usa essa biblioteca WASM; nesta implementação, formatos, dimensões, tamanho, autenticação, limpeza e acesso são restritos pelo código da loja.

Online: migrações, publicação da função, configuração `ORIGENS_LOJA`, acessos individuais/MFA, HTTPS, backups e acompanhamento de custos de Storage/Functions continuam pendentes. Não copiar a configuração local de Auth com números fixos para o online. Nenhum SMS, CAPTCHA, cobrança ou contratação é feito por essa etapa.

Referências consultadas em 21/11/2026: [bucket privado e RLS](https://supabase.com/docs/guides/storage/buckets/fundamentals), [validação de imagens em Edge Functions](https://supabase.com/docs/guides/functions/examples/image-manipulation), [cache e revogação](https://supabase.com/kb/troubleshooting/storage-private-bucket-files-still-accessible-after-remove-access-or-logout).
