'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';

export type CameraLoja = {
  id: string;
  nome: string;
  setor: string;
  video: string;
  poster: string;
  analise: 'ativa' | 'proxima';
  link?: string;
  fonte: string;
  licenca: string;
  url: string;
};

const SETORES = ['Todos', 'Frente de caixa', 'Hortifrúti', 'Salão', 'Entrada e saída'] as const;

function formatarRelogio(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function CartaoCamera({
  cam,
  relogio,
  aoAbrir,
}: {
  cam: CameraLoja;
  relogio: string;
  aoAbrir: (cam: CameraLoja) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    const vid = videoRef.current;
    if (!el || !vid) return;

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        }
      },
      { threshold: 0.2 },
    );

    obs.observe(el);
    return () => {
      obs.disconnect();
      vid.pause();
    };
  }, []);

  return (
    <div ref={containerRef} className="overflow-hidden rounded border border-outline-variant bg-surface">
      <button
        type="button"
        onClick={() => aoAbrir(cam)}
        className="group relative block aspect-video w-full overflow-hidden bg-black text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label={`Ampliar ${cam.nome}`}
      >
        <video
          ref={videoRef}
          src={cam.video}
          poster={cam.poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/75 via-black/30 to-transparent px-2.5 pb-5 pt-2 font-mono text-[11px] leading-tight text-white">
          <span className="truncate font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">{cam.nome}</span>
          <span className="flex shrink-0 items-center gap-1.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            <span className="inline-flex items-center gap-1 font-bold tracking-wider">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              REC
            </span>
            {relogio && <span className="hidden tabular-nums sm:inline">{relogio}</span>}
          </span>
        </div>

        <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
          Ampliar
        </span>
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-outline-variant px-3 py-2.5">
        <span className="truncate text-xs font-medium text-on-surface-variant">{cam.setor}</span>
        {cam.analise === 'ativa' && cam.link ? (
          <Link href={cam.link} className="shrink-0 transition-opacity hover:opacity-80">
            <Badge variant="success">Análise ativa</Badge>
          </Link>
        ) : cam.analise === 'ativa' ? (
          <Badge variant="success">Análise ativa</Badge>
        ) : (
          <Badge variant="neutral">Próxima fase</Badge>
        )}
      </div>
    </div>
  );
}

export function Mosaico({ cameras }: { cameras: CameraLoja[] }) {
  const [setor, setSetor] = useState<string>('Todos');
  const [relogio, setRelogio] = useState<string>('');
  const [ampliada, setAmpliada] = useState<CameraLoja | null>(null);

  useEffect(() => {
    const atualizar = () => setRelogio(formatarRelogio(new Date()));
    atualizar();
    const id = window.setInterval(atualizar, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!ampliada) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAmpliada(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ampliada]);

  const visiveis = setor === 'Todos' ? cameras : cameras.filter((c) => c.setor === setor);

  const classeBotao = (ativo: boolean) =>
    cn(
      'rounded-sm px-3 py-1.5 text-xs font-medium transition-colors',
      ativo ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low',
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1" role="group" aria-label="Filtrar câmeras por setor">
          {SETORES.map((nome) => (
            <button key={nome} type="button" onClick={() => setSetor(nome)} className={classeBotao(setor === nome)}>
              {nome}
            </button>
          ))}
        </div>
        <p className="text-xs text-on-surface-variant">
          {visiveis.length} {visiveis.length === 1 ? 'câmera' : 'câmeras'} · clique em qualquer quadro para ampliar
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visiveis.map((cam) => (
          <CartaoCamera key={cam.id} cam={cam} relogio={relogio} aoAbrir={setAmpliada} />
        ))}
      </div>

      {ampliada && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={ampliada.nome}
          onClick={() => setAmpliada(null)}
        >
          <div
            className="w-full max-w-5xl overflow-hidden rounded-lg border border-outline-variant bg-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-video w-full bg-black">
              <video
                src={ampliada.video}
                poster={ampliada.poster}
                autoPlay
                muted
                loop
                playsInline
                controls
                className="h-full w-full object-contain"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/80 via-black/30 to-transparent px-4 pb-6 pt-3 font-mono text-xs text-white">
                <span className="font-semibold drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">{ampliada.nome}</span>
                <span className="flex items-center gap-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                  <span className="inline-flex items-center gap-1.5 font-bold tracking-wider">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
                    REC
                  </span>
                  {relogio && <span className="tabular-nums">{relogio}</span>}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-on-surface">{ampliada.nome}</span>
                <span className="text-xs text-on-surface-variant">· {ampliada.setor}</span>
                {ampliada.analise === 'ativa' && ampliada.link ? (
                  <Link href={ampliada.link} className="ml-1 text-xs font-semibold text-primary hover:underline">
                    Abrir no terminal ao vivo →
                  </Link>
                ) : (
                  <Badge variant="neutral">Próxima fase</Badge>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAmpliada(null)}
                className="rounded-sm border border-outline-variant bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container"
              >
                Fechar (Esc)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
