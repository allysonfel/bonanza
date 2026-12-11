// Autoatendimento e caixa com operador (câmera x PDV). Os dados vêm do motor de
// visão (visao-ia/processar_autoatendimento.py): public/autoatendimento/<compra>/.

import { readFile } from 'node:fs/promises';

// Os dados.json do motor guardam caminhos de quando o painel ficava em aipbrasil.com/bonanza
// ("/bonanza/autoatendimento/..."). Aqui o app roda na raiz do domínio: tira o prefixo.
function semPrefixoAntigo(_chave: string, valor: unknown) {
  return typeof valor === 'string' && valor.startsWith('/bonanza/') ? valor.slice('/bonanza'.length) : valor;
}
import path from 'node:path';

export type TipoDiv = 'ITEM_SEM_BIP' | 'ITENS_JUNTOS' | 'ITEM_FORA_DO_FLUXO' | 'ITEM_NO_CESTO' | 'PRODUTO_DIFERENTE';
export type StatusDiv = 'corrigida_pelo_cliente' | 'corrigida_pelo_fiscal' | 'fiscal';

export type Camera = { papel: 'cesto' | 'leitor' | 'sacola'; nome: string; video: string; largura: number; altura: number; duracao: number; zonas: { id: string; poli: [number, number][] }[] };
export type LinhaCupom = { t: number; produto: string; qtd: number; preco: number };
export type Divergencia = {
  id: string;
  tipo: TipoDiv;
  nome: string;
  t: number;
  t_tela: number;
  camera: Camera['papel'];
  caixa: [number, number, number, number] | null;
  produto_visto: string;
  status: StatusDiv;
  t_resolucao: number | null;
  t_fiscal: number | null;
  bip_resolucao: string | null;
  detalhes: Record<string, unknown>;
  clipe: string;
  /** segundo do vídeo da câmera em que o clipe começa (para alinhar a demarcação no replay) */
  clipe_ini?: number;
  /** irregularidade que o motor de produtos ligou a este alerta (rótulo vermelho no vídeo) */
  irregularidade?: { codigo: string; texto: string; t: number; produto: string | null };
  /** recorte do produto/pessoa destacado */
  recorte_produto?: string;
  quadro: string;
};

export type Compra = {
  compra: { id: string; nome: string; terminal: string; credito: string; pagamento_t: number; resumo: string; cupom_simulado: string; tipo?: 'autoatendimento' | 'operador' };
  cameras: Camera[];
  cupom: LinhaCupom[];
  faltou_no_cupom: { produto: string; qtd: number; preco: number; divergencia: TipoDiv }[];
  passagens: { ini: number; fim: number; itens: number; bips: string[] }[];
  passagens_por_camera: Record<string, number>;
  cesto: { tem_produto: boolean; descricao: string; t_vazio?: number | null } | null;
  divergencias: Divergencia[];
  placar: { itens: { tipo: TipoDiv; real: string; t_real: number; ia: string; ok: boolean }[]; extras: Divergencia[]; passagens_reais: number | null; passagens_confirmadas: number };
  consultas_ia: number;
};

export const COMPRAS = ['compra-1', 'compra-2', 'compra-3', 'compra-4', 'compra-5', 'compra-6'];
/** Caixas com operador: seção própria, fora dos números do autoatendimento. */
export const CAIXAS = ['caixa-1', 'caixa-3', 'caixa-2', 'caixa-4'];
export const pasta = (compra: string) => `/autoatendimento/${compra}`;

export async function lerCompra(id: string): Promise<Compra | null> {
  if (!COMPRAS.includes(id) && !CAIXAS.includes(id)) return null;
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'public', 'autoatendimento', id, 'dados.json'), 'utf8'), semPrefixoAntigo) as Compra;
  } catch {
    return null;
  }
}

export async function todasCompras(): Promise<Compra[]> {
  return (await Promise.all(COMPRAS.map(lerCompra))).filter((c): c is Compra => c !== null);
}

export async function todosCaixas(): Promise<Compra[]> {
  return (await Promise.all(CAIXAS.map(lerCompra))).filter((c): c is Compra => c !== null);
}

export async function lerRegras(): Promise<{ ajustes: Record<string, number | string>; divergencias: Record<TipoDiv, { nome: string; gatilho: string; tela: string; resolve_quando: string; limite_s?: number; limite_ocupacao?: number }> } | null> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'public', 'autoatendimento', 'regras.json'), 'utf8'));
  } catch {
    return null;
  }
}

/** Valor do produto que faltou no cupom (preço x quantidade). */
export function valorDivergencia(c: Compra, d: Divergencia): number {
  if ((d.status === 'corrigida_pelo_cliente' || d.status === 'corrigida_pelo_fiscal') && d.bip_resolucao) {
    const l = c.cupom.find((x) => x.produto === d.bip_resolucao);
    return l ? l.preco * l.qtd : 0;
  }
  // várias divergências do mesmo tipo na compra: a 1ª pega o 1º item que faltou, a 2ª o 2º...
  const mesmos = c.faltou_no_cupom.filter((x) => x.divergencia === d.tipo);
  const ordem = c.divergencias.filter((x) => x.tipo === d.tipo).sort((x, y) => x.t - y.t).findIndex((x) => x.id === d.id);
  const f = mesmos[Math.max(0, ordem)] ?? mesmos[0];
  if (!f) return 0;
  if (d.tipo === 'PRODUTO_DIFERENTE') {
    // troca: a perda é o que faltou pagar (preço do produto visto menos o que foi cobrado no lugar dele)
    const cobrado = c.cupom.find((l) => l.produto === d.detalhes.registrado && Math.abs(l.t - d.t_tela) <= 3);
    return Math.max(0, f.preco * f.qtd - (cobrado ? cobrado.preco * cobrado.qtd : 0));
  }
  return f.preco * f.qtd;
}
