'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  GRUPOS,
  PADRAO,
  aoMudarPreferencias,
  caixaNoInstante,
  carregarDemarcacao,
  contarNoInstante,
  lerPreferencias,
  movimentoNoInstante,
  moverPonto,
  salvarPreferencias,
  type Demarcacao,
  type Grupo,
  type Preferencias,
} from '@/lib/bonanza/demarcacao';

const COR_ZONA: Record<string, string> = {
  leitor: '#5FD3FF',
  sacola: '#a3e635',
  cesto: '#a3e635',
  balcao: '#a3e635',
  esteira: '#a3e635',
  fora_do_fluxo: '#f59e0b',
  operador: '#c084fc',
  area_trabalho: '#5FD3FF',
};
const VERMELHO = '#ff4136';
const TEXTO_ESCURO = new Set(['#22c55e', '#f59e0b', '#5FD3FF', '#e5e7eb', '#a3a3a3', '#a3e635', '#c084fc', '#ffffff']);

export function usePreferenciasDemarcacao(): [Preferencias, (p: Preferencias) => void] {
  const [p, setP] = useState<Preferencias>(PADRAO);
  useEffect(() => {
    setP(lerPreferencias());
    return aoMudarPreferencias(setP);
  }, []);
  return [p, salvarPreferencias];
}

type Props = {
  /** URL do demarcacao*.json */
  src: string;
  video: React.RefObject<HTMLVideoElement | null>;
  /** segundos somados ao tempo do vídeo (clipe de replay cortado do vídeo original) */
  deslocamento?: number;
  /** evento em destaque (replay de um alerta) */
  destaque?: string;
  /** cartões pequenos: sem textos (só o alerta), traço fino, sem botão */
  compacto?: boolean;
  /** mostra o botão de ligar/desligar na própria tela (padrão: fora do modo compacto) */
  controles?: boolean;
  className?: string;
};

/**
 * Camada de demarcação por cima de um <video>: o pai precisa ter exatamente a
 * área da imagem (mesma proporção do vídeo). Desenha em canvas a cada quadro
 * da tela, com o tempo do próprio vídeo: fica sincronizado ao vivo, no replay,
 * pausado e ao arrastar a barra.
 */
export function CamadaDemarcacao({ src, video, deslocamento = 0, destaque, compacto = false, controles, className }: Props) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [dados, setDados] = useState<Demarcacao | null>(null);
  const [prefs, setPrefs] = usePreferenciasDemarcacao();
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    let vivo = true;
    void carregarDemarcacao(src).then((d) => vivo && setDados(d));
    return () => {
      vivo = false;
    };
  }, [src]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !dados) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let id = 0;
    let ultimo = '';
    let largura = 0;
    let altura = 0;
    const ro = new ResizeObserver(() => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      largura = r.width;
      altura = r.height;
      cv.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ultimo = '';
    });
    ro.observe(cv);
    const pais = new Map(dados.trilhas.map((t) => [t.id, t]));

    const quadro = () => {
      id = requestAnimationFrame(quadro);
      const v = video.current;
      if (!v || !largura) return;
      const t = v.currentTime + deslocamento;
      const p = prefsRef.current;
      const ativos = (dados.eventos ?? []).filter((e) => t >= (e.ini ?? e.t - 1.5) && t <= (e.fim ?? e.t + 2.5) && (!e.codigo || p.grupos.irregularidades));
      const zonasVermelhas = new Set(ativos.map((e) => e.zona).filter(Boolean) as string[]);
      const pessoasVermelhas = new Map(ativos.filter((e) => e.pessoa).map((e) => [e.pessoa as string, e]));
      const pulsa = ativos.length > 0 && p.ligado;
      const assinatura = `${t.toFixed(3)}|${largura}x${altura}|${p.ligado}|${Object.values(p.grupos).join('')}`;
      if (assinatura === ultimo && !pulsa) return;
      ultimo = assinatura;
      ctx.clearRect(0, 0, largura, altura);
      if (!p.ligado) return;
      const W = largura;
      const H = altura;
      const fonte = compacto ? 9 : Math.max(10, Math.min(12, W / 70));
      ctx.font = `600 ${fonte}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      // zonas (acompanham o movimento da câmera)
      if (p.grupos.zonas) {
        const M = movimentoNoInstante(dados.mov, t);
        for (const z of dados.zonas) {
          // zona envolvida numa irregularidade fica vermelha enquanto ela dura
          const cor = zonasVermelhas.has(z.id) ? VERMELHO : (COR_ZONA[z.id] ?? '#ffffff');
          ctx.beginPath();
          z.poli.forEach(([x, y], i) => {
            const [mx, my] = moverPonto(M, x, y);
            if (i) ctx.lineTo(mx * W, my * H);
            else ctx.moveTo(mx * W, my * H);
          });
          ctx.closePath();
          ctx.fillStyle = `${cor}14`;
          ctx.fill();
          ctx.setLineDash(compacto ? [5, 4] : [8, 6]);
          ctx.lineWidth = compacto ? 1 : 1.75;
          ctx.strokeStyle = cor;
          ctx.stroke();
          ctx.setLineDash([]);
          if (!compacto) {
            const pts = z.poli.map(([x, y]) => moverPonto(M, x, y));
            const x0 = Math.min(...pts.map((q) => q[0])) * W + 4;
            const y0 = Math.min(...pts.map((q) => q[1])) * H + 4;
            etiqueta(ctx, z.nome.toUpperCase(), x0, y0, 'rgba(0,0,0,0.6)', cor, fonte - 1, false);
          }
        }
      }

      // caixas: pessoas primeiro, partes (cabeça, mãos, tronco) por cima
      const lista = dados.trilhas;
      const desenhadas: { id: string; x1: number; y1: number; x2: number; y2: number }[] = [];
      for (let passada = 0; passada < 2; passada++) {
        for (const tr of lista) {
          if ((passada === 0) !== !tr.pai) continue;
          const c = caixaNoInstante(tr.k, t);
          if (!c) continue;
          const r = dados.rotulos[c.r];
          if (!r || !p.grupos[r.g as Grupo]) continue;
          if (tr.pai && !pais.has(tr.pai)) continue;
          const x = c.x1 * W;
          const y = c.y1 * H;
          const w = (c.x2 - c.x1) * W;
          const h = (c.y2 - c.y1) * H;
          // pessoa envolvida numa irregularidade: contorno vermelho enquanto ela dura
          const envolvida = !tr.pai && r.g === 'pessoas' && pessoasVermelhas.has(tr.id);
          const cor = envolvida ? VERMELHO : r.c;
          ctx.globalAlpha = c.alfa;
          ctx.lineWidth = compacto ? 1.25 : tr.pai ? 1.75 : envolvida ? 2.5 : 2;
          ctx.strokeStyle = cor;
          if (r.a) {
            ctx.fillStyle = 'rgba(255,65,54,0.12)';
            ctx.fillRect(x, y, w, h);
          }
          ctx.strokeRect(x, y, w, h);
          if (!compacto || r.a) {
            const pessoa = !tr.pai && r.g === 'pessoas';
            const texto = pessoa ? `${r.t} ${numero(tr.id)}` : r.t;
            const tinta = TEXTO_ESCURO.has(cor) ? '#0b0c0d' : '#ffffff';
            // a pessoa leva o rótulo embaixo (por dentro): em cima ficam os da cabeça (touca)
            if (pessoa && !compacto) etiqueta(ctx, texto, x, Math.min(y + h, H), cor, tinta, fonte, true);
            else if (pessoa && envolvida) etiqueta(ctx, texto, x, Math.min(y + h, H), cor, tinta, fonte, true);
            else etiqueta(ctx, texto, x, y, cor, tinta, fonte, true);
          }
          ctx.globalAlpha = 1;
          desenhadas.push({ id: tr.id, x1: x, y1: y, x2: x + w, y2: y + h });
        }
      }

      // eventos (alerta): realce pulsando na caixa que gerou o alerta
      for (const e of ativos) {
        let alvo = e.trilha ? desenhadas.find((d) => d.id === e.trilha) : undefined;
        if (!alvo && e.trilha) {
          const tr = pais.get(e.trilha);
          const c = tr ? caixaNoInstante(tr.k, t) : null;
          if (c) alvo = { id: e.trilha, x1: c.x1 * W, y1: c.y1 * H, x2: c.x2 * W, y2: c.y2 * H };
        }
        if (!alvo && e.caixa) alvo = { id: e.id, x1: e.caixa[0] * W, y1: e.caixa[1] * H, x2: e.caixa[2] * W, y2: e.caixa[3] * H };
        if (!alvo) continue;
        const foco = !destaque || destaque === e.id;
        const fase = (Math.sin(performance.now() / 160) + 1) / 2;
        const m = compacto ? 2 : 4;
        ctx.save();
        ctx.shadowColor = VERMELHO;
        ctx.shadowBlur = foco ? 8 + fase * 10 : 4;
        ctx.lineWidth = foco ? (compacto ? 2 : 3) : 1.5;
        ctx.strokeStyle = VERMELHO;
        ctx.globalAlpha = foco ? 0.65 + fase * 0.35 : 0.6;
        ctx.strokeRect(alvo.x1 - m, alvo.y1 - m, alvo.x2 - alvo.x1 + 2 * m, alvo.y2 - alvo.y1 + 2 * m);
        ctx.restore();
        // o produto já leva o rótulo do problema; o aviso extra só quando o alvo não é um produto rastreado
        const temRotulo = !!e.codigo && !!e.trilha && desenhadas.some((d) => d.id === e.trilha);
        if (!temRotulo && (!compacto || foco)) etiqueta(ctx, `⚠ ${e.texto}`, alvo.x1 - m, alvo.y2 + m + fonte + 6, VERMELHO, '#ffffff', fonte, true);
      }

      // contador da transação: itens que a câmera viu passar pela leitura x bips do PDV
      if (dados.contagem && p.grupos.produtos) {
        const k = contarNoInstante(dados.contagem, t);
        const texto = compacto ? `${k.detectados} / ${k.registrados}` : `Itens detectados ${k.detectados} / registrados ${k.registrados}`;
        const f = compacto ? 9 : fonte;
        ctx.font = `700 ${f}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
        etiqueta(ctx, texto, 6, compacto ? 4 : 8, k.divergente ? VERMELHO : 'rgba(0,0,0,0.72)', '#ffffff', f, false);
      }
    };
    id = requestAnimationFrame(quadro);
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [dados, video, deslocamento, destaque, compacto]);

  const mostrarControles = controles ?? !compacto;
  return (
    <>
      <canvas ref={canvas} className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} aria-hidden />
      {mostrarControles && <BotaoDemarcacoes prefs={prefs} mudar={setPrefs} temGrupos={dados ? gruposPresentes(dados) : []} />}
    </>
  );
}

function numero(id: string) {
  const m = id.match(/\d+/);
  return m ? m[0] : '';
}

function gruposPresentes(d: Demarcacao): Grupo[] {
  const g = new Set<Grupo>(d.rotulos.map((r) => r.g));
  if (d.zonas.length) g.add('zonas');
  return GRUPOS.map((x) => x.id).filter((x) => g.has(x));
}

/** Etiqueta com fundo (rótulo da caixa). acima=true: em cima da caixa (ou por dentro, se não couber). */
function etiqueta(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, fundo: string, cor: string, fonte: number, acima: boolean) {
  const pad = Math.round(fonte * 0.45);
  const w = ctx.measureText(texto).width + pad * 2;
  const h = fonte + pad + 2;
  let yy = acima ? y - h : y;
  if (yy < 0) yy = y + 1;
  const xx = Math.max(0, Math.min(x, ctx.canvas.clientWidth - w));
  ctx.fillStyle = fundo;
  ctx.beginPath();
  ctx.roundRect(xx, yy, w, h, 2);
  ctx.fill();
  ctx.fillStyle = cor;
  ctx.fillText(texto, xx + pad, yy + h / 2 + 0.5);
}

/** Botão na própria tela do vídeo: liga/desliga tudo e escolhe os tipos. */
export function BotaoDemarcacoes({ prefs, mudar, temGrupos }: { prefs: Preferencias; mudar: (p: Preferencias) => void; temGrupos: Grupo[] }) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto]);
  const grupos = GRUPOS.filter((g) => temGrupos.includes(g.id));
  return (
    <div ref={ref} className="absolute right-2 top-2 z-[4] flex flex-col items-end gap-1 text-[11px] font-semibold text-white">
      <div className="flex overflow-hidden rounded bg-black/65 shadow backdrop-blur-sm">
        <button
          type="button"
          onClick={() => mudar({ ...prefs, ligado: !prefs.ligado })}
          aria-pressed={prefs.ligado}
          title={prefs.ligado ? 'Esconder as demarcações da IA' : 'Mostrar as demarcações da IA'}
          className="flex items-center gap-1.5 px-2 py-1 hover:bg-white/10"
        >
          <OlhoIA ligado={prefs.ligado} />
          <span>IA {prefs.ligado ? 'ligada' : 'desligada'}</span>
        </button>
        {grupos.length > 1 && (
          <button type="button" onClick={() => setAberto((a) => !a)} aria-expanded={aberto} aria-label="Escolher o que demarcar" className="border-l border-white/15 px-1.5 hover:bg-white/10">
            <svg viewBox="0 0 12 12" className={cn('h-3 w-3 transition-transform', aberto && 'rotate-180')} aria-hidden>
              <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      {aberto && (
        <div className="min-w-[150px] rounded bg-black/80 p-1.5 shadow-lg backdrop-blur-sm" role="group" aria-label="Tipos de demarcação">
          {grupos.map((g) => (
            <label key={g.id} className={cn('flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-white/10', !prefs.ligado && 'opacity-50')}>
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-[#5FD3FF]"
                checked={prefs.grupos[g.id]}
                onChange={(e) => mudar({ ligado: true, grupos: { ...prefs.grupos, [g.id]: e.target.checked } })}
              />
              {g.nome}
            </label>
          ))}
          <button type="button" onClick={() => mudar({ ...PADRAO })} className="mt-1 w-full rounded px-1.5 py-1 text-left font-normal text-white/70 hover:bg-white/10">
            Mostrar tudo
          </button>
        </div>
      )}
    </div>
  );
}

function OlhoIA({ ligado }: { ligado: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <rect x="2" y="3.5" width="12" height="9" rx="1" strokeDasharray={ligado ? undefined : '2 2'} />
      {ligado ? <rect x="5.5" y="6" width="5" height="4" stroke="#5FD3FF" /> : <path d="m3 13 10-10" />}
    </svg>
  );
}

/**
 * Replay de um alerta: o clipe limpo (sem desenho gravado) com a mesma
 * demarcação do ao vivo por cima, alinhada pelo início do clipe no vídeo
 * original, e o alerta realçado no instante exato.
 */
export function ReplayDemarcado({ clipe, demarcacao, deslocamento, destaque, largura, altura, alturaMax = '70vh', poster }: { clipe: string; demarcacao: string; deslocamento: number; destaque?: string; largura: number; altura: number; alturaMax?: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  return (
    <div className="relative mx-auto bg-black" style={{ aspectRatio: largura / altura, maxHeight: alturaMax, width: `min(100%, calc(${alturaMax} * ${largura / altura}))` }}>
      <video ref={ref} src={clipe} poster={poster} controls autoPlay muted loop playsInline className="absolute inset-0 h-full w-full" />
      <CamadaDemarcacao src={demarcacao} video={ref} deslocamento={deslocamento} destaque={destaque} />
    </div>
  );
}
