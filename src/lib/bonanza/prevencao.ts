// Barreiras de PREVENÇÃO do sistema (o que impede a perda antes de ela
// acontecer), cada uma inspirada no que o mercado já usa. Números de efeito
// citados são das fontes (fornecedor ou varejista), marcados como tal.

export type Barreira = {
  id: string;
  momento: 'antes' | 'durante' | 'pagamento' | 'saida';
  nome: string;
  oQueFaz: string; // o que o nosso sistema faz, em linguagem simples
  impede: string[]; // fraudes que bloqueia
  mercado: { quem: string; texto: string; url: string }[];
  efeito?: string; // resultado publicado (com a origem)
  experimentar?: string; // ação do simulador que mostra a barreira
};

export const MOMENTOS: Record<Barreira['momento'], string> = {
  antes: 'Antes de começar',
  durante: 'Enquanto passa os produtos',
  pagamento: 'Na hora de pagar',
  saida: 'Na saída da loja',
};

export const BARREIRAS: Barreira[] = [
  {
    id: 'monitor',
    momento: 'antes',
    nome: 'Monitor “você está sendo filmado”',
    oQueFaz: 'Cada terminal mostra ao cliente a própria imagem da câmera de cima, com o aviso de gravação. A pessoa sabe que o leitor e a sacola estão sendo vistos.',
    impede: ['Item sem registro', 'Troca de código', 'Quantidade divergente', 'Hortifrúti trocado (“truque da banana”)'],
    mercado: [{ quem: 'LPRC (pesquisa com ladrões de autoatendimento)', texto: 'Monitor de visão pública reduz a tentativa; o efeito vem da sensação de estar sendo observado.', url: 'https://lpresearch.org/self-checkout-theft-from-the-perspective-of-offenders/' }],
    efeito: 'Dissuasão (estudos do LPRC); efeito maior quando o cliente se vê na tela.',
    experimentar: 'monitor',
  },
  {
    id: 'quantidade',
    momento: 'durante',
    nome: 'Trava de quantidade',
    oQueFaz: 'Produto com código de barras não aceita quantidade digitada: cada unidade é bipada. Acima de 2 unidades iguais, a câmera confere a contagem antes de liberar. Fecha o “bipa 1, digita 6, leva 10”.',
    impede: ['Quantidade divergente', 'Dois itens com um bip'],
    mercado: [{ quem: 'Terminais NCR / Toshiba (configuração padrão de segurança)', texto: 'Alteração de quantidade e de peso exige liberação do fiscal; o próprio fabricante lista essas liberações como ponto de perda.', url: 'https://www.ncr.com/resources/blog/securing-self-checkout-a-complex-challenge-requiring-combined-solutions' }],
    experimentar: 'quantidade',
  },
  {
    id: 'replay',
    momento: 'durante',
    nome: 'Replay do vídeo na tela',
    oQueFaz: 'Quando a câmera vê um item ir para a sacola sem bip (ou dois itens com um bip só), o terminal trava, mostra ao cliente o trecho de vídeo do momento e pede para passar de novo. Na segunda vez na mesma compra, o fiscal é chamado.',
    impede: ['Item sem registro', 'Dois itens com um bip', 'Cancelado e ensacado'],
    mercado: [
      { quem: 'Everseen (Kroger, Morrisons, Walmart)', texto: 'Aviso na tela com replay curto do item não bipado; o fiscal só é chamado na segunda falha.', url: 'https://www.thegrocer.co.uk/news/morrisons-rolling-out-self-checkout-ai-tech-to-detect-mis-scans/722169.article' },
    ],
    efeito: 'Mais de 80% dos clientes corrigem sozinhos (ECR 2026); Kroger relata 75% menos erros no autoatendimento.',
    experimentar: 'sem-bip',
  },
  {
    id: 'balanca',
    momento: 'durante',
    nome: 'Balança que reconhece o produto',
    oQueFaz: 'A câmera da balança reconhece o hortifrúti e a tela mostra só os 3 produtos prováveis. Se o cliente escolher outro mais barato, o terminal pede confirmação com a imagem; repetido, chama o fiscal.',
    impede: ['Hortifrúti trocado (“truque da banana”)'],
    mercado: [
      { quem: 'Diebold Nixdorf Vynamic Smart Vision (EDEKA)', texto: 'Câmera ao lado da balança, lista curta ou o item exato para o cliente confirmar.', url: 'https://www.dieboldnixdorf.com//retail/portfolio/software/self-service/vynamic-self-service/fresh-produce-recognition' },
      { quem: 'Tiliter (Netto)', texto: 'Balança com reconhecimento embutido.', url: 'https://www.tiliter.com/retail' },
    ],
    efeito: 'Escolha errada caiu de ~15% para ~3% (dado de fornecedor, Supermarket News).',
    experimentar: 'balanca',
  },
  {
    id: 'peso',
    momento: 'durante',
    nome: 'Balança da sacola',
    oQueFaz: 'O peso na área da sacola tem que bater com os itens registrados. Diferença acima da tolerância trava o terminal até corrigir.',
    impede: ['Peso divergente', 'Item sem registro', 'Dois itens com um bip', 'Cancelado e ensacado'],
    mercado: [{ quem: 'Padrão dos terminais (NCR, Toshiba, Diebold)', texto: 'Divergência de peso trava a compra até ser resolvida.', url: 'https://patents.google.com/patent/US10192208' }],
  },
  {
    id: 'alto-valor',
    momento: 'durante',
    nome: 'Alto valor só com liberação',
    oQueFaz: 'Itens da lista de alto valor (bebidas destiladas, fraldas, cosméticos, carnes nobres) entram na compra com a confirmação da câmera; se o código bipado não bater com o produto na mão, o pagamento aguarda o fiscal, como já acontece com bebida alcoólica.',
    impede: ['Troca de código'],
    mercado: [{ quem: 'Verificação de idade no autoatendimento (Diebold, EDEKA)', texto: 'Mesmo fluxo de liberação já usado para bebida alcoólica.', url: 'https://retailtimes.co.uk/edeka-beckesepp-uses-self-service-checkouts-with-ai-powered-fresh-produce-recognition-and-age-verification-solutions-from-diebold-nixdorf/' }],
    experimentar: 'troca',
  },
  {
    id: 'cesto',
    momento: 'pagamento',
    nome: 'Conferência do cesto e do carrinho',
    oQueFaz: 'Ao tocar em Finalizar, a câmera olha o cesto e o carrinho (inclusive o de baixo). Se ainda houver produto, a tela pergunta antes de abrir o pagamento.',
    impede: ['Item no carrinho'],
    mercado: [{ quem: 'Intel loss-prevention (cenário “items in basket”)', texto: 'Cenário padrão da referência aberta da Intel para autoatendimento.', url: 'https://github.com/intel-retail/loss-prevention' }],
    experimentar: 'cesto',
  },
  {
    id: 'saida',
    momento: 'saida',
    nome: 'Saída com cupom (portão inteligente)',
    oQueFaz: 'A saída do autoatendimento abre com o QR do cupom pago. Uma parte das compras é sorteada para conferência rápida de rotina, com chance maior para as de risco (onde aparecem item fora do cupom, troca de código ou item no carrinho).',
    impede: ['Saída sem pagar', 'Saída sem passar no caixa', 'Item sem registro', 'Item no carrinho', 'Troca de código'],
    mercado: [
      { quem: 'Lidl GB, Sainsbury’s, Safeway', texto: 'Portões que abrem com o código do cupom na saída do autoatendimento.', url: 'https://grocerydive.com/news/safeway-receipt-scanning-gates-self-checkout-theft/707188' },
      { quem: 'Sam’s Club', texto: 'Câmeras conferem o carrinho com o cupom na saída, sem fila de conferência.', url: 'https://tech.walmart.com/content/walmart-global-tech/en_us/blog/post/sams-club-ai-exit-technology' },
    ],
    experimentar: 'saida',
  },
  {
    id: 'carrinho',
    momento: 'saida',
    nome: 'Trava da roda do carrinho',
    oQueFaz: 'Carrinho que vai para a porta sem ter passado por um caixa tem a roda travada e o alarme toca; o vídeo do trajeto já chega para a segurança.',
    impede: ['Saída sem passar no caixa'],
    mercado: [{ quem: 'Gatekeeper Purchek', texto: 'Roda que trava o carrinho que tenta sair sem passar no caixa.', url: 'https://www.retailitinsights.com/doc/stop-pushout-theft-0001' }],
    experimentar: 'carrinho',
  },
];
