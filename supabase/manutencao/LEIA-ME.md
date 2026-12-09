# Limpar testes e escolher administradores

Estes arquivos foram preparados a pedido do usuário, que confirmou que todos os pedidos e todas as contas atuais são de teste. Os scripts 01 e 02 apagam os dados de verdade ao terminar com sucesso. Não têm botão de desfazer e não devem ser usados depois que houver dados que você queira manter.

O agente preparou os arquivos para execução manual. Nada deve ser executado automaticamente no banco hospedado.

1. Abra o projeto da **Lua Kids** no painel do Supabase. Confirme o projeto: `emzmtlpibcripzhzgrgx`. Entre em **SQL Editor**, abra uma consulta nova, cole o conteúdo de `00_conferir_dados_de_teste.sql` e clique em **Run**. Ele só consulta os dados. As consultas retornam contagens, contas, pedidos por situação e estoque a devolver.
2. Feche as abas da loja e peça que ninguém faça testes enquanto limpa. Em **Storage**, abra **comprovantes-despacho** e apague os arquivos de comprovantes de teste, incluindo os que estiverem dentro de pastas. Mantenha o bucket. Preserve o bucket **fotos-produtos**, que contém a vitrine. Apague os arquivos pelo painel: um `DELETE` em `storage.objects` apaga só os registros do banco e pode deixar o arquivo armazenado. [Orientação oficial do Supabase](https://supabase.com/docs/guides/storage/management/delete-objects).
3. Em uma consulta nova no SQL Editor, cole e execute o arquivo inteiro `01_apagar_pedidos_de_teste.sql`. Ele devolve o estoque descontado por reservas que ainda não foram devolvidas e apaga os pedidos junto com os itens, entregas, registros de pagamento e outros históricos ligados a eles. Cancelamentos que já devolveram estoque não devolvem outra vez. O próximo pedido passa a ser **LK-1**. Produtos, fotos, contas e configurações continuam.
4. Em outra consulta nova, execute o arquivo inteiro `02_apagar_contas_de_teste.sql`. Ele apaga todas as contas da loja, as permissões de ADM e os dados ligados a essas contas: nomes de perfil, endereços, favoritos, sessões e avisos. Isso não apaga sua conta de dono no painel Supabase nem na Vercel. Se uma conta ainda for dona de arquivos no Storage, o script interrompe antes de apagar; confira a propriedade, sem apagar fotos da vitrine por tentativa. [Orientação oficial sobre exclusão de usuários](https://supabase.com/docs/guides/auth/managing-user-data#deleting-users).
5. Abra `https://lua-kids.vercel.app/`, saia da conta antiga se ela ainda aparecer e recarregue a página. Vá em **Entrar → Criar conta**, confirme o celular pelo código recebido e crie sua senha. Cada pessoa deve criar a própria conta. Todas começam como clientes comuns.
6. Execute novamente o arquivo **00**, que é somente consulta. Na lista de contas, copie o **ID** da pessoa que terá ADM. Abra o arquivo **03**, substitua `COLE_O_ID_DA_CONTA_AQUI` pelo ID completo e deixe `v_tornar_administrador boolean := true`. Execute esse arquivo no SQL Editor. Repita somente para as pessoas escolhidas. Para retirar ADM depois, use o mesmo ID e troque `true` por `false`; a conta continua existindo como cliente.

Se um SQL mostrar erro, leia a mensagem antes de continuar. As alterações dos scripts 01 e 02 ficam juntas em uma transação: se a operação falhar antes do `commit`, ela é revertida. Se a consulta deixar uma transação aberta após erro, execute `rollback;` antes de tentar outra vez.

Depois de conceder ou retirar ADM, recarregue a loja ou saia e entre novamente para conferir. Ter uma conta de login e ter permissão administrativa são coisas diferentes. Não compartilhe senha; cada pessoa usa a sua. Quem tiver ADM poderá usar as ações administrativas existentes de pedidos da loja.

## O que é atualizacoes_contas?

É uma campainha para o site. Quando um pedido muda, um comprovante muda ou uma permissão de ADM muda, o banco altera um aviso. O site recebe esse aviso e busca as informações novas, sem precisar de F5.

Cada linha tem o ID da conta, um número de atualização (`sequencia`) e a data do último aviso (`atualizado_em`). O número não é a quantidade de pedidos: um pedido pode gerar vários avisos. A tabela não guarda senha, foto de comprovante, conteúdo do pedido ou endereço.

Mantenha a tabela e sua estrutura. O arquivo 01 preserva os avisos e deixa seus números avançarem normalmente, para os navegadores perceberem a limpeza. Ao apagar uma conta no arquivo 02, o banco remove automaticamente o aviso daquela conta. Novas operações das contas novas geram novos avisos.

Esses arquivos ficam fora do pacote público. Não precisam ser enviados à Vercel. Eles não alteram as regras de segurança, o login, os provedores, as migrações ou as funções do projeto.

## Conferência local dos SQLs

Com o Docker da Lua Kids ativo pelo iniciador protegido do projeto, execute `node testes/verificar-manutencao-local.cjs`. A conferência exige a identidade do banco local, usa dados fictícios e reverte todas as transações. Ela compara os dados e a sequência de pedidos antes/depois, sem acessar o projeto hospedado. O resultado fica em `supabase/evidencias/20261209_manutencao_teste_local.json`.
