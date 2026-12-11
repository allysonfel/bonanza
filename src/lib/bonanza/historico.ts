// Histórico de alertas dos três módulos (autoatendimento, caixa com operador, EPI).
// Hoje vem dos alertas analisados pelo motor; os dias anteriores são montados a
// partir deles (mesmos vídeos e fotos), com horário e desfecho de um dia de loja.
// Na instalação real, esta lista vem do banco de alertas da loja.

import { pasta, todasCompras, todosCaixas, valorDivergencia } from './autoatendimento';
import { inicioEpi, pastaEpi, todasCamerasEpi } from './epi';
import { DIV, horario } from './textos-autoatendimento';
import { replayInfo, type ReplayInfo } from './demarcacao';

export type Modulo = 'autoatendimento' | 'operador' | 'epi';
export type Desfecho = 'corrigido_tela' | 'registrou' | 'recusou' | 'falso' | 'touca' | 'com_fiscal';

export type ItemHistorico = {
  id: string;
  data: string; // AAAA-MM-DD
  hora: string; // HH:MM:SS
  modulo: Modulo;
  onde: string;
  tipo: string;
  produto: string;
  valor: number;
  desfecho: Desfecho;
  foto: string;
  video: string;
  demarcacao?: ReplayInfo | null;
  href?: string; // alerta de hoje: abre a tela do alerta
  retornoChave?: string; // alerta de hoje com o fiscal: lê o retorno dado no app
};

export const DIAS_HISTORICO = 60;

type Modelo = Omit<ItemHistorico, 'id' | 'data' | 'hora' | 'desfecho' | 'href' | 'retornoChave'>;

function hojeRecife(agora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

function diaAntes(data: string, n: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Sorteio com semente: o mesmo dia mostra sempre os mesmos alertas. */
function sorteio(semente: string) {
  let h = 2166136261;
  for (let i = 0; i < semente.length; i++) h = Math.imul(h ^ semente.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function escolher<T>(r: () => number, pesos: [T, number][]): T {
  const total = pesos.reduce((s, [, p]) => s + p, 0);
  let x = r() * total;
  for (const [v, p] of pesos) {
    x -= p;
    if (x <= 0) return v;
  }
  return pesos[pesos.length - 1][0];
}

const horaTexto = (seg: number) =>
  [Math.floor(seg / 3600), Math.floor((seg % 3600) / 60), seg % 60].map((n) => String(n).padStart(2, '0')).join(':');

export async function historicoAlertas(): Promise<{ hoje: string; itens: ItemHistorico[] }> {
  const hoje = hojeRecife();
  const [compras, caixas, epi] = await Promise.all([todasCompras(), todosCaixas(), todasCamerasEpi()]);

  const itens: ItemHistorico[] = [];
  const modelos: Record<Modulo, Modelo[]> = { autoatendimento: [], operador: [], epi: [] };

  for (const [lista, modulo] of [
    [compras, 'autoatendimento'],
    [caixas, 'operador'],
  ] as const) {
    for (const c of lista) {
      for (const d of c.divergencias) {
        const base: Modelo = {
          modulo,
          onde: c.compra.terminal,
          tipo: DIV[d.tipo].curto,
          produto: d.produto_visto || d.bip_resolucao || '',
          valor: valorDivergencia(c, d),
          foto: `${pasta(c.compra.id)}/evidencias/${d.quadro}`,
          video: `${pasta(c.compra.id)}/clipes/${d.clipe}`,
          demarcacao: replayInfo(c, d),
        };
        modelos[modulo].push(base);
        const chave = `${c.compra.id}-${d.id}`;
        itens.push({
          ...base,
          id: `hoje-${chave}`,
          data: hoje,
          hora: horario(c.compra.nome, d.t),
          desfecho: d.status === 'fiscal' ? 'com_fiscal' : 'corrigido_tela',
          href: `/alertas/${c.compra.id}/${d.id}`,
          retornoChave: d.status === 'fiscal' && modulo === 'autoatendimento' ? chave : undefined,
        });
      }
    }
  }

  for (const c of epi) {
    for (const a of c.alertas) {
      const base: Modelo = {
        modulo: 'epi',
        onde: `${c.camera.nome} · ${c.camera.setor}`,
        tipo: 'Pessoa sem touca',
        produto: '',
        valor: 0,
        foto: `${pastaEpi(c.camera.id)}/evidencias/${a.quadro}`,
        video: `${c.camera.video}#t=${Math.max(0, Math.floor(a.t) - 2)}`,
      };
      modelos.epi.push(base);
      itens.push({
        ...base,
        id: `hoje-${c.camera.id}-${a.id}`,
        data: hoje,
        hora: horario(inicioEpi(c.camera.id), a.t),
        desfecho: 'com_fiscal',
        href: `/epi/alertas?camera=${c.camera.id}&t=${a.t}#video`,
      });
    }
  }

  // Dias anteriores: autoatendimento e caixa das 07:30 às 21:30; EPI no turno da manipulação (06:00 às 15:00).
  const faixa: Record<Modulo, [number, number]> = {
    autoatendimento: [7.5 * 3600, 21.5 * 3600],
    operador: [7.5 * 3600, 21.5 * 3600],
    epi: [6 * 3600, 15 * 3600],
  };
  const porDia: Record<Modulo, [number, number]> = { autoatendimento: [3, 9], operador: [1, 4], epi: [1, 5] };

  for (let n = 1; n <= DIAS_HISTORICO; n++) {
    const data = diaAntes(hoje, n);
    const r = sorteio(`bonanza-${data}`);
    const fimDeSemana = [0, 6].includes(new Date(`${data}T12:00:00Z`).getUTCDay());
    for (const modulo of ['autoatendimento', 'operador', 'epi'] as Modulo[]) {
      const lista = modelos[modulo];
      if (!lista.length) continue;
      const [min, max] = porDia[modulo];
      const qtd = min + Math.floor(r() * (max - min + 1)) + (fimDeSemana && modulo !== 'epi' ? 2 : 0);
      for (let i = 0; i < qtd; i++) {
        const m = lista[Math.floor(r() * lista.length)];
        const [ini, fim] = faixa[modulo];
        const seg = Math.floor(ini + r() * (fim - ini));
        const desfecho: Desfecho =
          modulo === 'epi'
            ? escolher(r, [['touca', 85], ['falso', 15]])
            : modulo === 'operador'
              ? escolher(r, [['registrou', 70], ['recusou', 8], ['falso', 22]])
              : escolher(r, [['corrigido_tela', 52], ['registrou', 32], ['recusou', 5], ['falso', 11]]);
        itens.push({ ...m, id: `${data}-${modulo}-${i}`, data, hora: horaTexto(seg), desfecho });
      }
    }
  }

  itens.sort((a, b) => (a.data === b.data ? b.hora.localeCompare(a.hora) : b.data.localeCompare(a.data)));
  return { hoje, itens };
}
