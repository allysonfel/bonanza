// Casos reais do protótipo Bonanza: vídeos reais (encenados pela Intel para
// testar prevenção de perdas no autoatendimento, publicados no Pexels com
// licença livre) com o resultado do motor de visão da AIP gravado por cima.
// O JSON de cada caso é gerado por visao-ia/analisar_varejo.py e fica em
// public/bonanza/casos/<id>.json (o vídeo H.264 ao lado, <id>.mp4).

export type RotuloDet = 'produto' | 'garrafa' | 'fruta' | 'pacote' | 'mao' | 'sacola' | 'cesto' | 'pessoa';

export type Det = { r: RotuloDet; b: [number, number, number, number]; s: number; id?: number };

export type Zona = { id: string; nome: string; cor: string; poli: [number, number][] };

export type EventoCaso = {
  t: number;
  tipo: 'info' | 'alerta' | 'acao' | 'ok';
  titulo: string;
  texto?: string;
  caixa?: [number, number, number, number];
};

export type LinhaCupom = { nome: string; qtd: number; preco: number; t?: number; falta?: boolean };

export type DadosCaso = {
  id: string;
  video: string;
  largura: number;
  altura: number;
  duracao: number;
  zonas: Zona[];
  quadros: { t: number; d: Det[] }[];
  eventos: EventoCaso[];
  serie?: { nome: string; pontos: { t: number; n: number }[] };
  cupom?: { registrado: LinhaCupom[]; visto: LinhaCupom[]; tituloVisto?: string };
  gabarito: { texto: string; itens: { rotulo: string; real: string; ia: string; ok: boolean }[] };
};

export type InfoCaso = {
  id: string;
  titulo: string;
  resumo: string;
  tipo: string; // nome do tipo de ocorrência
  camera: string;
  valor: number; // R$ que o sistema evita perder neste caso
  valorTexto?: string; // quando o valor não é perda evitada (ex.: item acompanhado até ser registrado)
  acao: string; // o que o sistema faz
  fonte: { texto: string; url: string };
  destaque?: string; // segundo do vídeo para a miniatura
};

const FONTE_INTEL = 'Vídeo encenado pela Intel para testar prevenção de perdas no autoatendimento (Pexels, licença livre). Usado no projeto aberto intel-retail/loss-prevention.';

export const CASOS: InfoCaso[] = [
  {
    id: 'contagem-sacola',
    titulo: 'Duas latas, um bip: contagem do que vai para a sacola',
    resumo: 'Câmera de cima das sacolas. A IA marca cada produto que entra na sacola, com o horário. Aos 16 s, duas latas passam coladas pelo leitor, que acende uma vez só: na sacola entram 2, no cupom fica 1. É o “leva mais do que registra”.',
    tipo: 'Visto x registrado',
    camera: 'Câmera de cima do leitor e das sacolas',
    valor: 6.99,
    acao: 'Divergência entre o que entrou na sacola e o cupom: aviso na tela com a imagem do item; fiscal só se o cliente não corrigir.',
    fonte: { texto: FONTE_INTEL, url: 'https://www.pexels.com/video/32658427/' },
  },
  {
    id: 'garrafa-escondida',
    titulo: 'Garrafa deixada ao lado do leitor por 52 s',
    resumo: 'O cliente traz uma vodca e a deixa em pé no balcão, fora do cesto e fora do leitor, enquanto passa o resto da compra. A IA marca a garrafa, acompanha os 52 s em que ela fica ali e confirma, pela câmera do leitor, quando ela finalmente é registrada.',
    tipo: 'Item fora do fluxo (ocultação)',
    camera: 'Câmera de cima do cesto + câmera do leitor',
    valor: 129.9,
    valorTexto: 'R$ 129,90 em risco, acompanhado até o registro',
    acao: 'Depois de 15 s parado ao lado do leitor, a tela lembra o cliente de registrar o item, com a imagem. Se ele tentar pagar com a garrafa fora do cupom, o pagamento aguarda o fiscal. Neste vídeo o cliente registrou: o alerta se encerrou sozinho, sem abordagem.',
    fonte: { texto: FONTE_INTEL, url: 'https://www.pexels.com/video/32658426/' },
  },
  {
    id: 'itens-no-cesto',
    titulo: 'Itens que ficaram no cesto',
    resumo: 'O cliente passa os outros produtos e as bananas ficam sozinhas no cesto por 7 s. A IA compara o cesto com a imagem dele vazio, quadro a quadro, e percebe na hora que a compra está sendo encerrada com um produto para trás.',
    tipo: 'Item no carrinho/cesto',
    camera: 'Câmera de cima do cesto',
    valor: 7.49,
    acao: 'Antes do pagamento, a tela pergunta: "Ainda há itens no cesto. Deseja registrá-los?", com a imagem do cesto.',
    fonte: { texto: FONTE_INTEL, url: 'https://www.pexels.com/video/32658421/' },
  },
  {
    id: 'balanca-hortifruti',
    titulo: 'Balança: produto escolhido x produto no prato',
    resumo: 'A câmera da balança olha o saco no prato e a IA reconhece o produto. Se o cliente escolhe na tela um item mais barato (o “truque da banana”), a tela sugere o produto certo.',
    tipo: 'Hortifrúti trocado',
    camera: 'Câmera da balança de autoatendimento',
    valor: 7.8,
    acao: 'A tela mostra primeiro os produtos que a IA reconheceu. Se a escolha não bate com a imagem, pede confirmação; repetido, chama o fiscal.',
    fonte: { texto: 'Vídeo real de balança de autoatendimento (Pexels 5100073, licença livre).', url: 'https://www.pexels.com/video/5100073/' },
  },
  {
    id: 'corredor-alto-valor',
    titulo: 'Corredor: tempo na gôndola e itens na mão',
    resumo: 'Câmera do corredor. O motor de pessoas da AIP acompanha quem entra, mede quanto tempo fica na gôndola e conta os itens que sai segurando, sem reconhecer o rosto.',
    tipo: 'Salão e alto valor',
    camera: 'Câmera de corredor (estilo CFTV)',
    valor: 0,
    acao: 'Nada acontece com quem compra normalmente. O trecho fica guardado: se a mesma pessoa sair pela porta sem passar no caixa, o alerta de saída já chega com este vídeo.',
    fonte: { texto: 'Vídeo real de corredor de supermercado (Pexels 8551735, licença livre).', url: 'https://www.pexels.com/video/8551735/' },
  },
];

export const caso = (id: string) => CASOS.find((c) => c.id === id) ?? null;
