// Roteiros do simulador do terminal: cada passo é uma ação do cliente e a
// resposta do sistema (tela do cliente + o que o sistema registrou).

export type Linha = { nome: string; qtd: number; preco: number; kg?: boolean };

export type Tela =
  | { tipo: 'compra' }
  | { tipo: 'aviso'; titulo: string; texto: string; video?: string; nivel: 1 | 2; acao?: string }
  | { tipo: 'sugestoes'; titulo: string; opcoes: string[]; escolhida?: string }
  | { tipo: 'fiscal'; titulo: string; texto: string }
  | { tipo: 'pagamento' }
  | { tipo: 'pago' }
  | { tipo: 'portao'; aberto: boolean; texto: string }
  | { tipo: 'carrinho'; texto: string };

export type EventoSistema = { barreira?: string; texto: string; tom: 'info' | 'bloqueio' | 'ok' };

export type Passo = { botao: string; tela: Tela; itens: Linha[]; eventos: EventoSistema[]; evitado?: number };

export type Roteiro = { id: string; nome: string; resumo: string; passos: Passo[] };

const PAO: Linha = { nome: 'Pão de forma', qtd: 1, preco: 9.49 };
const ARROZ: Linha = { nome: 'Arroz tipo 1 5 kg', qtd: 1, preco: 27.9 };
const LEITE: Linha = { nome: 'Leite UHT 1 L', qtd: 2, preco: 5.49 };
const cerveja = (q: number): Linha => ({ nome: 'Cerveja lata 350 ml', qtd: q, preco: 4.29 });
const lata = (q: number): Linha => ({ nome: 'Lata de conserva', qtd: q, preco: 6.99 });
const BANANA: Linha = { nome: 'Banana prata', qtd: 1.2, preco: 5.99, kg: true };

const inicio = (itens: Linha[] = []): Passo => ({
  botao: 'Começar',
  tela: { tipo: 'compra' },
  itens,
  eventos: [{ barreira: 'monitor', texto: 'Monitor do terminal mostra ao cliente a imagem da câmera de cima, com aviso de gravação.', tom: 'info' }],
});

export const ROTEIROS: Roteiro[] = [
  {
    id: 'quantidade',
    nome: 'Leva 10, bipa 1 e digita 6',
    resumo: 'O golpe mais comum: bipar uma unidade e digitar uma quantidade menor do que leva.',
    passos: [
      inicio([PAO]),
      { botao: 'Bipar 1 lata de cerveja', tela: { tipo: 'compra' }, itens: [PAO, cerveja(1)], eventos: [{ texto: 'Bip: Cerveja lata 350 ml', tom: 'info' }] },
      {
        botao: 'Tocar em “Quantidade” e digitar 6',
        tela: { tipo: 'aviso', nivel: 1, titulo: 'Passe cada unidade no leitor', texto: 'Para produtos com código de barras, cada unidade é registrada pelo leitor. A câmera confere a contagem.', acao: 'Ok, vou passar' },
        itens: [PAO, cerveja(1)],
        eventos: [{ barreira: 'quantidade', texto: 'Quantidade digitada recusada: produto com código de barras.', tom: 'bloqueio' }],
      },
      {
        botao: 'Passar as outras 9 latas no leitor',
        tela: { tipo: 'compra' },
        itens: [PAO, cerveja(10)],
        eventos: [{ barreira: 'quantidade', texto: 'Câmera contou 10 latas na sacola; registro: 10. Confere.', tom: 'ok' }],
        evitado: 4 * 4.29,
      },
      { botao: 'Finalizar e pagar', tela: { tipo: 'pago' }, itens: [PAO, cerveja(10)], eventos: [{ texto: 'Pagamento concluído. Nenhum fiscal precisou ir ao terminal.', tom: 'ok' }] },
    ],
  },
  {
    id: 'sem-bip',
    nome: 'Item direto na sacola',
    resumo: 'O cliente coloca um produto na sacola sem registrar.',
    passos: [
      inicio([PAO]),
      {
        botao: 'Colocar as bananas na sacola sem pesar',
        tela: { tipo: 'aviso', nivel: 1, titulo: 'Este item ainda não foi registrado', texto: 'Veja o momento ao lado. Coloque o produto na balança para registrar, por favor.', video: '/bonanza/replay/sem-bip.mp4', acao: 'Registrar o item' },
        itens: [PAO],
        eventos: [{ barreira: 'replay', texto: 'Câmera viu produto ir para a sacola sem registro. Terminal travado; replay de 3 s na tela.', tom: 'bloqueio' }],
      },
      {
        botao: 'Pesar as bananas',
        tela: { tipo: 'compra' },
        itens: [PAO, BANANA],
        eventos: [{ barreira: 'replay', texto: 'Cliente corrigiu sozinho. Terminal liberado sem fiscal.', tom: 'ok' }],
        evitado: 1.2 * 5.99,
      },
      { botao: 'Finalizar e pagar', tela: { tipo: 'pago' }, itens: [PAO, BANANA], eventos: [{ texto: 'Pagamento concluído.', tom: 'ok' }] },
    ],
  },
  {
    id: 'dois-itens',
    nome: 'Duas latas, um bip',
    resumo: 'Dois produtos iguais passam juntos e o leitor registra só um.',
    passos: [
      inicio([PAO]),
      {
        botao: 'Passar 2 latas juntas no leitor',
        tela: { tipo: 'aviso', nivel: 1, titulo: 'Passe um item por vez', texto: 'Dois produtos passaram juntos e só um foi registrado. Passe a outra lata, por favor.', video: '/bonanza/replay/dois-itens.mp4', acao: 'Passar a outra lata' },
        itens: [PAO, lata(1)],
        eventos: [{ barreira: 'replay', texto: 'Câmera contou 2 latas na passagem; leitor registrou 1. Terminal travado com replay.', tom: 'bloqueio' }],
      },
      { botao: 'Passar a segunda lata', tela: { tipo: 'compra' }, itens: [PAO, lata(2)], eventos: [{ barreira: 'replay', texto: '2 latas registradas. Terminal liberado.', tom: 'ok' }], evitado: 6.99 },
      { botao: 'Finalizar e pagar', tela: { tipo: 'pago' }, itens: [PAO, lata(2)], eventos: [{ texto: 'Pagamento concluído.', tom: 'ok' }] },
    ],
  },
  {
    id: 'balanca',
    nome: 'Picanha pesada como banana',
    resumo: 'Na balança, o cliente escolhe um produto barato para um caro.',
    passos: [
      inicio([ARROZ]),
      {
        botao: 'Colocar 1,284 kg de picanha na balança',
        tela: { tipo: 'sugestoes', titulo: 'Reconhecemos o produto. É um destes?', opcoes: ['Picanha bovina', 'Alcatra', 'Contrafilé'] },
        itens: [ARROZ],
        eventos: [{ barreira: 'balanca', texto: 'Câmera da balança: carne bovina (96%). Tela mostra só os 3 produtos prováveis.', tom: 'info' }],
      },
      {
        botao: 'Abrir a lista completa e escolher Banana prata',
        tela: { tipo: 'aviso', nivel: 1, titulo: 'Confira o produto na balança', texto: 'A imagem parece ser Picanha bovina, e não Banana prata. Escolha de novo, por favor.', acao: 'Escolher de novo' },
        itens: [ARROZ],
        eventos: [{ barreira: 'balanca', texto: 'Escolha não confere com a imagem. Pedida confirmação.', tom: 'bloqueio' }],
      },
      {
        botao: 'Insistir em Banana prata',
        tela: { tipo: 'fiscal', titulo: 'Um momento: um fiscal vai ajudar você', texto: 'O pagamento continua assim que o fiscal confirmar o produto.' },
        itens: [ARROZ],
        eventos: [{ barreira: 'balanca', texto: 'Segunda divergência na balança: fiscal chamado (vídeo + foto da balança no celular).', tom: 'bloqueio' }],
      },
      {
        botao: 'Fiscal confirma: picanha',
        tela: { tipo: 'compra' },
        itens: [ARROZ, { nome: 'Picanha bovina', qtd: 1.284, preco: 79.9, kg: true }],
        eventos: [{ texto: 'Fiscal registrou Picanha bovina 1,284 kg.', tom: 'ok' }],
        evitado: 1.284 * (79.9 - 5.99),
      },
      { botao: 'Finalizar e pagar', tela: { tipo: 'pago' }, itens: [ARROZ, { nome: 'Picanha bovina', qtd: 1.284, preco: 79.9, kg: true }], eventos: [{ texto: 'Pagamento concluído.', tom: 'ok' }] },
    ],
  },
  {
    id: 'troca',
    nome: 'Etiqueta de sabonete no whisky',
    resumo: 'Código de um produto barato colado num produto caro.',
    passos: [
      inicio([LEITE]),
      {
        botao: 'Bipar o whisky com etiqueta de sabonete',
        tela: { tipo: 'fiscal', titulo: 'Este item precisa de liberação', texto: 'Produto de alto valor: um fiscal vai confirmar em instantes.' },
        itens: [LEITE, { nome: 'Sabonete 85 g', qtd: 1, preco: 2.49 }],
        eventos: [
          { texto: 'Bip: Sabonete 85 g (R$ 2,49).', tom: 'info' },
          { barreira: 'alto-valor', texto: 'Câmera reconhece garrafa de bebida destilada na mão (94%). Código não confere: pagamento aguarda fiscal.', tom: 'bloqueio' },
        ],
      },
      {
        botao: 'Fiscal confere a etiqueta',
        tela: { tipo: 'compra' },
        itens: [LEITE, { nome: 'Whisky 12 anos 1 L', qtd: 1, preco: 189.9 }],
        eventos: [{ texto: 'Fiscal remove a etiqueta falsa e registra Whisky 12 anos. Ocorrência guardada com vídeo.', tom: 'ok' }],
        evitado: 189.9 - 2.49,
      },
      { botao: 'Finalizar e pagar', tela: { tipo: 'pago' }, itens: [LEITE, { nome: 'Whisky 12 anos 1 L', qtd: 1, preco: 189.9 }], eventos: [{ texto: 'Pagamento concluído.', tom: 'ok' }] },
    ],
  },
  {
    id: 'cesto',
    nome: 'Produto esquecido no cesto',
    resumo: 'O cliente vai pagar com produto ainda no cesto.',
    passos: [
      inicio([PAO, LEITE]),
      {
        botao: 'Tocar em Finalizar com as bananas no cesto',
        tela: { tipo: 'aviso', nivel: 1, titulo: 'Ainda há itens no cesto', texto: 'Deseja registrá-los antes de pagar?', video: '/bonanza/replay/cesto.mp4', acao: 'Registrar' },
        itens: [PAO, LEITE],
        eventos: [{ barreira: 'cesto', texto: 'Câmera vê o cesto ocupado (18%). Pagamento não abre antes da confirmação.', tom: 'bloqueio' }],
      },
      { botao: 'Pesar as bananas', tela: { tipo: 'compra' }, itens: [PAO, LEITE, BANANA], eventos: [{ barreira: 'cesto', texto: 'Cesto vazio. Pagamento liberado.', tom: 'ok' }], evitado: 1.2 * 5.99 },
      { botao: 'Pagar', tela: { tipo: 'pago' }, itens: [PAO, LEITE, BANANA], eventos: [{ texto: 'Pagamento concluído.', tom: 'ok' }] },
    ],
  },
  {
    id: 'saida',
    nome: 'Sair sem concluir o pagamento',
    resumo: 'Registra, ensaca e tenta ir embora sem pagar.',
    passos: [
      inicio([PAO, ARROZ, LEITE]),
      { botao: 'Pegar as sacolas e ir para a saída sem pagar', tela: { tipo: 'portao', aberto: false, texto: 'Portão fechado: nenhum cupom pago. Conclua o pagamento no Autoatendimento 03.' }, itens: [PAO, ARROZ, LEITE], eventos: [{ barreira: 'saida', texto: 'Portão não abre sem QR de cupom pago. Fiscal avisado: “Autoatendimento 03 com pagamento aberto”.', tom: 'bloqueio' }] },
      { botao: 'Voltar e pagar', tela: { tipo: 'pago' }, itens: [PAO, ARROZ, LEITE], eventos: [{ texto: 'Pagamento concluído. Cupom com QR de saída.', tom: 'ok' }], evitado: 9.49 + 27.9 + 2 * 5.49 },
      { botao: 'Mostrar o QR do cupom no portão', tela: { tipo: 'portao', aberto: true, texto: 'Boas compras! Portão aberto.' }, itens: [PAO, ARROZ, LEITE], eventos: [{ barreira: 'saida', texto: 'QR válido. Compra não sorteada para conferência (risco baixo).', tom: 'ok' }] },
    ],
  },
  {
    id: 'carrinho',
    nome: 'Carrinho cheio pela entrada',
    resumo: 'O carrinho vai para a porta sem passar por nenhum caixa.',
    passos: [
      { botao: 'Começar', tela: { tipo: 'carrinho', texto: 'Carrinho no corredor de bebidas.' }, itens: [], eventos: [{ texto: 'Câmeras do salão acompanham o trajeto do carrinho (sem reconhecimento facial).', tom: 'info' }] },
      {
        botao: 'Empurrar o carrinho para a porta de entrada',
        tela: { tipo: 'carrinho', texto: 'Roda travada. Alarme sonoro na porta.' },
        itens: [],
        eventos: [{ barreira: 'carrinho', texto: 'Carrinho cruzou a linha da porta sem ter passado por caixa: roda travada e alarme. Segurança recebe o vídeo do trajeto.', tom: 'bloqueio' }],
        evitado: 486.5,
      },
    ],
  },
];
