'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { inicioEpi, STATUS_EPI, pastaEpi, quadroNoInstante, type CameraEpi } from '@/lib/bonanza/epi-tipos';
import { horario } from '@/lib/bonanza/textos-autoatendimento';
import { CamadaDemarcacao } from '@/components/bonanza/Demarcacao';
import { carregarDemarcacao } from '@/lib/bonanza/demarcacao';

/**
 * Demarcação por cima do vídeo: pessoa, cabeça (touca), mãos (luvas) e tronco
 * (avental), cada um com seu estado. Usa a demarcação do motor
 * (demarcacao.json, interpolada a cada quadro da tela); sem ela, o desenho antigo.
 */
export function MarcasEpi({ c, t, grande, video }: { c: CameraEpi; t: number; grande: boolean; video?: React.RefObject<HTMLVideoElement | null> }) {
  const src = `${pastaEpi(c.camera.id)}/demarcacao.json`;
  const [tem, setTem] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    void carregarDemarcacao(src).then((d) => vivo && setTem(!!d));
    return () => {
      vivo = false;
    };
  }, [src]);
  if (video && tem) return <CamadaDemarcacao src={src} video={video} compacto={!grande} />;
  if (video && tem === null) return null;
  return <MarcasAntigas c={c} t={t} grande={grande} />;
}

function MarcasAntigas({ c, t, grande }: { c: CameraEpi; t: number; grande: boolean }) {
  const q = quadroNoInstante(c, t);
  if (!q) return null;
  return (
    <>
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        {q.p.map((p) => {
          const cor = STATUS_EPI[p.s].cor;
          const [x1, y1, x2, y2] = p.b;
          const [hx1, hy1, hx2, hy2] = p.c;
          return (
            <g key={p.id}>
              <rect x={x1 * 1000} y={y1 * 1000} width={(x2 - x1) * 1000} height={(y2 - y1) * 1000} fill={p.s === 'sem' ? 'rgb(255 65 54 / 0.10)' : 'none'} stroke={cor} strokeWidth={grande ? 2.5 : 1.5} vectorEffect="non-scaling-stroke" />
              {grande && <rect x={hx1 * 1000} y={hy1 * 1000} width={(hx2 - hx1) * 1000} height={(hy2 - hy1) * 1000} fill="none" stroke={cor} strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />}
            </g>
          );
        })}
      </svg>
      {grande && (
        <div className="pointer-events-none absolute inset-0">
          {q.p.map((p) => (
            <span key={p.id} className="absolute -translate-y-full whitespace-nowrap rounded-sm px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider text-white" style={{ left: `${p.b[0] * 100}%`, top: `${p.b[1] * 100}%`, background: STATUS_EPI[p.s].cor }}>
              {STATUS_EPI[p.s].nome}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function useTempoDoVideo(ref: React.RefObject<HTMLVideoElement | null>) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let id = 0;
    let ultimo = -1;
    const loop = () => {
      const v = ref.current;
      if (v && Math.abs(v.currentTime - ultimo) >= 0.08) {
        ultimo = v.currentTime;
        setT(v.currentTime);
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [ref]);
  return t;
}

/** Cartão da central: vídeo em loop com as marcas e a situação da câmera agora. */
export function CartaoCameraEpi({ c }: { c: CameraEpi }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const t = useTempoDoVideo(ref);
  const q = quadroNoInstante(c, t);
  const semAgora = q?.p.filter((p) => p.s === 'sem').length ?? 0;
  const pessoasAgora = q?.p.length ?? 0;
  return (
    <Link href={`/epi/ao-vivo?camera=${c.camera.id}`} className={cn('hud group flex flex-col rounded border bg-surface p-2 transition-colors', semAgora ? 'border-error ring-1 ring-error/40' : 'border-outline-variant hover:border-primary/60')}>
      <div className="moldura-ia relative w-full bg-black" style={{ aspectRatio: 16 / 9 }}>
        <video ref={ref} src={c.camera.video} autoPlay muted loop playsInline preload="metadata" className="absolute inset-0 h-full w-full object-contain" />
        <div className="pointer-events-none absolute left-1/2 top-0 h-full max-w-full -translate-x-1/2" style={{ aspectRatio: c.camera.largura / c.camera.altura }}>
          <MarcasEpi c={c} t={t} grande={false} video={ref} />
        </div>
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 z-[3] rounded-full bg-black/60 px-2 py-0.5 font-mono text-[10px] tabular-nums text-white backdrop-blur-sm"><span className="mr-1 text-[#ff5a5a]">●</span><span suppressHydrationWarning>{new Date().toLocaleTimeString('pt-BR')}</span></span>
      </div>
      <div className="flex items-center justify-between gap-2 px-1.5 pt-3">
        <span className="truncate text-sm font-semibold text-on-surface">
          {c.camera.nome} <span className="font-normal text-on-surface-variant">· {c.camera.setor}</span>
        </span>
        {semAgora ? <Badge variant="error" className="shrink-0 whitespace-nowrap">{semAgora === 1 ? '1 sem touca' : `${semAgora} sem touca`}</Badge> : <Badge variant="success" className="shrink-0">Em ordem</Badge>}
      </div>
      <div className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-1.5 text-xs">
        <span className="text-on-surface-variant">
          {pessoasAgora} {pessoasAgora === 1 ? 'pessoa' : 'pessoas'} na imagem · {c.alertas.length} {c.alertas.length === 1 ? 'alerta' : 'alertas'} hoje
        </span>
        <span className="font-semibold text-primary group-hover:underline">Abrir →</span>
      </div>
    </Link>
  );
}

/** Câmera grande com as marcas e, ao lado, os alertas aparecendo na hora. */
export function EpiAoVivo({ c, inicio = 0 }: { c: CameraEpi; inicio?: number }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const t = useTempoDoVideo(ref);
  const pasta = pastaEpi(c.camera.id);

  useEffect(() => {
    const v = ref.current;
    if (v && inicio > 0) {
      const ir = () => { v.currentTime = inicio; };
      if (v.readyState >= 1) ir();
      else v.addEventListener('loadedmetadata', ir, { once: true });
    }
  }, [inicio]);

  const ir = (s: number) => {
    const v = ref.current;
    if (v) {
      v.currentTime = Math.max(0, s);
      void v.play().catch(() => {});
    }
  };

  const q = quadroNoInstante(c, t);
  const vistos = c.alertas.filter((a) => t >= a.t);
  const largo = c.camera.largura >= c.camera.altura;

  return (
    <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
      <div className="min-w-0 space-y-3">
        <Card className="overflow-hidden p-0">
          <div className="relative mx-auto bg-black" style={{ aspectRatio: c.camera.largura / c.camera.altura, maxHeight: '64vh', width: largo ? '100%' : `min(100%, calc(64vh * ${c.camera.largura / c.camera.altura}))` }}>
            <video ref={ref} src={c.camera.video} controls autoPlay muted playsInline preload="auto" className="absolute inset-0 h-full w-full" />
            <MarcasEpi c={c} t={t} grande video={ref} />
          </div>
        </Card>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-on-surface-variant">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: '#e5e7eb' }} /> pessoa</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_EPI.com.cor }} /> item presente (✓)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_EPI.sem.cor }} /> item ausente (✗)</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_EPI['?'].cor }} /> em análise</span>
          <span>Regra: {c.camera.regra}.</span>
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">Alertas de EPI</h2>
            <span className="text-xs tabular-nums text-on-surface-variant">{horario(inicioEpi(c.camera.id), t)}</span>
          </div>
          {vistos.length === 0 ? (
            <p className="text-sm text-on-surface-variant">{c.alertas.length ? 'Nenhum alerta até agora.' : 'Ninguém sem touca hoje.'}</p>
          ) : (
            <ul className="space-y-2">
              {[...vistos].reverse().map((a) => (
                <li key={a.id} className="flex gap-3 rounded border border-error bg-error/5 p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${pasta}/evidencias/${a.recorte}`} alt="Pessoa sem touca" className="h-20 w-auto rounded bg-black object-contain" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-on-surface">Pessoa sem touca</span>
                      <Badge variant="error">Fiscal avisado</Badge>
                    </div>
                    <p className="mt-1 text-xs text-on-surface-variant">{horario(inicioEpi(c.camera.id), a.t)} · {c.camera.nome} · {c.camera.setor}</p>
                    <button type="button" onClick={() => ir(a.t - 2)} className="mt-1.5 text-xs font-semibold text-primary hover:underline">
                      Ver o momento
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">Agora na imagem</h2>
          {!q || q.p.length === 0 ? (
            <p className="text-sm text-on-surface-variant">Ninguém na área.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {q.p.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2">
                  <span className="text-on-surface">Pessoa {p.id}</span>
                  <Badge variant={STATUS_EPI[p.s].variante}>{STATUS_EPI[p.s].nome}</Badge>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] text-on-surface-variant">A decisão junta cerca de 1 segundo de imagens da mesma pessoa: um quadro ruim não gera alerta. Luvas e avental aparecem como informação; o alerta é da touca.</p>
        </Card>
      </div>
    </div>
  );
}
