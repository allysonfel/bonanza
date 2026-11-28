'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import type { DadosCaso, Det, EventoCaso, RotuloDet } from '@/lib/bonanza/casos';
import { brl } from '@/lib/bonanza/dados';

const COR: Record<RotuloDet, string> = {
  produto: '#5FD3FF',
  garrafa: '#5FD3FF',
  fruta: '#5FD3FF',
  pacote: '#5FD3FF',
  mao: '#f5c542',
  sacola: '#a3a3a3',
  cesto: '#a3a3a3',
  pessoa: '#a3a3a3',
};
const NOME: Record<RotuloDet, string> = { produto: 'produto', garrafa: 'garrafa', fruta: 'fruta', pacote: 'pacote', mao: 'mão', sacola: 'sacola', cesto: 'cesto', pessoa: 'pessoa' };

const TOM: Record<EventoCaso['tipo'], string> = {
  info: 'border-outline-variant',
  ok: 'border-[var(--color-success)]',
  alerta: 'border-error',
  acao: 'border-[var(--color-warning)]',
};

function mmss(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Quadro analisado mais próximo (até 0,4 s) do tempo do vídeo. */
function quadroEm(q: DadosCaso['quadros'], t: number): Det[] {
  let lo = 0;
  let hi = q.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (q[m].t < t) lo = m + 1;
    else hi = m;
  }
  const cands = [q[lo], q[lo - 1]].filter(Boolean);
  const melhor = cands.sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
  return melhor && Math.abs(melhor.t - t) < 0.4 ? melhor.d : [];
}

export function PlayerCaso({ url }: { url: string }) {
  const [dados, setDados] = useState<DadosCaso | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [t, setT] = useState(0);
  const [mostrarTudo, setMostrarTudo] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setDados)
      .catch((e) => setErro(String(e)));
  }, [url]);

  useEffect(() => {
    let id = 0;
    const loop = () => {
      if (video.current) setT(video.current.currentTime);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const dets = useMemo(() => (dados ? quadroEm(dados.quadros, t) : []), [dados, t]);
  const visiveis = dets.filter((d) => mostrarTudo || !['sacola', 'cesto'].includes(d.r));
  const alertaAtivo = dados?.eventos.filter((e) => (e.tipo === 'alerta' || e.tipo === 'acao') && t >= e.t && t < e.t + 4).at(-1);

  if (erro) return <Card className="text-sm text-error">Não foi possível carregar o caso ({erro}).</Card>;
  if (!dados) return <Card className="text-sm text-on-surface-variant">Carregando o caso…</Card>;

  const proporcao = dados.largura / dados.altura;
  const vertical = proporcao < 1;
  const ir = (s: number) => {
    if (video.current) {
      video.current.currentTime = Math.max(0, s);
      void video.current.play();
    }
  };

  const serie = dados.serie;
  const maxN = serie ? Math.max(1, ...serie.pontos.map((p) => p.n)) : 1;
  const nAgora = serie ? ([...serie.pontos].reverse().find((p) => p.t <= t)?.n ?? 0) : 0;

  return (
    <div className={cn('grid gap-6', vertical ? 'lg:grid-cols-[minmax(0,420px)_1fr]' : 'xl:grid-cols-[1.35fr_1fr]')}>
      <div className="min-w-0 space-y-4">
        <Card className="overflow-hidden p-0">
          <div className="relative mx-auto bg-black" style={{ aspectRatio: proporcao, maxHeight: vertical ? '72vh' : undefined, width: vertical ? `min(100%, calc(72vh * ${proporcao}))` : '100%' }}>
            <video ref={video} src={dados.video} controls muted playsInline preload="auto" className="absolute inset-0 h-full w-full" />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-[calc(100%-44px)] w-full" style={{ height: '100%' }} aria-hidden>
              {dados.zonas.map((z) => (
                <g key={z.id}>
                  <polygon points={z.poli.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')} fill={`${z.cor}22`} stroke={z.cor} strokeWidth={3} strokeDasharray="10 8" vectorEffect="non-scaling-stroke" />
                </g>
              ))}
              {visiveis.map((d, i) => {
                const [x1, y1, x2, y2] = d.b;
                return (
                  <g key={i}>
                    <rect x={x1 * 1000} y={y1 * 1000} width={(x2 - x1) * 1000} height={(y2 - y1) * 1000} fill="none" stroke={COR[d.r]} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
                  </g>
                );
              })}
              {alertaAtivo?.caixa && (
                <rect
                  x={alertaAtivo.caixa[0] * 1000}
                  y={alertaAtivo.caixa[1] * 1000}
                  width={(alertaAtivo.caixa[2] - alertaAtivo.caixa[0]) * 1000}
                  height={(alertaAtivo.caixa[3] - alertaAtivo.caixa[1]) * 1000}
                  fill="rgb(255 65 54 / 0.12)"
                  stroke="#ff4136"
                  strokeWidth={4}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            {/* rótulos fora do SVG (texto sem distorção) */}
            <div className="pointer-events-none absolute inset-0">
              {dados.zonas.map((z) => (
                <span key={z.id} className="absolute rounded-sm bg-black/55 px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider" style={{ left: `calc(${Math.min(...z.poli.map((p) => p[0])) * 100}% + 4px)`, top: `calc(${Math.min(...z.poli.map((p) => p[1])) * 100}% + 4px)`, color: z.cor }}>
                  {z.nome}
                </span>
              ))}
              {visiveis
                .filter((d) => d.r !== 'mao')
                .map((d, i) => (
                  <span key={i} className="absolute -translate-y-full rounded-sm px-1 text-[10px] font-semibold leading-4 text-black" style={{ left: `${d.b[0] * 100}%`, top: `${d.b[1] * 100}%`, background: COR[d.r] }}>
                    {NOME[d.r]}
                  </span>
                ))}
              {alertaAtivo && (
                <div className={cn('absolute right-3 top-3 max-w-[70%] rounded-md px-3 py-2 text-sm font-semibold text-white shadow-lg sm:max-w-sm', alertaAtivo.tipo === 'alerta' ? 'bg-[#d92d20]/90' : 'bg-[#b45309]/90')}>
                  {alertaAtivo.titulo}
                  {alertaAtivo.texto && <span className="mt-0.5 block text-xs font-normal text-white/90">{alertaAtivo.texto}</span>}
                </div>
              )}
              {serie && (
                <div className="absolute bottom-16 left-3 rounded-md bg-black/65 px-3 py-1.5 text-white">
                  <span className="block text-[10px] uppercase tracking-wider text-white/70">{serie.nome}</span>
                  <span className="text-2xl font-bold tabular-nums">{nAgora}</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-on-surface-variant">
            <span>
              Caixas: <span className="font-semibold text-[#0ea5e9]">produto</span> · <span className="font-semibold text-[#ca8a04]">mão</span> · <span className="font-semibold text-on-surface-variant">pessoa</span> · resultado gravado do motor AIP, quadro a quadro ({dados.quadros.length} quadros analisados)
            </span>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={mostrarTudo} onChange={(e) => setMostrarTudo(e.target.checked)} /> mostrar sacolas e cesto
            </label>
          </div>
        </Card>

        {serie && (
          <Card className="p-4">
            <p className="mb-2 text-sm font-semibold text-on-surface">{serie.nome} ao longo do vídeo</p>
            <svg viewBox={`0 0 1000 160`} className="h-32 w-full" preserveAspectRatio="none">
              {[0, 0.5, 1].map((k) => (
                <line key={k} x1={0} x2={1000} y1={150 - k * 140} y2={150 - k * 140} stroke="var(--viz-grade)" vectorEffect="non-scaling-stroke" />
              ))}
              <polyline
                fill="none"
                stroke="var(--serie-1)"
                strokeWidth={2.5}
                vectorEffect="non-scaling-stroke"
                points={serie.pontos.map((p) => `${(p.t / dados.duracao) * 1000},${150 - (p.n / maxN) * 140}`).join(' ')}
              />
              {dados.eventos
                .filter((e) => e.tipo === 'alerta')
                .map((e, i) => (
                  <line key={i} x1={(e.t / dados.duracao) * 1000} x2={(e.t / dados.duracao) * 1000} y1={0} y2={160} stroke="#ff4136" strokeWidth={2} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                ))}
              <line x1={(t / dados.duracao) * 1000} x2={(t / dados.duracao) * 1000} y1={0} y2={160} stroke="var(--color-on-surface)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="flex justify-between text-[11px] text-on-surface-variant">
              <span>0:00</span>
              <span>máx. {maxN}</span>
              <span>{mmss(dados.duracao)}</span>
            </div>
          </Card>
        )}
      </div>

      <div className="min-w-0 space-y-4">
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold text-on-surface">O que o motor registrou</p>
          <ol className="max-h-[26rem] space-y-2 overflow-y-auto pr-1">
            {dados.eventos.map((e, i) => (
              <li key={i}>
                <button onClick={() => ir(e.t - 2)} className={cn('flex w-full gap-3 rounded-sm border-l-4 py-1.5 pl-3 pr-2 text-left transition-colors hover:bg-surface-container-low', TOM[e.tipo], t >= e.t ? 'opacity-100' : 'opacity-50')}>
                  <span className="w-10 shrink-0 text-xs tabular-nums text-on-surface-variant">{mmss(e.t)}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-on-surface">{e.titulo}</span>
                    {e.texto && <span className="block text-xs text-on-surface-variant">{e.texto}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11px] text-on-surface-variant">Clique num evento para ir ao momento no vídeo.</p>
        </Card>

        {dados.cupom && (
          <Card className="p-4">
            <p className="mb-3 text-sm font-semibold text-on-surface">Visto pela câmera x cupom</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(['visto', 'registrado'] as const).map((k) => {
                const linhas = dados.cupom![k];
                return (
                  <div key={k} className="min-w-0">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{k === 'visto' ? (dados.cupom!.tituloVisto ?? 'Visto pela IA') : 'Cupom do terminal (exemplo)'}</p>
                    <div className="rounded border border-outline-variant bg-surface-container-lowest p-2 font-mono text-[11px]">
                      {linhas.map((l, i) => (
                        <div key={i} className={cn('flex justify-between gap-2 py-0.5', l.falta && 'font-bold text-error')}>
                          <span className="min-w-0 truncate">
                            {l.t !== undefined && <button onClick={() => ir(l.t! - 2)} className="mr-1 text-primary hover:underline">{mmss(l.t)}</button>}
                            {Number.isInteger(l.qtd) ? (l.qtd > 1 ? `${l.qtd}× ` : '') : `${l.qtd.toLocaleString('pt-BR')} kg `}
                            {l.nome}
                          </span>
                          <span className="shrink-0 tabular-nums">{brl(l.qtd * l.preco)}</span>
                        </div>
                      ))}
                      <div className="mt-1 flex justify-between border-t border-dashed border-outline-variant pt-1 font-semibold">
                        <span>{linhas.length} {linhas.length === 1 ? 'linha' : 'linhas'}</span>
                        <span className="tabular-nums">{brl(linhas.reduce((s, l) => s + l.qtd * l.preco, 0))}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <Card className="p-4">
          <p className="text-sm font-semibold text-on-surface">Conferência manual</p>
          <p className="mb-3 mt-0.5 text-xs text-on-surface-variant">{dados.gabarito.texto}</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-outline-variant text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
                <th className="py-1.5 pr-2 font-semibold">O quê</th>
                <th className="px-2 py-1.5 font-semibold">Real (assistindo)</th>
                <th className="py-1.5 pl-2 font-semibold">IA</th>
              </tr>
            </thead>
            <tbody>
              {dados.gabarito.itens.map((g, i) => (
                <tr key={i} className="border-b border-outline-variant/60 last:border-0">
                  <td className="py-1.5 pr-2 text-on-surface">{g.rotulo}</td>
                  <td className="px-2 py-1.5 tabular-nums text-on-surface">{g.real}</td>
                  <td className={cn('py-1.5 pl-2 tabular-nums', g.ok ? 'text-[var(--color-success)]' : 'text-[var(--color-on-warning-container)]')}>
                    {g.ia} {g.ok ? '✓' : '≈'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
