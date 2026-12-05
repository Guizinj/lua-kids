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
            >Registre o pedido e abra o WhatsApp da Lua Kids com o resumo da sua seleção. A loja confere a disponibilidade e combina o pagamento e a entrega com você. Acompanhe o andamento em Meus pedidos.</p
          ></article
        ></div
      ><section class="faq"
        ><h2>Dúvidas sobre sua compra</h2>${[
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
            'A entrega em Caruaru/PE é gratuita. Para outras cidades, o transporte é cobrado à parte e combinado pelo WhatsApp, por Correios, transportadora ou loteiro. O subtotal dos produtos não inclui esse transporte. Não oferecemos retirada na loja.',
          ],
          [
            'O pedido já garante a reserva das peças?',
            LuaKids.autenticacao.pagamentosHabilitados
              ? 'A loja confere a disponibilidade e confirma o pedido para reservar as peças. Depois, combina o valor final e o pagamento pelo WhatsApp. A preparação começa após a conferência do recebimento.'
              : 'O pedido é registrado aguardando confirmação. A reserva acontece quando o dono confirma no painel, após verificar disponibilidade e combinar o pagamento.',
          ],
          [
            'Onde aparece o comprovante do envio?',
            'O comprovante de despacho fica nos detalhes do pedido quando a loja anexar a imagem. Código e link de rastreamento também aparecem nessa página quando forem informados. Esse comprovante se refere ao envio, não ao pagamento.',
          ],
          [
            'Posso pagar por aqui?',
            'O pagamento é combinado diretamente com a Lua Kids pelo WhatsApp. Após registrar o pedido, use o botão de contato para enviar o resumo à loja. Aguarde a confirmação da disponibilidade antes de pagar. O site não realiza cobranças automáticas.',
          ],
          [
            'Como ficam trocas e cancelamentos?',
            'Fale com a Lua Kids pelo WhatsApp e informe o número do pedido para solicitar uma troca ou cancelamento. A loja orientará seu atendimento. Quando um pedido é cancelado, a atualização aparece em Meus pedidos.',
          ],
        ]
          .map(
            ([question, answer]) =>
              `<details><summary>${escaparHTML(question)}</summary><p>${escaparHTML(answer)}</p></details>`,
          )
          .join('')}<a class="button" href="#/catalogo" style="margin-top:28px"
          >Ver catálogo ${montarIcone('arrow')}</a
        ></section
      ></div
    >`;
  }
  LuaKids.comoComprar = { montarComoComprar };
})();
