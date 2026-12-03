// Textos do autoatendimento (servidor e navegador).

export const DIV = {
  ITEM_SEM_BIP: {
    curto: 'Passou sem registrar',
    tela: 'Um produto passou pelo leitor e não foi registrado. Passe de novo, com o código de barras virado para o vidro.',
    explicacao: 'As duas câmeras viram o produto passar sobre o leitor e o PDV não registrou nada nesse momento.',
  },
  ITENS_JUNTOS: {
    curto: 'Dois juntos, um bip',
    tela: 'Passaram 2 produtos juntos e entrou 1 no cupom. Passe o outro, um de cada vez.',
    explicacao: 'As duas câmeras contaram 2 produtos na mesma passagem e o PDV registrou só 1.',
  },
  ITEM_FORA_DO_FLUXO: {
    curto: 'Deixado de lado',
    tela: 'Há um produto ao lado do leitor. Lembre de registrá-lo antes de pagar.',
    explicacao: 'Um produto ficou parado ao lado do leitor, fora do cesto, do leitor e da sacola, por mais de 15 s.',
  },
  ITEM_NO_CESTO: {
    curto: 'Esquecido no cesto',
    tela: 'Ainda há produtos no cesto. Deseja registrá-los?',
    explicacao: 'O cliente tocou em Pagar com produto no cesto.',
  },
  PRODUTO_DIFERENTE: {
    curto: 'Produto diferente do registrado',
    tela: 'O produto registrado não parece ser o que passou pelo leitor. Confira o item e registre de novo.',
    explicacao: 'A câmera comparou o produto que passou no leitor com o catálogo e viu que ele é diferente do item registrado no PDV.',
  },
} as const;

export const STATUS = {
  corrigida_pelo_cliente: { nome: 'Cliente corrigiu na tela', variante: 'success' },
  corrigida_pelo_fiscal: { nome: 'Fiscal corrigiu na tela', variante: 'success' },
  fiscal: { nome: 'Foi para o fiscal', variante: 'error' },
} as const;

export const PAPEL_CAMERA = { cesto: 'Cesto', leitor: 'Leitor', sacola: 'Sacolas' } as const;

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function mmss(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const segundos = (t: number) => `${t.toFixed(1).replace('.', ',')} s`;

/** Retorno do fiscal sobre o alerta (guardado no navegador). */
export const RETORNO = {
  abordou: { nome: 'Cliente registrou o produto', tom: 'sucesso' },
  furto: { nome: 'Cliente recusou: furto', tom: 'erro' },
  falso: { nome: 'Falso alarme', tom: 'neutro' },
} as const;
export type Retorno = keyof typeof RETORNO;

/** Hora do relógio de um instante da compra: o nome traz a hora de início ("... das 14:32"). */
export function horario(nomeCompra: string, t: number) {
  const m = nomeCompra.match(/(\d{1,2}):(\d{2})\s*$/);
  if (!m) return mmss(t);
  const total = Number(m[1]) * 3600 + Number(m[2]) * 60 + Math.floor(t);
  const hh = Math.floor(total / 3600) % 24;
  const mm = Math.floor((total % 3600) / 60);
  const ss = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
