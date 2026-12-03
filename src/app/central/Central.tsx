'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina } from '@/components/bonanza/Comum';
import { Quadro } from '@/components/bonanza/TerminalAoVivo';
import { cn } from '@/lib/cn';
import type { Compra } from '@/lib/bonanza/autoatendimento';
import { SITUACAO, estadoNoInstante, type SituacaoTerminal } from '@/lib/bonanza/estadoTerminal';
import { DIV, brl, mmss } from '@/lib/bonanza/textos-autoatendimento';

function CartaoTerminal({
  compra: c,
  aoMudarSituacao,
  operador,
}: {
  compra: Compra;
  aoMudarSituacao: (id: string, situacao: SituacaoTerminal) => void;
  operador: boolean;
}) {
  const cam = c.cameras.find((x) => x.papel === 'sacola') ?? c.cameras[0];
  const containerRef = useRef<HTMLAnchorElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [t, setT] = useState(0);

  const estado = estadoNoInstante(c, t);
  const sit = operador && estado.situacao === 'corrigido' ? { ...SITUACAO.corrigido, nome: 'Fiscal corrigiu' } : operador && estado.situacao === 'fiscal' ? { ...SITUACAO.fiscal, nome: 'Fiscal avisado' } : SITUACAO[estado.situacao];

  useEffect(() => {
    aoMudarSituacao(c.compra.id, estado.situacao);
  }, [aoMudarSituacao, c.compra.id, estado.situacao]);

  useEffect(() => {
    const el = containerRef.current;
    const vid = videoRef.current;
    if (!el || !vid) return;

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            void vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(el);

    let rafId = 0;
    let ultimo = -1;
    const loop = () => {
      if (vid) {
        const atual = vid.currentTime;
        if (Math.abs(atual - ultimo) >= 0.15) {
          ultimo = atual;
          setT(atual);
        }
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
      vid.pause();
    };
  }, []);

  if (!cam) return null;

  const classeBorda =
    estado.situacao === 'fiscal'
      ? 'border-error ring-1 ring-error/40'
      : estado.situacao === 'aviso'
        ? 'border-[var(--color-warning)] ring-1 ring-[var(--color-warning)]/40'
        : 'border-outline-variant hover:border-primary/60';

  return (
    <Link
      ref={containerRef}
      href={operador ? `/caixa-ao-vivo?caixa=${c.compra.id}` : `/ao-vivo?compra=${c.compra.id}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded border bg-surface transition-colors',
        classeBorda,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant px-3 py-2.5">
        <span className="truncate text-sm font-semibold text-on-surface">{c.compra.terminal}</span>
        <Badge variant={sit.tom}>{sit.nome}</Badge>
      </div>

      <div className="relative w-full overflow-hidden bg-black" style={{ aspectRatio: 16 / 9 }}>
        <video
          ref={videoRef}
          src={cam.video}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-contain"
        />
        <div
          className="pointer-events-none absolute left-1/2 top-0 h-full max-w-full -translate-x-1/2"
          style={{ aspectRatio: cam.largura / cam.altura }}
        >
          <Quadro cam={cam} t={t} divs={c.divergencias} grande={false} />
        </div>
        <span className="pointer-events-none absolute bottom-1.5 right-2 rounded bg-black/65 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-white">
          <span className="mr-1 text-[#ff5a5a]">●</span><span suppressHydrationWarning>{new Date().toLocaleTimeString('pt-BR')}</span>
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-1.5 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-on-surface tabular-nums">
            {estado.itens} {estado.itens === 1 ? 'item' : 'itens'} · {brl(estado.total)}
          </span>
          <span className="font-semibold text-primary group-hover:underline">Abrir →</span>
        </div>

        {estado.divergencia && (
          <p
            className={cn(
              'truncate text-xs font-medium',
              estado.situacao === 'fiscal'
                ? 'text-error'
                : estado.situacao === 'corrigido'
                  ? 'text-[var(--color-success)]'
                  : 'text-on-surface-variant',
            )}
          >
            {DIV[estado.divergencia.tipo].curto}
            {estado.divergencia.produto_visto ? ` · ${estado.divergencia.produto_visto}` : ''}
          </p>
        )}
      </div>
    </Link>
  );
}

export function Central({ compras, operador = false }: { compras: Compra[]; operador?: boolean }) {
  const [situacoes, setSituacoes] = useState<Record<string, SituacaoTerminal>>(() =>
    Object.fromEntries(compras.map((c) => [c.compra.id, estadoNoInstante(c, 0).situacao])),
  );

  const aoMudarSituacao = useCallback((id: string, situacao: SituacaoTerminal) => {
    setSituacoes((ant) => (ant[id] === situacao ? ant : { ...ant, [id]: situacao }));
  }, []);

  const valores = Object.values(situacoes);
  const comAviso = valores.filter((s) => s === 'aviso').length;
  const noFiscal = valores.filter((s) => s === 'fiscal').length;

  return (
    <div className="space-y-6">
      <TituloPagina
        titulo={operador ? 'Central dos caixas com operador' : 'Central dos autoatendimentos'}
        descricao={
          operador
            ? 'Todos os caixas com operador ao mesmo tempo, cada um com a câmera do caixa analisando e a situação da venda. Sem aviso na tela: o alerta vai direto ao fiscal. Clique num caixa para ver a venda completa.'
            : 'Todos os autoatendimentos da loja ao mesmo tempo, cada um com a câmera analisando e a situação da compra. Clique num terminal para ver a compra completa.'
        }
      >
        <div className="rounded border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium tabular-nums text-on-surface-variant">
          {operador ? `${compras.length} caixas · ${noFiscal} com o fiscal` : `${compras.length} terminais · ${comAviso} com aviso na tela · ${noFiscal} aguardando fiscal`}
        </div>
      </TituloPagina>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {compras.map((c) => (
          <CartaoTerminal key={c.compra.id} compra={c} aoMudarSituacao={aoMudarSituacao} operador={operador} />
        ))}
      </div>
    </div>
  );
}
