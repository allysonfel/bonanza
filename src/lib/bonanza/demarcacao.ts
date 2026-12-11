// Demarcação da IA (caixas, rótulos, zonas e eventos) gerada pelo motor
// (motor/demarcar.py) e desenhada por cima dos vídeos, ao vivo e no replay.
// Roda no navegador: carrega o JSON uma vez, interpola entre os quadros analisados.

export type Grupo = 'zonas' | 'pessoas' | 'epi' | 'pdv' | 'produtos' | 'irregularidades';
export type Rotulo = { t: string; c: string; g: Grupo; a?: 1 };
/** [t, x1, y1, x2, y2, índice do rótulo], coordenadas 0-1 */
export type Chave = [number, number, number, number, number, number];
export type Trilha = { id: string; pai?: string; k: Chave[] };
export type Zona = { id: string; nome: string; poli: [number, number][] };
export type Evento = {
  id: string;
  t: number;
  ini?: number;
  fim?: number;
  /** trilha do produto (ou da parte da pessoa) que fica vermelha */
  trilha: string | null;
  caixa?: [number, number, number, number] | null;
  texto: string;
  /** código da irregularidade (NAO_REGISTRADO, QTD_DIVERGENTE...) */
  codigo?: string;
  /** pessoa envolvida (fica com contorno vermelho durante o evento) */
  pessoa?: string | null;
  /** zona envolvida (fica vermelha durante o evento) */
  zona?: string | null;
  /** divergência do painel ligada a este evento */
  div?: string | null;
};
/** Produtos que passaram pela leitura (câmera) e bips do PDV, para o contador. */
export type Contagem = {
  detectados: number[];
  registrados: number[];
  /** instantes em que o motor decidiu uma falta de registro */
  divergencias?: number[];
  tolerancia_s?: number;
  fonte_pdv?: string;
};
export type Demarcacao = {
  v: 1;
  largura: number;
  altura: number;
  passo: number;
  rotulos: Rotulo[];
  zonas: Zona[];
  /** movimento da câmera: [t, a, b, c, d, e, f] leva a zona (referência) ao quadro */
  mov: number[][];
  trilhas: Trilha[];
  eventos?: Evento[];
  contagem?: Contagem | null;
};

export const GRUPOS: { id: Grupo; nome: string }[] = [
  { id: 'zonas', nome: 'Zonas' },
  { id: 'pessoas', nome: 'Pessoas' },
  { id: 'epi', nome: 'EPI' },
  { id: 'pdv', nome: 'Mãos' },
  { id: 'produtos', nome: 'Produtos' },
  { id: 'irregularidades', nome: 'Irregularidades' },
];

/** Itens detectados x registrados até o instante t (a divergência só conta depois da tolerância do bip). */
export function contarNoInstante(c: Contagem, t: number) {
  const ate = (l: number[], x: number) => l.filter((v) => v <= x).length;
  const detectados = ate(c.detectados, t);
  const registrados = ate(c.registrados, t);
  const tol = c.tolerancia_s ?? 2;
  // vermelho só depois que o motor decidiu a irregularidade (janela de decisão);
  // produto que chega ao leitor antes do bipe não pisca o contador
  const divergente = c.divergencias
    ? ate(c.divergencias, t) > 0 && detectados > registrados
    : ate(c.detectados, t - tol) > registrados;
  return { detectados, registrados, divergente };
}

const cache = new Map<string, Promise<Demarcacao | null>>();

export function carregarDemarcacao(url: string): Promise<Demarcacao | null> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url, { cache: 'force-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<Demarcacao>) : null))
      .catch(() => null);
    cache.set(url, p);
  }
  return p;
}

/** Demarcação da câmera de um vídeo do autoatendimento/caixa (mesma pasta do vídeo). */
export const urlDemarcacaoCamera = (video: string) => video.replace(/camera-([a-z]+)\.mp4$/, 'demarcacao-$1.json');

const BURACO_S = 0.6; // sem análise por mais que isso: a caixa some (não inventa movimento)
const FADE_S = 0.18;

/** Caixa interpolada no instante t (ou null) e a opacidade (entra e sai suave). */
export function caixaNoInstante(k: Chave[], t: number): { x1: number; y1: number; x2: number; y2: number; r: number; alfa: number } | null {
  const n = k.length;
  if (!n || t < k[0][0] - FADE_S || t > k[n - 1][0] + FADE_S) return null;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (k[m][0] <= t) lo = m;
    else hi = m - 1;
  }
  const a = k[lo];
  if (t < a[0]) {
    // antes do primeiro quadro: aparece suave no lugar
    return { x1: a[1], y1: a[2], x2: a[3], y2: a[4], r: a[5], alfa: 1 - (a[0] - t) / FADE_S };
  }
  const b = lo + 1 < n ? k[lo + 1] : null;
  if (!b || b[0] - a[0] > BURACO_S) {
    const d = t - a[0];
    if (d > FADE_S) return null;
    return { x1: a[1], y1: a[2], x2: a[3], y2: a[4], r: a[5], alfa: 1 - d / FADE_S };
  }
  const f = (t - a[0]) / (b[0] - a[0] || 1);
  const e = f * f * (3 - 2 * f); // suaviza o passo entre quadros
  const l = (i: 1 | 2 | 3 | 4) => a[i] + (b[i] - a[i]) * e;
  return { x1: l(1), y1: l(2), x2: l(3), y2: l(4), r: f < 0.5 ? a[5] : b[5], alfa: 1 };
}

export function movimentoNoInstante(mov: number[][] | undefined, t: number): number[] | null {
  if (!mov || !mov.length) return null;
  if (mov.length === 1 || t <= mov[0][0]) return mov[0].slice(1);
  for (let i = 0; i < mov.length - 1; i++) {
    const a = mov[i];
    const b = mov[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const f = (t - a[0]) / (b[0] - a[0] || 1);
      return a.slice(1).map((v, j) => v + (b[j + 1] - v) * f);
    }
  }
  return mov[mov.length - 1].slice(1);
}

export function moverPonto(M: number[] | null, x: number, y: number): [number, number] {
  return M ? [M[0] * x + M[1] * y + M[2], M[3] * x + M[4] * y + M[5]] : [x, y];
}

// ---------------------------------------------------------------- preferências

export type Preferencias = { ligado: boolean; grupos: Record<Grupo, boolean> };
export const PADRAO: Preferencias = { ligado: true, grupos: { zonas: true, pessoas: true, epi: true, pdv: true, produtos: true, irregularidades: true } };

const EVENTO = 'bz-demarcacoes';

function chave() {
  if (typeof document === 'undefined') return 'bz:demarcacoes';
  const u = document.querySelector('[data-usuario]')?.getAttribute('data-usuario') || 'local';
  return `bz:demarcacoes:${u}`;
}

export function lerPreferencias(): Preferencias {
  try {
    const bruto = window.localStorage.getItem(chave());
    if (!bruto) return PADRAO;
    const p = JSON.parse(bruto) as Partial<Preferencias>;
    return { ligado: p.ligado !== false, grupos: { ...PADRAO.grupos, ...(p.grupos ?? {}) } };
  } catch {
    return PADRAO;
  }
}

export function salvarPreferencias(p: Preferencias) {
  try {
    window.localStorage.setItem(chave(), JSON.stringify(p));
  } catch {
    // sem armazenamento (aba privada): vale só nesta tela
  }
  window.dispatchEvent(new CustomEvent<Preferencias>(EVENTO, { detail: p }));
}

export function aoMudarPreferencias(fn: (p: Preferencias) => void) {
  const h = (e: Event) => fn((e as CustomEvent<Preferencias>).detail);
  const s = (e: StorageEvent) => {
    if (e.key === chave()) fn(lerPreferencias());
  };
  window.addEventListener(EVENTO, h);
  window.addEventListener('storage', s);
  return () => {
    window.removeEventListener(EVENTO, h);
    window.removeEventListener('storage', s);
  };
}

export type ReplayInfo = { src: string; ini: number; id: string; largura: number; altura: number };

/** Dados para o replay de um alerta com a demarcação (clipe limpo + início dele no vídeo da câmera). */
export function replayInfo(
  c: { cameras: { papel: string; video: string; largura: number; altura: number }[] },
  d: { id: string; camera: string; clipe_ini?: number },
): ReplayInfo | null {
  const cam = c.cameras.find((x) => x.papel === d.camera);
  if (!cam || typeof d.clipe_ini !== 'number') return null;
  return { src: urlDemarcacaoCamera(cam.video), ini: d.clipe_ini, id: d.id, largura: cam.largura, altura: cam.altura };
}
