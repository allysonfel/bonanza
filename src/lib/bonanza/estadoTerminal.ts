// Estado de um autoatendimento num instante do vídeo, para a Central dos
// autoatendimentos. Mesma lógica do Terminal ao vivo (TerminalAoVivo.tsx):
// o aviso fica na tela do cliente de t_tela até a correção; o fiscal entra em
// t_fiscal quando o cliente vai pagar sem corrigir.

import type { Compra, Divergencia } from './autoatendimento';

export type SituacaoTerminal = 'normal' | 'aviso' | 'corrigido' | 'fiscal' | 'pagamento';

export type EstadoTerminal = {
  situacao: SituacaoTerminal;
  itens: number;
  total: number;
  /** Divergência que explica a situação (aviso na tela, fiscal ou a que acabou de ser corrigida). */
  divergencia: Divergencia | null;
};

/** Quanto tempo o selo "Corrigido" fica depois que o cliente corrige. */
const CORRIGIDO_POR_S = 8;

export function estadoNoInstante(c: Compra, t: number): EstadoTerminal {
  const linhas = c.cupom.filter((l) => l.t <= t);
  const total = linhas.reduce((s, l) => s + l.preco * l.qtd, 0);
  const ds = c.divergencias;

  // Caixa com operador: não há aviso na tela; do alerta até a correção, o caso está com o fiscal.
  const operador = c.compra.tipo === 'operador';
  const noFiscal = ds
    .filter((d) => d.t_fiscal !== null && t >= d.t_fiscal && (operador ? t < (d.t_resolucao ?? Infinity) : d.status === 'fiscal'))
    .at(-1);
  if (noFiscal) return { situacao: 'fiscal', itens: linhas.length, total, divergencia: noFiscal };

  const naTela = ds.filter((d) => !operador && t >= d.t_tela && t < (d.t_resolucao ?? Infinity)).at(-1);
  if (naTela) return { situacao: 'aviso', itens: linhas.length, total, divergencia: naTela };

  const corrigida = ds.filter((d) => d.t_resolucao !== null && t >= d.t_resolucao && t < d.t_resolucao + CORRIGIDO_POR_S).at(-1);
  if (corrigida) return { situacao: 'corrigido', itens: linhas.length, total, divergencia: corrigida };

  if (t >= c.compra.pagamento_t) return { situacao: 'pagamento', itens: linhas.length, total, divergencia: null };
  return { situacao: 'normal', itens: linhas.length, total, divergencia: null };
}

/** Textos e tom de cada situação (tom = variante do Badge do projeto). */
export const SITUACAO: Record<SituacaoTerminal, { nome: string; tom: 'success' | 'warning' | 'error' | 'neutral' | 'primary' }> = {
  normal: { nome: 'Compra normal', tom: 'neutral' },
  aviso: { nome: 'Aviso na tela do cliente', tom: 'warning' },
  corrigido: { nome: 'Cliente corrigiu', tom: 'success' },
  fiscal: { nome: 'Aguardando fiscal', tom: 'error' },
  pagamento: { nome: 'Pagamento', tom: 'primary' },
};

/** Terminais da central, na ordem: uma compra por terminal, sem repetir vídeo
 *  (a compra 4 usa o mesmo vídeo da compra 5, que fica no Autoatendimento 4). */
export const CENTRAL = ['compra-2', 'compra-3', 'compra-1', 'compra-5', 'compra-6'];
