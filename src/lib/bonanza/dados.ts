// Protótipo "AIP Prevenção de Perdas" para o Bonanza Supermercados.
//
// TUDO aqui é dado de DEMONSTRAÇÃO, gerado de forma determinística (mesma
// semente -> mesmos números a cada carregamento). Nenhum dado real do
// Bonanza, nenhum nome real de colaborador. As telas mostram o selo EXEMPLO.
//
// Ideia central do produto (ver /bonanza/estrategia):
//   câmera (o que aconteceu)  x  PDV/autoatendimento (o que foi registrado)
//   x balança (quanto pesou)  ->  divergência vira ocorrência com valor,
//   evidência (vídeo + cupom) e uma ação proporcional ao risco.

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type Loja = { id: string; nome: string; bairro: string; sco: number; pdv: number };

export type Produto = {
  sku: string;
  ean: string;
  nome: string;
  preco: number; // R$ por unidade ou por kg
  porPeso: boolean;
  categoria: string;
  altoValor: boolean;
};

export type Terminal = { id: string; lojaId: string; tipo: 'sco' | 'pdv'; numero: number; nome: string };

export type Operador = { id: string; nome: string; lojaId: string; turno: 'manhã' | 'tarde' | 'noite' };

/** De onde vem a evidência da regra. */
export type Fonte = 'camera' | 'pdv' | 'balanca' | 'camera+pdv' | 'camera+balanca';

export type Area = 'autoatendimento' | 'caixa' | 'loja';

export type TipoOcorrencia =
  // autoatendimento
  | 'quantidade_divergente'
  | 'item_nao_registrado'
  | 'troca_de_codigo'
  | 'hortifruti_trocado'
  | 'peso_divergente'
  | 'item_no_carrinho'
  | 'saida_sem_pagar'
  | 'cancelamento_apos_ensacar'
  // caixa com operador
  | 'passou_sem_registrar'
  | 'cancelamento_sem_cliente'
  | 'desconto_fora_da_regra'
  | 'devolucao_suspeita'
  // loja
  | 'alto_valor_manuseio'
  | 'saida_sem_caixa'
  | 'fora_do_horario';

export type InfoTipo = { nome: string; curto: string; area: Area; fonte: Fonte; explicacao: string };

export const TIPOS: Record<TipoOcorrencia, InfoTipo> = {
  quantidade_divergente: {
    nome: 'Quantidade digitada menor que a levada',
    curto: 'Quantidade divergente',
    area: 'autoatendimento',
    fonte: 'camera+pdv',
    explicacao: 'O cliente bipa 1 unidade, digita uma quantidade e a câmera conta mais unidades indo para a sacola. Ex.: leva 10, digita 6.',
  },
  item_nao_registrado: {
    nome: 'Item passou sem ser registrado',
    curto: 'Item sem registro',
    area: 'autoatendimento',
    fonte: 'camera+pdv',
    explicacao: 'O produto passa pela área do leitor e vai para a sacola sem nenhum bip correspondente.',
  },
  troca_de_codigo: {
    nome: 'Código de outro produto (troca de etiqueta)',
    curto: 'Troca de código',
    area: 'autoatendimento',
    fonte: 'camera+pdv',
    explicacao: 'O código bipado é de um produto barato, mas a câmera reconhece outro produto (ex.: bipa um sabonete, leva um whisky).',
  },
  hortifruti_trocado: {
    nome: 'Produto pesado como outro mais barato',
    curto: 'Hortifrúti trocado',
    area: 'autoatendimento',
    fonte: 'camera+balanca',
    explicacao: 'Na balança, o cliente escolhe um item barato (ex.: banana) e coloca outro mais caro (ex.: carne, castanha). A câmera da balança reconhece o produto.',
  },
  peso_divergente: {
    nome: 'Peso na sacola diferente do registrado',
    curto: 'Peso divergente',
    area: 'autoatendimento',
    fonte: 'balanca',
    explicacao: 'A balança da área de ensacamento soma mais peso do que os itens registrados explicam.',
  },
  item_no_carrinho: {
    nome: 'Item esquecido ou escondido no carrinho',
    curto: 'Item no carrinho',
    area: 'autoatendimento',
    fonte: 'camera+pdv',
    explicacao: 'Produto continua no carrinho (cesto de baixo, volume grande) e o pagamento é iniciado sem ele.',
  },
  saida_sem_pagar: {
    nome: 'Saiu sem concluir o pagamento',
    curto: 'Saída sem pagar',
    area: 'autoatendimento',
    fonte: 'camera+pdv',
    explicacao: 'O cliente registra, ensaca e deixa o terminal sem concluir o pagamento.',
  },
  cancelamento_apos_ensacar: {
    nome: 'Item cancelado depois de ensacado',
    curto: 'Cancelado e ensacado',
    area: 'autoatendimento',
    fonte: 'camera+pdv',
    explicacao: 'O item é cancelado na tela, mas a câmera vê que ele continua na sacola.',
  },
  passou_sem_registrar: {
    nome: 'Produto passou no caixa sem registro',
    curto: 'Passou sem registro',
    area: 'caixa',
    fonte: 'camera+pdv',
    explicacao: 'No caixa com operador, o produto passa pelo leitor e vai para a sacola sem registro (conivência ou erro).',
  },
  cancelamento_sem_cliente: {
    nome: 'Cancelamento ou estorno sem cliente no caixa',
    curto: 'Estorno sem cliente',
    area: 'caixa',
    fonte: 'camera+pdv',
    explicacao: 'Cancelamento de cupom ou estorno feito quando a câmera não vê cliente no caixa.',
  },
  desconto_fora_da_regra: {
    nome: 'Desconto ou preço manual fora da regra',
    curto: 'Desconto manual',
    area: 'caixa',
    fonte: 'pdv',
    explicacao: 'Alteração manual de preço, desconto ou senha de fiscal usada fora do padrão do operador e da loja.',
  },
  devolucao_suspeita: {
    nome: 'Devolução sem o produto no balcão',
    curto: 'Devolução suspeita',
    area: 'caixa',
    fonte: 'camera+pdv',
    explicacao: 'Devolução registrada sem que a câmera veja o produto sendo entregue.',
  },
  alto_valor_manuseio: {
    nome: 'Manuseio fora do padrão em área de alto valor',
    curto: 'Alto valor',
    area: 'loja',
    fonte: 'camera',
    explicacao: 'Permanência longa e vários itens retirados em bebidas, carnes, cosméticos ou chocolates.',
  },
  saida_sem_caixa: {
    nome: 'Saída com produtos sem passar pelo caixa',
    curto: 'Saída sem caixa',
    area: 'loja',
    fonte: 'camera',
    explicacao: 'Pessoa que pegou produtos na loja sai pela porta sem ter passado por nenhum caixa.',
  },
  fora_do_horario: {
    nome: 'Movimento fora do horário',
    curto: 'Fora do horário',
    area: 'loja',
    fonte: 'camera',
    explicacao: 'Pessoa na loja, no depósito ou na câmara fria depois do fechamento.',
  },
};

/** O que o sistema fez (escada de resposta, da mais leve à mais forte). */
export type Acao = 'aviso_na_tela' | 'fiscal_chamado' | 'pagamento_retido' | 'conferencia_na_saida' | 'revisao_gerente' | 'seguranca_avisada';

export const ACOES: Record<Acao, { nome: string; nivel: 1 | 2 | 3; descricao: string }> = {
  aviso_na_tela: { nome: 'Aviso na tela', nivel: 1, descricao: 'O terminal pede ao cliente para conferir o item, com a imagem do momento. Ninguém é abordado.' },
  fiscal_chamado: { nome: 'Fiscal chamado', nivel: 2, descricao: 'O fiscal recebe no celular o vídeo de 10 s e o cupom, e vai ao terminal "ajudar".' },
  pagamento_retido: { nome: 'Pagamento aguardando fiscal', nivel: 3, descricao: 'O terminal só conclui com liberação do fiscal (como já acontece com bebida alcoólica).' },
  conferencia_na_saida: { nome: 'Conferência na saída', nivel: 3, descricao: 'Conferência de rotina do cupom na saída, sorteada com peso maior para compras de risco.' },
  revisao_gerente: { nome: 'Revisão do gerente', nivel: 2, descricao: 'Vai para a fila de revisão com vídeo e cupom, sem ação no momento.' },
  seguranca_avisada: { nome: 'Segurança avisada', nivel: 3, descricao: 'Equipe de segurança recebe o alerta com a imagem para acompanhar.' },
};

export type Status = 'autocorrigida' | 'nova' | 'em_analise' | 'confirmada' | 'erro_do_cliente' | 'falso_alerta';

export const STATUS: Record<Status, { nome: string; tom: 'sucesso' | 'alerta' | 'erro' | 'neutro' | 'primario' }> = {
  autocorrigida: { nome: 'Corrigida pelo cliente', tom: 'sucesso' },
  nova: { nome: 'Nova', tom: 'erro' },
  em_analise: { nome: 'Em análise', tom: 'alerta' },
  confirmada: { nome: 'Perda confirmada', tom: 'erro' },
  erro_do_cliente: { nome: 'Erro sem intenção (recuperado)', tom: 'primario' },
  falso_alerta: { nome: 'Falso alerta', tom: 'neutro' },
};

/** Linha de cupom (o que foi registrado) ou do que a câmera viu. */
export type LinhaItem = { sku: string; nome: string; qtd: number; preco: number; porPeso?: boolean };

export type Evento = { seg: number; texto: string; fonte: 'camera' | 'pdv' | 'balanca' | 'sistema' | 'equipe' };

export type Ocorrencia = {
  id: string;
  tipo: TipoOcorrencia;
  lojaId: string;
  terminalId: string | null;
  operadorId: string | null;
  quando: string; // ISO local (America/Recife), ex.: 2026-11-27T18:42:10
  valor: number; // R$ em risco
  recuperado: number; // R$ efetivamente recuperado (autocorreção, pagamento, devolução)
  risco: number; // 0-100
  status: Status;
  acao: Acao;
  resumo: string;
  registrado: LinhaItem[]; // o que o PDV registrou
  visto: LinhaItem[]; // o que a câmera/balança viu
  linhaDoTempo: Evento[];
  video: string | null; // clipe de evidência (demonstração)
};

// ---------------------------------------------------------------------------
// Cadastros de demonstração
// ---------------------------------------------------------------------------

export const LOJAS: Loja[] = [
  { id: 'l1', nome: 'Loja 01', bairro: 'Centro', sco: 8, pdv: 14 },
  { id: 'l2', nome: 'Loja 02', bairro: 'Zona Norte', sco: 6, pdv: 10 },
  { id: 'l3', nome: 'Loja 03', bairro: 'Zona Sul', sco: 4, pdv: 8 },
];

export const PRODUTOS: Produto[] = [
  { sku: 'p01', ean: '7891000100103', nome: 'Leite UHT integral 1 L', preco: 5.49, porPeso: false, categoria: 'Mercearia', altoValor: false },
  { sku: 'p02', ean: '7894900011517', nome: 'Refrigerante cola 2 L', preco: 9.99, porPeso: false, categoria: 'Bebidas', altoValor: false },
  { sku: 'p03', ean: '7896005800010', nome: 'Cerveja lata 350 ml', preco: 4.29, porPeso: false, categoria: 'Bebidas', altoValor: true },
  { sku: 'p04', ean: '5000267024011', nome: 'Whisky 12 anos 1 L', preco: 189.9, porPeso: false, categoria: 'Bebidas', altoValor: true },
  { sku: 'p05', ean: '7896094902015', nome: 'Azeite extravirgem 500 ml', preco: 42.9, porPeso: false, categoria: 'Mercearia', altoValor: true },
  { sku: 'p06', ean: '7891910000197', nome: 'Café torrado 500 g', preco: 24.9, porPeso: false, categoria: 'Mercearia', altoValor: true },
  { sku: 'p07', ean: '7891000053508', nome: 'Chocolate barra 90 g', preco: 7.49, porPeso: false, categoria: 'Bomboniere', altoValor: true },
  { sku: 'p08', ean: '7891150037267', nome: 'Desodorante aerosol 150 ml', preco: 18.9, porPeso: false, categoria: 'Higiene', altoValor: true },
  { sku: 'p09', ean: '7891024134702', nome: 'Sabonete 85 g', preco: 2.49, porPeso: false, categoria: 'Higiene', altoValor: false },
  { sku: 'p10', ean: '7896036090244', nome: 'Iogurte natural 170 g', preco: 3.79, porPeso: false, categoria: 'Frios', altoValor: false },
  { sku: 'p11', ean: '2000001000001', nome: 'Picanha bovina (kg)', preco: 79.9, porPeso: true, categoria: 'Açougue', altoValor: true },
  { sku: 'p12', ean: '2000002000008', nome: 'Banana prata (kg)', preco: 5.99, porPeso: true, categoria: 'Hortifrúti', altoValor: false },
  { sku: 'p13', ean: '2000003000005', nome: 'Castanha de caju (kg)', preco: 89.9, porPeso: true, categoria: 'Granel', altoValor: true },
  { sku: 'p14', ean: '2000004000002', nome: 'Batata inglesa (kg)', preco: 6.49, porPeso: true, categoria: 'Hortifrúti', altoValor: false },
  { sku: 'p15', ean: '7891079000229', nome: 'Água mineral 1,5 L', preco: 2.99, porPeso: false, categoria: 'Bebidas', altoValor: false },
  { sku: 'p16', ean: '7896102501506', nome: 'Fralda pacote G', preco: 64.9, porPeso: false, categoria: 'Higiene', altoValor: true },
  { sku: 'p17', ean: '7891025101178', nome: 'Queijo muçarela fatiado (kg)', preco: 49.9, porPeso: true, categoria: 'Frios', altoValor: true },
  { sku: 'p18', ean: '7896004000015', nome: 'Arroz tipo 1 5 kg', preco: 27.9, porPeso: false, categoria: 'Mercearia', altoValor: false },
];

export const produto = (sku: string) => PRODUTOS.find((p) => p.sku === sku)!;

export const TERMINAIS: Terminal[] = LOJAS.flatMap((l) => [
  ...Array.from({ length: l.sco }, (_, i) => ({ id: `${l.id}-sco${i + 1}`, lojaId: l.id, tipo: 'sco' as const, numero: i + 1, nome: `Autoatendimento ${String(i + 1).padStart(2, '0')}` })),
  ...Array.from({ length: l.pdv }, (_, i) => ({ id: `${l.id}-pdv${i + 1}`, lojaId: l.id, tipo: 'pdv' as const, numero: i + 1, nome: `Caixa ${String(i + 1).padStart(2, '0')}` })),
]);

export const terminal = (id: string | null) => (id ? TERMINAIS.find((t) => t.id === id) ?? null : null);
export const loja = (id: string) => LOJAS.find((l) => l.id === id)!;

// Nomes fictícios (operadores de demonstração).
const NOMES = [
  'Ana P.', 'Bruno S.', 'Carla M.', 'Diego R.', 'Elaine F.', 'Fábio L.', 'Gabriela T.', 'Hugo A.', 'Isabela C.', 'João V.',
  'Karina D.', 'Lucas B.', 'Marina O.', 'Nilton G.', 'Olívia H.', 'Paulo E.', 'Queila N.', 'Rafael I.', 'Sabrina J.', 'Tiago K.',
  'Úrsula Q.', 'Vítor W.', 'Wanessa Y.', 'Yago Z.', 'Zilda X.', 'Alan U.', 'Bianca R.', 'César M.', 'Débora L.', 'Ênio P.',
  'Flávia S.', 'Gustavo T.',
];

export const OPERADORES: Operador[] = NOMES.map((nome, i) => ({
  id: `op${String(i + 1).padStart(2, '0')}`,
  nome,
  lojaId: LOJAS[i % 3].id,
  turno: (['manhã', 'tarde', 'noite'] as const)[Math.floor(i / 3) % 3],
}));

export const operador = (id: string | null) => (id ? OPERADORES.find((o) => o.id === id) ?? null : null);

// ---------------------------------------------------------------------------
// Datas e aleatoriedade determinística
// ---------------------------------------------------------------------------

export const FUSO = 'America/Recife';

/** Data de hoje (AAAA-MM-DD) e hora atual no fuso da loja. */
export function agora(): { data: string; hora: number; minuto: number } {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
  const p = (t: string) => partes.find((x) => x.type === t)!.value;
  return { data: `${p('year')}-${p('month')}-${p('day')}`, hora: Number(p('hour')) % 24, minuto: Number(p('minute')) };
}

export function somarDias(data: string, n: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** PRNG mulberry32. */
export function aleatorio(semente: number) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sementeDe(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

const escolher = <T,>(r: () => number, lista: readonly T[]) => lista[Math.floor(r() * lista.length)];
const arred = (n: number) => Math.round(n * 100) / 100;

/** Peso por hora do dia (07h-22h) no movimento de uma loja de vizinhança. */
export const CURVA_HORA = [0, 0, 0, 0, 0, 0, 0, 0.35, 0.6, 0.8, 0.95, 1, 0.9, 0.7, 0.6, 0.65, 0.8, 0.95, 1, 0.9, 0.6, 0.35, 0.15, 0];

// ---------------------------------------------------------------------------
// Movimento diário (base para taxas)
// ---------------------------------------------------------------------------

export type Movimento = { data: string; lojaId: string; cuponsSco: number; cuponsPdv: number; vendasSco: number; vendasPdv: number };

export function movimentoDia(data: string, lojaId: string): Movimento {
  const r = aleatorio(sementeDe(`mov-${data}-${lojaId}`));
  const l = loja(lojaId);
  const dow = new Date(`${data}T12:00:00Z`).getUTCDay();
  const fator = [1.05, 0.85, 0.85, 0.9, 0.95, 1.15, 1.35][dow];
  const cuponsSco = Math.round(l.sco * 120 * fator * (0.9 + r() * 0.2));
  const cuponsPdv = Math.round(l.pdv * 95 * fator * (0.9 + r() * 0.2));
  return { data, lojaId, cuponsSco, cuponsPdv, vendasSco: arred(cuponsSco * (48 + r() * 10)), vendasPdv: arred(cuponsPdv * (96 + r() * 20)) };
}

// ---------------------------------------------------------------------------
// Geração de ocorrências
// ---------------------------------------------------------------------------

/** Frequência relativa e faixa de valor de cada tipo. */
const PERFIL: Record<TipoOcorrencia, { peso: number; min: number; max: number }> = {
  quantidade_divergente: { peso: 16, min: 8, max: 120 },
  item_nao_registrado: { peso: 26, min: 3, max: 60 },
  troca_de_codigo: { peso: 6, min: 15, max: 190 },
  hortifruti_trocado: { peso: 9, min: 10, max: 95 },
  peso_divergente: { peso: 10, min: 4, max: 45 },
  item_no_carrinho: { peso: 7, min: 20, max: 110 },
  saida_sem_pagar: { peso: 2, min: 60, max: 420 },
  cancelamento_apos_ensacar: { peso: 5, min: 5, max: 70 },
  passou_sem_registrar: { peso: 6, min: 8, max: 90 },
  cancelamento_sem_cliente: { peso: 3, min: 20, max: 160 },
  desconto_fora_da_regra: { peso: 3, min: 5, max: 80 },
  devolucao_suspeita: { peso: 1.5, min: 30, max: 250 },
  alto_valor_manuseio: { peso: 4, min: 15, max: 120 },
  saida_sem_caixa: { peso: 2.5, min: 25, max: 350 },
  fora_do_horario: { peso: 0.6, min: 0, max: 0 },
};

const TIPOS_LISTA = Object.keys(PERFIL) as TipoOcorrencia[];
const PESO_TOTAL = TIPOS_LISTA.reduce((s, t) => s + PERFIL[t].peso, 0);

function sortearTipo(r: () => number): TipoOcorrencia {
  let x = r() * PESO_TOTAL;
  for (const t of TIPOS_LISTA) {
    x -= PERFIL[t].peso;
    if (x <= 0) return t;
  }
  return 'item_nao_registrado';
}

function sortearHora(r: () => number, fechado = false) {
  if (fechado) return 22 + Math.floor(r() * 2) + (r() < 0.5 ? 0 : 0);
  let x = r() * CURVA_HORA.reduce((s, v) => s + v, 0);
  for (let h = 0; h < 24; h++) {
    x -= CURVA_HORA[h];
    if (x <= 0) return h;
  }
  return 18;
}

// Operadores com comportamento fora da curva (para a tela de caixas mostrar
// algo para investigar). Na demonstração: op05 e op17.
export const OPERADORES_ATIPICOS = ['op05', 'op17'];

const VIDEO_SCO = '/bonanza/autoatendimento.mp4';
const VIDEO_PDV = '/bonanza/caixas.mp4';

function montar(r: () => number, tipo: TipoOcorrencia, lojaId: string, quando: string, id: string): Ocorrencia {
  const info = TIPOS[tipo];
  const scos = TERMINAIS.filter((t) => t.lojaId === lojaId && t.tipo === 'sco');
  const pdvs = TERMINAIS.filter((t) => t.lojaId === lojaId && t.tipo === 'pdv');
  const ops = OPERADORES.filter((o) => o.lojaId === lojaId);
  const atipicos = ops.filter((o) => OPERADORES_ATIPICOS.includes(o.id));

  let terminalId: string | null = null;
  let operadorId: string | null = null;
  if (info.area === 'autoatendimento') terminalId = escolher(r, scos).id;
  if (info.area === 'caixa') {
    terminalId = escolher(r, pdvs).id;
    operadorId = (atipicos.length && r() < 0.45 ? escolher(r, atipicos) : escolher(r, ops)).id;
  }

  // Itens: um "fundo" de compra normal + o item do problema.
  const base = PRODUTOS.filter((p) => !p.porPeso && !p.altoValor);
  const fundo: LinhaItem[] = Array.from({ length: 2 + Math.floor(r() * 4) }, () => {
    const p = escolher(r, base);
    return { sku: p.sku, nome: p.nome, qtd: 1 + Math.floor(r() * 3), preco: p.preco };
  }).filter((l, i, a) => a.findIndex((x) => x.sku === l.sku) === i);

  let registrado: LinhaItem[] = [...fundo];
  let visto: LinhaItem[] = fundo.map((l) => ({ ...l }));
  let valor = 0;
  let resumo = '';
  const eventos: Evento[] = [];

  const p = (sku: string) => produto(sku);
  switch (tipo) {
    case 'quantidade_divergente': {
      const prod = p(escolher(r, ['p03', 'p02', 'p10', 'p15', 'p07', 'p01']));
      const levou = 6 + Math.floor(r() * 9);
      const digitou = Math.max(1, levou - (2 + Math.floor(r() * 5)));
      registrado.push({ sku: prod.sku, nome: prod.nome, qtd: digitou, preco: prod.preco });
      visto.push({ sku: prod.sku, nome: prod.nome, qtd: levou, preco: prod.preco });
      valor = (levou - digitou) * prod.preco;
      resumo = `${prod.nome}: 1 bip, quantidade digitada ${digitou}, câmera contou ${levou} indo para a sacola.`;
      eventos.push(
        { seg: 0, fonte: 'pdv', texto: `Bip de ${prod.nome}` },
        { seg: 3, fonte: 'pdv', texto: `Quantidade alterada manualmente para ${digitou}` },
        { seg: 4, fonte: 'camera', texto: `Câmera do terminal conta ${levou} unidades passando para a área de ensacamento` },
        { seg: 5, fonte: 'sistema', texto: `Divergência de ${levou - digitou} unidade(s) · ${brl((levou - digitou) * prod.preco)}` },
      );
      break;
    }
    case 'item_nao_registrado':
    case 'passou_sem_registrar': {
      const prod = p(escolher(r, ['p06', 'p05', 'p08', 'p07', 'p02', 'p16', 'p18']));
      const q = r() < 0.75 ? 1 : 2;
      visto.push({ sku: prod.sku, nome: prod.nome, qtd: q, preco: prod.preco });
      valor = q * prod.preco;
      resumo = tipo === 'item_nao_registrado' ? `${prod.nome} passou pela área do leitor e foi para a sacola sem bip.` : `${prod.nome} passou pelo leitor do caixa sem registro.`;
      eventos.push(
        { seg: 0, fonte: 'camera', texto: `Produto reconhecido na mão: ${prod.nome}` },
        { seg: 2, fonte: 'camera', texto: 'Movimento da área do leitor para a sacola' },
        { seg: 4, fonte: 'pdv', texto: 'Nenhum registro correspondente em 4 s' },
      );
      break;
    }
    case 'troca_de_codigo': {
      const real = p(escolher(r, ['p04', 'p05', 'p16', 'p06', 'p08']));
      const falso = p(escolher(r, ['p09', 'p15', 'p10']));
      registrado.push({ sku: falso.sku, nome: falso.nome, qtd: 1, preco: falso.preco });
      visto.push({ sku: real.sku, nome: real.nome, qtd: 1, preco: real.preco });
      valor = real.preco - falso.preco;
      resumo = `Bip de "${falso.nome}" (${brl(falso.preco)}), câmera reconhece "${real.nome}" (${brl(real.preco)}).`;
      eventos.push(
        { seg: 0, fonte: 'pdv', texto: `Bip: ${falso.nome}` },
        { seg: 0, fonte: 'camera', texto: `Produto reconhecido na mão: ${real.nome} (confiança 94%)` },
        { seg: 1, fonte: 'sistema', texto: 'Produto da imagem não corresponde ao código bipado' },
      );
      break;
    }
    case 'hortifruti_trocado': {
      const real = p(escolher(r, ['p11', 'p13', 'p17']));
      const falso = p(escolher(r, ['p12', 'p14']));
      const kg = arred(0.4 + r() * 1.4);
      registrado.push({ sku: falso.sku, nome: falso.nome, qtd: kg, preco: falso.preco, porPeso: true });
      visto.push({ sku: real.sku, nome: real.nome, qtd: kg, preco: real.preco, porPeso: true });
      valor = kg * (real.preco - falso.preco);
      resumo = `Na balança: ${kg.toFixed(3).replace('.', ',')} kg registrados como ${falso.nome}; a câmera da balança vê ${real.nome}.`;
      eventos.push(
        { seg: 0, fonte: 'balanca', texto: `Balança: ${kg.toFixed(3).replace('.', ',')} kg` },
        { seg: 2, fonte: 'pdv', texto: `Cliente escolhe na tela: ${falso.nome}` },
        { seg: 2, fonte: 'camera', texto: `Câmera da balança reconhece: ${real.nome}` },
      );
      break;
    }
    case 'peso_divergente': {
      const prod = p(escolher(r, ['p18', 'p02', 'p05', 'p06']));
      visto.push({ sku: prod.sku, nome: prod.nome, qtd: 1, preco: prod.preco });
      valor = prod.preco;
      const g = Math.round(400 + r() * 2000);
      resumo = `A área de ensacamento pesou ${g} g a mais do que os itens registrados explicam. Peso compatível com ${prod.nome}.`;
      eventos.push({ seg: 0, fonte: 'balanca', texto: `Peso esperado na sacola ${(g * 3).toLocaleString('pt-BR')} g, medido ${(g * 4).toLocaleString('pt-BR')} g` }, { seg: 1, fonte: 'sistema', texto: `Diferença de ${g} g sem registro` });
      break;
    }
    case 'item_no_carrinho': {
      const prod = p(escolher(r, ['p18', 'p16', 'p02']));
      const q = 1 + Math.floor(r() * 2);
      visto.push({ sku: prod.sku, nome: prod.nome, qtd: q, preco: prod.preco });
      valor = q * prod.preco;
      resumo = `${q}× ${prod.nome} continua(m) no cesto de baixo do carrinho ao iniciar o pagamento.`;
      eventos.push({ seg: 0, fonte: 'pdv', texto: 'Cliente toca em "Finalizar compra"' }, { seg: 0, fonte: 'camera', texto: `Câmera vê ${prod.nome} no carrinho` });
      break;
    }
    case 'saida_sem_pagar': {
      const extras = PRODUTOS.filter((x) => !x.porPeso).slice(0, 6);
      for (const e of extras.slice(0, 2 + Math.floor(r() * 3))) {
        registrado.push({ sku: e.sku, nome: e.nome, qtd: 1, preco: e.preco });
        visto.push({ sku: e.sku, nome: e.nome, qtd: 1, preco: e.preco });
      }
      valor = total(registrado);
      resumo = `Compra registrada de ${brl(valor)}; cliente saiu do terminal com as sacolas sem concluir o pagamento.`;
      eventos.push({ seg: 0, fonte: 'pdv', texto: 'Tela de pagamento aberta' }, { seg: 8, fonte: 'camera', texto: 'Cliente deixa o terminal levando as sacolas' }, { seg: 9, fonte: 'pdv', texto: 'Pagamento não concluído' });
      break;
    }
    case 'cancelamento_apos_ensacar': {
      const prod = p(escolher(r, ['p06', 'p05', 'p08', 'p03']));
      visto.push({ sku: prod.sku, nome: prod.nome, qtd: 1, preco: prod.preco });
      valor = prod.preco;
      resumo = `${prod.nome} foi bipado, ensacado e depois cancelado na tela; continua na sacola.`;
      eventos.push({ seg: 0, fonte: 'pdv', texto: `Bip: ${prod.nome}` }, { seg: 3, fonte: 'camera', texto: 'Item colocado na sacola' }, { seg: 21, fonte: 'pdv', texto: `Item cancelado: ${prod.nome}` }, { seg: 22, fonte: 'camera', texto: 'Item não volta para a área do leitor' });
      break;
    }
    case 'cancelamento_sem_cliente': {
      valor = arred(PERFIL[tipo].min + r() * (PERFIL[tipo].max - PERFIL[tipo].min));
      registrado = [];
      visto = [];
      resumo = `Cancelamento de cupom de ${brl(valor)} 6 min depois da venda, sem cliente no caixa.`;
      eventos.push({ seg: 0, fonte: 'camera', texto: 'Nenhuma pessoa no lado do cliente' }, { seg: 0, fonte: 'pdv', texto: `Cancelamento de cupom · ${brl(valor)}` });
      break;
    }
    case 'desconto_fora_da_regra': {
      const prod = p(escolher(r, ['p11', 'p04', 'p05', 'p16']));
      const pct = 20 + Math.floor(r() * 50);
      registrado.push({ sku: prod.sku, nome: `${prod.nome} (desconto manual ${pct}%)`, qtd: 1, preco: arred(prod.preco * (1 - pct / 100)) });
      visto.push({ sku: prod.sku, nome: prod.nome, qtd: 1, preco: prod.preco });
      valor = prod.preco * (pct / 100);
      resumo = `Desconto manual de ${pct}% em ${prod.nome}, sem promoção cadastrada.`;
      eventos.push({ seg: 0, fonte: 'pdv', texto: `Preço alterado manualmente (${pct}%)` }, { seg: 1, fonte: 'pdv', texto: 'Senha de fiscal usada' });
      break;
    }
    case 'devolucao_suspeita': {
      valor = arred(PERFIL[tipo].min + r() * (PERFIL[tipo].max - PERFIL[tipo].min));
      registrado = [];
      visto = [];
      resumo = `Devolução de ${brl(valor)} registrada sem produto visível no balcão.`;
      eventos.push({ seg: 0, fonte: 'pdv', texto: `Devolução · ${brl(valor)}` }, { seg: 0, fonte: 'camera', texto: 'Nenhum produto entregue no balcão' });
      break;
    }
    case 'alto_valor_manuseio': {
      const prod = p(escolher(r, ['p08', 'p07', 'p05', 'p06', 'p03']));
      const q = 2 + Math.floor(r() * 4);
      registrado = [];
      visto = [{ sku: prod.sku, nome: prod.nome, qtd: q, preco: prod.preco }];
      valor = q * prod.preco;
      resumo = `Pessoa retirou ${q} unidades de ${prod.nome} e ficou ${4 + Math.floor(r() * 6)} min na área.`;
      eventos.push({ seg: 0, fonte: 'camera', texto: `Entrada na área de ${prod.categoria}` }, { seg: 40, fonte: 'camera', texto: `${q} itens retirados da prateleira` });
      break;
    }
    case 'saida_sem_caixa': {
      registrado = [];
      valor = arred(PERFIL[tipo].min + r() * (PERFIL[tipo].max - PERFIL[tipo].min));
      visto = [{ sku: 'p04', nome: 'Volume na mochila (estimado)', qtd: 1, preco: valor }];
      resumo = 'Pessoa que retirou produtos na loja saiu pela entrada sem passar por nenhum caixa.';
      eventos.push({ seg: 0, fonte: 'camera', texto: 'Retirada de produtos no corredor 6' }, { seg: 180, fonte: 'camera', texto: 'Passagem pela porta de entrada, sentido saída' });
      break;
    }
    case 'fora_do_horario': {
      registrado = [];
      visto = [];
      valor = 0;
      resumo = 'Movimento no depósito depois do fechamento.';
      eventos.push({ seg: 0, fonte: 'camera', texto: 'Pessoa detectada no depósito' });
      break;
    }
  }

  valor = arred(Math.max(valor, 0));

  // Decisão: risco e ação proporcional. Itens de baixo valor e primeira
  // ocorrência -> aviso na tela; valor alto ou padrão repetido -> fiscal.
  let risco = Math.round(25 + Math.min(valor, 200) / 4 + r() * 25);
  if (['troca_de_codigo', 'saida_sem_pagar', 'cancelamento_apos_ensacar', 'saida_sem_caixa', 'cancelamento_sem_cliente', 'devolucao_suspeita'].includes(tipo)) risco += 20;
  if (operadorId && OPERADORES_ATIPICOS.includes(operadorId)) risco += 15;
  risco = Math.min(99, risco);

  let acao: Acao;
  if (info.area === 'autoatendimento') {
    if (tipo === 'saida_sem_pagar') acao = 'conferencia_na_saida';
    else if (risco < 55) acao = 'aviso_na_tela';
    else if (risco < 80) acao = 'fiscal_chamado';
    else acao = 'pagamento_retido';
  } else if (info.area === 'caixa') acao = 'revisao_gerente';
  else acao = tipo === 'fora_do_horario' ? 'seguranca_avisada' : risco > 70 ? 'seguranca_avisada' : 'revisao_gerente';

  // Desfecho (o ECR 2026 aponta >80% de autocorreção com aviso na tela).
  const x = r();
  let status: Status;
  let recuperado = 0;
  if (acao === 'aviso_na_tela') {
    status = x < 0.82 ? 'autocorrigida' : x < 0.92 ? 'erro_do_cliente' : 'falso_alerta';
  } else if (acao === 'fiscal_chamado' || acao === 'pagamento_retido') {
    status = x < 0.5 ? 'erro_do_cliente' : x < 0.85 ? 'confirmada' : 'falso_alerta';
  } else {
    status = x < 0.55 ? 'confirmada' : x < 0.8 ? 'em_analise' : 'falso_alerta';
  }
  if (status === 'autocorrigida' || status === 'erro_do_cliente') recuperado = valor;
  if (status === 'confirmada' && info.area === 'autoatendimento') recuperado = r() < 0.7 ? valor : 0; // pagou na abordagem

  if (acao === 'aviso_na_tela') eventos.push({ seg: (eventos.at(-1)?.seg ?? 0) + 1, fonte: 'sistema', texto: 'Aviso na tela: "Confira este item" com a imagem do momento' });
  if (acao === 'fiscal_chamado') eventos.push({ seg: (eventos.at(-1)?.seg ?? 0) + 1, fonte: 'sistema', texto: 'Fiscal recebe vídeo de 10 s e cupom no celular' });
  if (acao === 'pagamento_retido') eventos.push({ seg: (eventos.at(-1)?.seg ?? 0) + 1, fonte: 'sistema', texto: 'Pagamento aguardando liberação do fiscal' });
  const fim = (eventos.at(-1)?.seg ?? 0) + 6 + Math.floor(r() * 30);
  const desfecho: Record<Status, string> = {
    autocorrigida: 'Cliente corrigiu o registro na tela',
    erro_do_cliente: 'Fiscal ajudou a registrar o item; cliente pagou',
    confirmada: recuperado ? 'Fiscal conferiu; item registrado e pago' : 'Perda confirmada na revisão do vídeo',
    em_analise: 'Aguardando revisão do gerente',
    falso_alerta: 'Revisado: sem divergência (marcado como falso alerta para a IA aprender)',
    nova: 'Aguardando ação',
  };
  eventos.push({ seg: fim, fonte: status === 'autocorrigida' ? 'pdv' : 'equipe', texto: desfecho[status] });

  return {
    id,
    tipo,
    lojaId,
    terminalId,
    operadorId,
    quando,
    valor,
    recuperado: arred(recuperado),
    risco,
    status,
    acao,
    resumo,
    registrado,
    visto,
    linhaDoTempo: eventos,
    video: info.area === 'autoatendimento' ? VIDEO_SCO : info.area === 'caixa' ? VIDEO_PDV : null,
  };
}

/** Ocorrências de um dia em uma loja (determinístico). Hoje: só até a hora atual. */
export function ocorrenciasDia(data: string, lojaId: string): Ocorrencia[] {
  const mov = movimentoDia(data, lojaId);
  const r = aleatorio(sementeDe(`oc-${data}-${lojaId}`));
  // ~2,6% dos cupons do autoatendimento geram algum alerta (faixa do ECR: 1% a 4,8%),
  // mais os do caixa e da loja.
  const n = Math.round(mov.cuponsSco * 0.026 + mov.cuponsPdv * 0.0035 + 2 + r() * 3);
  const hoje = agora();
  const lista: Ocorrencia[] = [];
  for (let i = 0; i < n; i++) {
    const tipo = sortearTipo(r);
    const h = sortearHora(r, tipo === 'fora_do_horario');
    const m = Math.floor(r() * 60);
    const s = Math.floor(r() * 60);
    const quando = `${data}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    const oc = montar(r, tipo, lojaId, quando, `${data.replaceAll('-', '')}-${lojaId}-${String(i + 1).padStart(3, '0')}`);
    if (data === hoje.data && (h > hoje.hora || (h === hoje.hora && m > hoje.minuto))) continue;
    lista.push(oc);
  }
  // As de hoje ainda abertas: as mais recentes ficam "nova".
  if (data === hoje.data) {
    lista
      .sort((a, b) => b.quando.localeCompare(a.quando))
      .slice(0, 4)
      .forEach((o) => {
        if (o.status === 'em_analise' || o.status === 'confirmada') o.status = 'nova';
      });
  }
  return lista.sort((a, b) => b.quando.localeCompare(a.quando));
}

/** Ocorrências de um período (inclusive), todas as lojas ou uma. */
export function ocorrencias(inicio: string, fim: string, lojaId?: string): Ocorrencia[] {
  const out: Ocorrencia[] = [];
  for (let d = fim; d >= inicio; d = somarDias(d, -1)) for (const l of LOJAS) if (!lojaId || l.id === lojaId) out.push(...ocorrenciasDia(d, l.id));
  return out;
}

export function ocorrenciaPorId(id: string): Ocorrencia | null {
  const [d, lojaId] = id.split('-');
  if (!d || d.length !== 8 || !lojaId) return null;
  const data = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  return ocorrenciasDia(data, lojaId).find((o) => o.id === id) ?? null;
}

// ---------------------------------------------------------------------------
// Indicadores
// ---------------------------------------------------------------------------

export function total(linhas: LinhaItem[]) {
  return arred(linhas.reduce((s, l) => s + l.qtd * l.preco, 0));
}

export type Resumo = {
  ocorrencias: number;
  emRisco: number;
  recuperado: number;
  autocorrigidas: number;
  confirmadas: number;
  falsos: number;
  abertas: number;
  taxaAutocorrecao: number; // % das que tiveram aviso na tela
  precisao: number; // % que não foram falso alerta
};

export function resumir(lista: Ocorrencia[]): Resumo {
  const avisos = lista.filter((o) => o.acao === 'aviso_na_tela');
  const fechadas = lista.filter((o) => o.status !== 'nova' && o.status !== 'em_analise');
  return {
    ocorrencias: lista.length,
    emRisco: arred(lista.reduce((s, o) => s + o.valor, 0)),
    recuperado: arred(lista.reduce((s, o) => s + o.recuperado, 0)),
    autocorrigidas: lista.filter((o) => o.status === 'autocorrigida').length,
    confirmadas: lista.filter((o) => o.status === 'confirmada').length,
    falsos: lista.filter((o) => o.status === 'falso_alerta').length,
    abertas: lista.filter((o) => o.status === 'nova' || o.status === 'em_analise').length,
    taxaAutocorrecao: avisos.length ? (avisos.filter((o) => o.status === 'autocorrigida').length / avisos.length) * 100 : 0,
    precisao: fechadas.length ? (fechadas.filter((o) => o.status !== 'falso_alerta').length / fechadas.length) * 100 : 0,
  };
}

// ---------------------------------------------------------------------------
// Exceções do caixa (PDV) por operador: base para a tela de caixas
// ---------------------------------------------------------------------------

export type ExcecoesOperador = {
  operadorId: string;
  cupons: number;
  cancelamentosItem: number;
  cancelamentosCupom: number;
  quantidadeManual: number;
  codigoDigitado: number;
  descontosManuais: number;
  devolucoes: number;
  semRegistroCamera: number; // itens vistos passando sem registro (câmera)
  gavetaSemVenda: number;
};

/** Contagem de exceções do PDV no período, por operador. Atípicos fogem da média. */
export function excecoesPorOperador(inicio: string, fim: string, lojaId?: string): ExcecoesOperador[] {
  const ops = OPERADORES.filter((o) => !lojaId || o.lojaId === lojaId);
  const dias: string[] = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d);
  return ops.map((o) => {
    const r = aleatorio(sementeDe(`exc-${o.id}-${inicio}-${fim}`));
    const atipico = OPERADORES_ATIPICOS.includes(o.id);
    const cupons = Math.round(dias.length * (150 + r() * 60));
    const k = cupons / 1000;
    // Valor esperado com 1 casa (num período de 1 dia, arredondar para inteiro zerava as taxas).
    const f = (base: number, mult = 3) => Math.round(k * base * (0.7 + r() * 0.6) * (atipico ? mult : 1) * 10) / 10;
    return {
      operadorId: o.id,
      cupons,
      cancelamentosItem: f(9, 2.6),
      cancelamentosCupom: f(1.4, 3.4),
      quantidadeManual: f(14, 1.8),
      codigoDigitado: f(6, 2.2),
      descontosManuais: f(1.1, 4),
      devolucoes: f(0.5, 3),
      semRegistroCamera: f(0.6, 6),
      gavetaSemVenda: f(0.8, 3),
    };
  });
}

// ---------------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------------

export function brl(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function num(n: number, casas = 0) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function hora(iso: string) {
  return iso.slice(11, 16);
}

export function dataCurta(iso: string) {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
