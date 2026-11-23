/**
 * Conteúdo de orientação e dúvidas frequentes da primeira versão.
 * Módulo encapsulado: só os métodos listados no final ficam disponíveis em LuaKids.
 * Os scripts tradicionais preservam a abertura direta pelo index.html, sem instalação.
 */
(() => {
  'use strict';
  const LuaKids = window.LuaKids;
  const { escaparHTML } = LuaKids.utilitarios;
  const { montarCaminho } = LuaKids.componentes;
  const { montarIcone } = LuaKids.icones;

  /**
   * Monta o roteiro e as dúvidas de compra com as regras já combinadas. Pagamento,
   * disponibilidade e transporte continuam sendo tratados no atendimento.
   */
  function montarComoComprar() {
    return /* HTML */ `<div class="container"
      ><div class="page-heading"
        >${montarCaminho([['Como comprar']])}<div class="step-grid"
        ><article class="step-card"
          ><div class="step-number">01.</div><h2>Escolha suas grades.</h2
          ><p
            >Cada modelo tem uma composição fechada, com uma unidade de cada tamanho. Os valores do
            catálogo são por grade. Confira as cores indicadas em cada modelo.</p
          ></article
        ><article class="step-card"
          ><div class="step-number">02.</div><h2>Complete 10 peças.</h2
          ><p
            >Combine grades de modelos diferentes até atingir o mínimo de 10 peças. A sacola mostra
            a quantidade total e o subtotal dos produtos.</p
          ></article
        ><article class="step-card"
          ><div class="step-number">03.</div><h2>Converse com a loja.</h2
          ><p
            >Informe o endereço e registre o pedido. Disponibilidade, pagamento e transporte são
            confirmados pelo WhatsApp. Acompanhe as atualizações na área de pedidos.</p
          ></article
        ></div
      ><section class="faq"
        ><h2>Alguns detalhes antes de escolher.</h2>${[
          [
            'Posso escolher as cores ou mudar os tamanhos?',
            'Cada modelo informa se tem cor única ou cores sortidas, sem escolha individual de cor. A composição da grade é fechada. Consulte os tamanhos indicados antes de adicionar à sacola.',
          ],
          [
            'O preço é por peça ou por grade?',
            'O preço principal é pela grade completa. Na página do produto, o equivalente por unidade é apenas uma referência; a compra é feita em grades.',
          ],
          [
            'Como os conjuntos contam no pedido mínimo?',
            'Cada conjunto completo conta como uma peça para atingir o mínimo de 10, mesmo quando contém duas ou mais peças de roupa. A grade informa quantos conjuntos completos você recebe.',
          ],
          [
            'Como funciona a entrega?',
            'Em Caruaru/PE, a entrega é gratuita para o cliente. Para outras cidades, o transporte é por conta do cliente e combinado no atendimento, por loteiro ou transportadora. Não há retirada na loja nesta versão.',
          ],
          [
            'O pedido já garante a reserva das peças?',
            'O pedido é registrado aguardando confirmação. A reserva acontece quando o dono confirma no painel, após verificar disponibilidade e combinar o pagamento.',
          ],
          [
            'Onde aparece o comprovante do envio?',
            'A loja atualiza o andamento e pode anexar a foto do despacho ao pedido. O cliente consulta essa imagem nos detalhes da compra e recebe o aviso pelo atendimento.',
          ],
          [
            'Posso pagar por aqui?',
            window.LuaKids.catalogoDados.ativo
              ? 'O pagamento será tratado pelo WhatsApp. Nesta avaliação, o catálogo tem produtos reais, mas os pedidos continuam sendo testes, sem compras ou cobranças reais.'
              : 'Nesta primeira versão, o pagamento é tratado pelo WhatsApp. Esta prévia usa produtos e pedidos fictícios e não processa compras ou cobranças reais.',
          ],
          [
            'Como ficam trocas e cancelamentos?',
            'As condições reais serão fornecidas e aprovadas pela loja antes do lançamento. Na prévia, o painel permite cancelar pedidos antes do envio e libera o estoque que estava reservado.',
          ],
        ]
          .map(
            ([question, answer]) =>
              `<details><summary>${escaparHTML(question)}</summary><p>${escaparHTML(answer)}</p></details>`,
          )
          .join('')}<a class="button" href="#/catalogo" style="margin-top:28px"
          >Encontrar meus próximos favoritos ${montarIcone('arrow')}</a
        ></section
      ></div
    >`;
  }
  LuaKids.comoComprar = { montarComoComprar };
})();
