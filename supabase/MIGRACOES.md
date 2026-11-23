# Primeira migração · ficha do cliente

Arquivo: `migrations/20261119000000_criar_perfis_clientes.sql`.

**Aplicação online em 19/11/2026:** além dos testes locais descritos abaixo, a mesma migração foi aplicada no projeto online de desenvolvimento, após login e simulação, conforme [ONLINE-DESENVOLVIMENTO.md](ONLINE-DESENVOLVIMENTO.md). Histórico único, tabela vazia, auditoria de permissões e recusa de leitura anônima por API conferidos; testes autenticados A/B online continuam pendentes. [Evidência](evidencias/20261119_perfis_online.json).

## Objetivo e participação

Guardar o nome associado à identidade do login e impedir acesso às fichas alheias. O agente prepara/aplica/testa somente no Docker local. O usuário mantém Docker Desktop aberto e acompanha os resultados; não precisa copiar SQL no painel hospedado nem fornecer senha. Esta etapa não integra a interface.

## Dados e permissões

| Campo/operação | Regra |
| --- | --- |
| `id` | UUID do Supabase Auth; padrão vem da sessão, sem poder trocar o dono da ficha. |
| `nome` | Texto opcional, de 1 a 120 caracteres quando preenchido, sem espaços nas pontas. Ausente indica informação a pedir no fechamento. |
| `criado_em` | Data gerada pelo banco; cliente não pode informar ou alterar. |
| Consultar | Cliente autenticado vê apenas a própria ficha. Visitante não tem acesso. |
| Criar | Cliente pode criar somente a ficha ligada ao próprio ID. |
| Alterar | Cliente pode alterar somente o nome da própria ficha. |
| Excluir | Não concedido ao cliente nesta etapa. Exclusão de conta exigirá fluxo separado. |

O telefone confirmado pertence ao Auth; não é duplicado como campo editável do perfil. A ficha não é criada automaticamente ao cadastrar no Auth: depois de entrar, a futura integração consultará e criará a ficha, se faltar. Não há trigger que possa impedir o cadastro no Auth.

RLS está habilitado e forçado. Concessões por coluna impedem alterar identidade/data. As políticas usam `auth.uid()`; metadados editáveis do usuário não concedem privilégio. Isso segue a documentação de [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) e [permissões por coluna](https://supabase.com/docs/guides/database/postgres/column-level-security).

Não há permissão administrativa nesta migração, campo de papel ou função privilegiada. Operadores do banco, superusuários e chaves com bypass de RLS exigem controle separado; não podem ser usados pelo frontend. Pedidos, anexos, endereços e demais tabelas ficam para etapas posteriores.

## Aplicar e testar somente localmente

Com o ambiente iniciado conforme `LEIA-ME.md`:

```powershell
npm.cmd run banco:migrar
npm.cmd run testar:perfis-locais
```

`banco:migrar` confere API/banco em `127.0.0.1:54321/54322` antes de executar `db push --skip-vault --yes`. Na CLI 3.2.0 fixada, o destino padrão é local; o script não aceita argumentos para escolher outro destino e não usa `--remote`. Não reseta o banco nem importa seed. Consulte os [destinos da CLI](https://supabase.com/docs/guides/local-development/local-and-hosted-projects).

O teste usa chave publicável e duas sessões de números fictícios locais, sem credenciais privilegiadas. Verifica visitante, acesso próprio, leitura/listagem/alteração alheias, criação com dono forjado, identidade/data imutáveis, exclusão negada, nome inválido e ausência de nome. Também tenta elevar acesso com metadados editáveis (renovando o JWT para incluir a tentativa) e uma coluna administrativa inexistente. Um filtro amplo continua atingindo apenas a própria ficha; o ambiente também recusa UPDATE sem filtro. Sessões são encerradas ao terminar.

Para conferir os metadados de permissões e RLS como operador local, sem simular cliente:

```powershell
npm.cmd run supabase -- db query --read-only --file supabase/verificacoes/perfis_clientes.sql
```

Todas as colunas dessa consulta devem retornar `true`; isso complementa os testes reais pela API.

São criadas/atualizadas somente duas fichas de teste do Auth local, com nomes próprios desta verificação. O teste é repetível sem apagar o banco; aguardar pelo menos 60 segundos entre solicitações de OTP para os mesmos números. Esses registros não vêm dos perfis demonstrativos da loja.

## Histórico e recuperação

A CLI registra a versão aplicada em `supabase_migrations.schema_migrations`. Uma nova execução não deve reaplicar a mesma migração. Alterações futuras entram em novos arquivos, sem reescrever migrações já publicadas. Parar o ambiente preserva dados. Não usar `db reset` nem apagar volumes para corrigir uma falha sem avaliar a perda dos registros locais; preparar cópia/recuperação antes de mudanças destrutivas. Nada foi publicado no banco hospedado nesta etapa.

Em 19/11/2026, aplicação/repetição da migração e teste completo de perfis passaram (saída 0). Auditoria retornou 13 indicadores `true`, e o histórico contém a versão uma única vez. O teste dos módulos da loja também passou. Ambiente parado ao terminar, preservando as fichas fictícias; portas sem listeners. Nada publicado na nuvem.

Resultados e limites: `../INTEGRACAO-SUPABASE.md`. Proteções de produção: `../SEGURANCA.md`.
