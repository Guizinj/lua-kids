# Favoritos salvos na conta · ambiente local

Implementado e testado em 19/11/2026, somente no Supabase do Docker. A lista da conta passa a vir do banco, mantendo os corações e os cartões existentes. Não depende de envio de SMS real.

## O que muda para a pessoa

- **Visitante:** continua guardando uma seleção neste navegador. A página oferece o acesso à conta.
- **Cliente conectado:** guardar/remover só confirma sucesso depois da resposta do banco. Recarregar ou entrar em outro navegador recupera a lista da conta.
- As listas de visitante e da conta são separadas. Listas antigas da demonstração não são importadas, nem mescladas automaticamente ao entrar.
- Sair esconde a lista da conta e volta à seleção do visitante. Reiniciar a demonstração não apaga favoritos do banco.
- Falha de escrita conserva a seleção confirmada; falha de leitura oferece nova tentativa na página Favoritos. Não usa a lista demonstrativa como alternativa.
- Outra aba da mesma origem recebe um aviso para reler sua própria lista. Outro navegador consulta ao entrar/recarregar/retomar foco; não há assinatura Realtime entre aparelhos.
- A integração só funciona no modo com Auth e catálogo reais locais. Arquivo/servidor padrão e `--catalogo-demo` conservam os favoritos demonstrativos.

## Como o banco protege a lista

Migração aditiva [20261119000500](migrations/20261119000500_criar_favoritos_clientes.sql), aplicada somente no Docker, sem reset, seed ou alteração de migrações anteriores. `favoritos_clientes` guarda:

| Coluna | Finalidade |
| --- | --- |
| `cliente_id` | Identidade vinculada a `auth.users`, conferida pelas políticas RLS. |
| `produto_id` | Modelo existente em `produtos`; novas inclusões exigem produto publicado. |
| `criado_em` | Data gerada pelo banco, sem permissão de informar/editar pelo cliente. |

O par cliente/produto é a chave primária: não permite favoritos duplicados na conta. RLS está habilitado e forçado, com três políticas independentes: consultar, inserir e remover registros próprios. Visitante não tem concessões. Cliente pode inserir apenas identidade/produto; não há UPDATE ou privilégios administrativos. Informar outro dono no corpo não amplia acesso. Exclusão com filtro amplo continua limitada à própria conta. Um favorito próprio pode ser removido mesmo se o modelo sair da vitrine; a interface lista os modelos atualmente disponíveis no catálogo. Exclusão do usuário/produto remove as respectivas referências em cascata.

Referências consultadas: [RLS por operação](https://supabase.com/docs/guides/database/postgres/row-level-security) e [permissões por coluna](https://supabase.com/docs/guides/database/postgres/column-level-security). A configuração é complementada por testes diretos, conforme [SEGURANCA.md](../SEGURANCA.md).

## Arquivos e estados da interface

- `js/servicos/favoritos-dados.js`: leitura paginada e INSERT/DELETE pelo SDK com filtro explícito do dono. Duplicata criada por outra aba é confirmada por SELECT, sem conceder UPDATE/upsert.
- `autenticacao.js`: mantém o cliente SDK privado; fornece as operações com identidade e geração da conta conferidas antes/depois da gravação.
- `favoritos.js`: lista confirmada só em memória por sessão. Descarta respostas antigas após troca de conta; serializa alterações e bloqueia os corações durante leitura/gravação.
- Cards, detalhe, cabeçalho, Favoritos e contador em Meus pedidos consultam o serviço. Mapas antigos do navegador são preservados e não viram fonte para a lista do banco.
- `aplicacao.js` atualiza as telas correspondentes; consulta de favoritos não reconstrói o formulário de fechamento. Sacola e regras comerciais não foram alteradas.

Nenhuma credencial privilegiada foi adicionada ao frontend. O operador de teste lê a credencial local só em memória para fixtures, auditorias e restauração; as operações de cliente testadas usam chave pública e sessões individuais.

## Testes executados

```powershell
npm.cmd run testar:favoritos-local
node testes/verificar-modulos.cjs
node testes/verificar-navegacao.cjs
```

O teste principal verifica API de visitante/A/B, criação com dono forjado, leitura/exclusão alheia, filtro amplo, data imutável, UPDATE negado, duplicata, produto inválido/rascunho, remoção de modelo ocultado e cascata. Metadados administrativos em JWT renovado não concedem acesso; JWT adulterado é recusado. Auditoria [favoritos_clientes.sql](verificacoes/favoritos_clientes.sql): 15 indicadores `true`; catálogo/perfis/endereços mantêm 14/13/13.

Interface verificada em navegadores isolados: guardar/remover, recarga, outro navegador sem armazenamento da loja, outra aba, falhas de leitura/escrita, recuperação, respostas atrasadas durante troca A/B, duplicata de outra aba, saída, reinício demonstrativo, sacola e 390/1440px sem transbordamento. Os dois OTPs fictícios são solicitados pela API local; as sessões são reutilizadas só em memória para evitar envios desnecessários. Catálogo/fotos/favoritos anteriores são conferidos e restaurados ao terminar; somente as sessões do teste são encerradas. Não elevar limites de OTP para repetir o teste.

[Evidência e limites](evidencias/20261119_favoritos_locais.json). A simulação de falha/atraso verifica comportamento da interface; a evidência de autorização vem das chamadas diretas. Capturas em `.cache/favoritos-conta-390.png` e `.cache/favoritos-conta-1440.png`, revisadas visualmente. Emulação não substitui aparelho físico. Nenhuma evidência de produção, SMS, CAPTCHA, custos, pedidos oficiais ou administração foi promovida a verificada.

## Sua conferência

**Conferência registrada em 20/11/2026:** usuário respondeu “conferido” após receber o roteiro local. Etapa aceita; o relato não especificou todos os percursos e não substitui nem amplia a evidência automatizada de API/segurança.

1. Com Docker e a loja local abertos, entrar em <http://127.0.0.1:5173/#/entrar> e atualizar com Ctrl+F5.
2. Usar A: `+12025550101`, código `246810`. Guardar um produto no coração e abrir Favoritos.
3. Recarregar: o produto continua salvo. Montar uma sacola, sair e entrar novamente: a sacola permanece e a conta recupera seus favoritos.
4. Sair e entrar em B: `+12025550102`, código `135790`. A lista de A não deve aparecer. Se B já tiver favoritos próprios, eles permanecem.

Os números/códigos servem apenas neste desenvolvimento local. O projeto online não recebeu a tabela, o catálogo ou os registros desta etapa. A futura aplicação online precisará levar primeiro as migrações do catálogo, por causa da referência a `produtos`, e terá conferências próprias. Twilio/CAPTCHA continuam na etapa adiada pelo usuário.
