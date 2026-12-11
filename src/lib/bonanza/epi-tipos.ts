// Tipos e funções do EPI que rodam também no navegador (sem acesso a disco).

export type StatusEpi = 'com' | 'sem' | '?';
export type PessoaNoQuadro = { id: number; b: [number, number, number, number]; c: [number, number, number, number]; p?: number; s: StatusEpi };
export type PessoaEpi = { id: number; ini: number; fim: number; status: StatusEpi; prob: number; amostras: number };
export type AlertaEpi = { id: string; t: number; pessoa: number; caixa: [number, number, number, number]; quadro: string; recorte: string; prob: number; trilha?: string };
export type CameraEpi = {
  camera: { id: string; nome: string; setor: string; credito: string; video: string; capa: string; largura: number; altura: number; duracao: number; regra: string };
  quadros: { t: number; p: PessoaNoQuadro[] }[];
  pessoas: PessoaEpi[];
  alertas: AlertaEpi[];
};

export const pastaEpi = (id: string) => `/epi/${id}`;

/** Quadro analisado mais próximo do instante (o motor analisa 3 por segundo). */
export function quadroNoInstante(c: CameraEpi, t: number) {
  let melhor = c.quadros[0];
  for (const q of c.quadros) {
    if (q.t > t + 0.2) break;
    melhor = q;
  }
  return melhor && Math.abs(melhor.t - t) <= 0.8 ? melhor : undefined;
}

export const STATUS_EPI: Record<StatusEpi, { nome: string; cor: string; variante: 'success' | 'error' | 'neutral' }> = {
  com: { nome: 'Com touca', cor: '#22c55e', variante: 'success' },
  sem: { nome: 'Sem touca', cor: '#ff4136', variante: 'error' },
  '?': { nome: 'Touca em análise', cor: '#a3a3a3', variante: 'neutral' },
};

/** Hora de início das imagens de cada câmera de EPI. */
const INICIO: Record<string, string> = { 'epi-sala-cortes': '07:48', 'epi-acougue': '09:20', 'epi-frios': '10:37', 'epi-cozinha': '11:14' };
export const inicioEpi = (id: string) => INICIO[id] ?? '09:00';
