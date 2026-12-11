'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { Camera, Compra, Divergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, PAPEL_CAMERA, brl, horario } from '@/lib/bonanza/textos-autoatendimento';
import { CamadaDemarcacao } from '@/components/bonanza/Demarcacao';
import { carregarDemarcacao, urlDemarcacaoCamera } from '@/lib/bonanza/demarcacao';

const COR_ZONA: Record<string, string> = { leitor: '#5FD3FF', sacola: '#a3e635', cesto: '#a3e635', balcao: '#a3e635', fora_do_fluxo: '#f59e0b' };
const NOME_ZONA: Record<string, string> = { leitor: 'Leitor', sacola: 'Sacolas', cesto: 'Cesto', balcao: 'Balcão', fora_do_fluxo: 'Balcão ao lado' };

/** A divergência fica marcada na imagem enquanto acontece. */
function marcada(d: Divergencia, t: number) {
  if (d.tipo === 'ITEM_FORA_DO_FLUXO') return t >= d.t && t <= Number(d.detalhes.saiu_t ?? d.t + 5);
  const tc = Number(d.detalhes.t_camera ?? d.t);
  return t >= tc - 1.5 && t <= tc + 2.5;
}

/** O aviso fica na tela do cliente até ele corrigir (ou até chamar o fiscal). */
function naTela(d: Divergencia, t: number) {
  const fim = d.t_resolucao ?? Infinity;
  return t >= d.t_tela && t < fim;
}

/**
 * Demarcação da IA por cima do vídeo da câmera. Com a demarcação gerada pelo
 * motor (demarcacao-<papel>.json) desenha pessoas, mãos, itens e zonas que
 * acompanham a câmera; sem ela, cai no desenho antigo (zonas fixas + caixa do alerta).
 */
export function Quadro({ cam, t, divs, grande, video, controles }: { cam: Camera; t: number; divs: Divergencia[]; grande: boolean; video?: React.RefObject<HTMLVideoElement | null>; controles?: boolean }) {
  const src = urlDemarcacaoCamera(cam.video);
  const [tem, setTem] = useState<boolean | null>(null);
  useEffect(() => {
    let vivo = true;
    void carregarDemarcacao(src).then((d) => vivo && setTem(!!d));
    return () => {
      vivo = false;
    };
  }, [src]);
  if (video && tem) return <CamadaDemarcacao src={src} video={video} compacto={!grande} controles={controles} />;
  if (video && tem === null) return null;
  return <QuadroAntigo cam={cam} t={t} divs={divs} grande={grande} />;
}

function QuadroAntigo({ cam, t, divs, grande }: { cam: Camera; t: number; divs: Divergencia[]; grande: boolean }) {
  const ativas = divs.filter((d) => d.camera === cam.papel && d.caixa && marcada(d, t));
  return (
    <>
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        {cam.zonas.map((z) => (
          <polygon key={z.id} points={z.poli.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')} fill={`${COR_ZONA[z.id] ?? '#fff'}14`} stroke={COR_ZONA[z.id] ?? '#fff'} strokeWidth={grande ? 2.5 : 1.5} strokeDasharray="10 7" vectorEffect="non-scaling-stroke" />
        ))}
        {ativas.map((d) => {
          const [x1, y1, x2, y2] = d.caixa!;
          return <rect key={d.id} x={x1 * 1000} y={y1 * 1000} width={(x2 - x1) * 1000} height={(y2 - y1) * 1000} fill="rgb(255 65 54 / 0.15)" stroke="#ff4136" strokeWidth={grande ? 4 : 2.5} vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {grande && (
        <div className="pointer-events-none absolute inset-0">
          {cam.zonas.map((z) => (
            <span key={z.id} className="absolute rounded-sm bg-black/60 px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider" style={{ left: `calc(${Math.min(...z.poli.map((p) => p[0])) * 100}% + 4px)`, top: `calc(${Math.min(...z.poli.map((p) => p[1])) * 100}% + 4px)`, color: COR_ZONA[z.id] ?? '#fff' }}>
              {NOME_ZONA[z.id] ?? z.id}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

function TelaCliente({ c, t, pasta, operador }: { c: Compra; t: number; pasta: string; operador: boolean }) {
  const linhas = c.cupom.filter((l) => l.t <= t);
  const total = linhas.reduce((s, l) => s + l.preco * l.qtd, 0);
  // no caixa com operador não há aviso na tela: o alerta vai direto ao fiscal
  const aviso = operador ? undefined : c.divergencias.filter((d) => naTela(d, t)).at(-1);
  const pagando = t >= c.compra.pagamento_t;
  const fiscal = c.divergencias.some((d) => d.status === 'fiscal' && d.t_fiscal !== null && t >= d.t_fiscal);
  return (
    <div className="overflow-hidden rounded-xl border-[6px] border-neutral-800 bg-white text-neutral-900 shadow-lg">
      <div className="flex items-center justify-between bg-[#c8102e] px-3 py-2 text-white">
        <span className="text-xs font-bold tracking-wide">{operador ? 'PDV' : 'BONANZA'} · {c.compra.terminal}</span>
        <span className="text-[11px] tabular-nums">{horario(c.compra.nome, t)}</span>
      </div>
      <div className="relative min-h-[260px] p-3">
        <ul className="max-h-[190px] space-y-0.5 overflow-hidden text-xs">
          {linhas.slice(-8).map((l, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="truncate">{l.qtd % 1 ? `${l.qtd.toFixed(3).replace('.', ',')} kg` : `${l.qtd}×`} {l.produto}</span>
              <span className="tabular-nums">{brl(l.preco * l.qtd)}</span>
            </li>
          ))}
          {linhas.length === 0 && <li className="text-neutral-500">Passe o primeiro produto pelo leitor.</li>}
        </ul>
        <div className="mt-2 flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold">
          <span>{linhas.length} itens</span>
          <span className="tabular-nums">{brl(total)}</span>
        </div>
        {pagando && !aviso && <p className="mt-2 rounded bg-neutral-100 px-2 py-1.5 text-center text-xs font-semibold">{operador ? 'Venda finalizada · forma de pagamento' : fiscal ? 'Aguarde: um atendente está vindo ajudar.' : 'Escolha a forma de pagamento'}</p>}
        {aviso && (
          <div className="absolute inset-2 flex flex-col rounded-lg border-2 border-[#c8102e] bg-white p-2.5 shadow-xl">
            <p className="text-sm font-bold text-[#c8102e]">Atenção</p>
            <p className="mt-0.5 text-xs leading-snug">{DIV[aviso.tipo].tela}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${pasta}/evidencias/${aviso.quadro}`} alt="Trecho da câmera" className="mt-2 min-h-0 flex-1 rounded bg-neutral-100 object-contain" />
            <p className="mt-1.5 text-[10px] text-neutral-500">Trecho da câmera deste terminal</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function TerminalAoVivo({ compra: c, pasta, operador = false }: { compra: Compra; pasta: string; operador?: boolean }) {
  const [t, setT] = useState(0);
  const ordem = useMemo(() => ['sacola', 'leitor', 'cesto'].map((p) => c.cameras.find((x) => x.papel === p)).filter((x): x is Camera => !!x), [c]);
  const [principal, setPrincipal] = useState(ordem[0].papel);
  const refs = useRef<Record<string, HTMLVideoElement | null>>({});
  // um RefObject estável por câmera, lido pela camada de demarcação a cada quadro
  const objetos = useRef<Record<string, React.RefObject<HTMLVideoElement | null>>>({});
  const refVideo = (papel: string) =>
    (objetos.current[papel] ??= {
      get current() {
        return refs.current[papel] ?? null;
      },
    } as React.RefObject<HTMLVideoElement | null>);

  useEffect(() => {
    let id = 0;
    const loop = () => {
      const m = refs.current[principal];
      if (m) {
        setT(m.currentTime);
        for (const [papel, v] of Object.entries(refs.current)) {
          if (!v || papel === principal) continue;
          if (Math.abs(v.currentTime - m.currentTime) > 0.35) v.currentTime = m.currentTime;
          if (m.paused !== v.paused) {
            if (m.paused) v.pause();
            else void v.play().catch(() => {});
          }
        }
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [principal]);

  const trocar = (papel: Camera['papel']) => {
    const atual = refs.current[principal];
    const tempo = atual?.currentTime ?? 0;
    const tocando = atual ? !atual.paused : false;
    setPrincipal(papel);
    requestAnimationFrame(() => {
      const v = refs.current[papel];
      if (v) {
        v.currentTime = tempo;
        if (tocando) void v.play().catch(() => {});
      }
    });
  };

  const ir = (s: number) => {
    const m = refs.current[principal];
    if (m) {
      m.currentTime = Math.max(0, s);
      void m.play().catch(() => {});
    }
  };

  const vistas = c.divergencias.filter((d) => t >= d.t);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
      <div className="min-w-0 space-y-3">
        {ordem.map((cam) => {
          const grande = cam.papel === principal;
          return grande ? (
            <Card key={cam.papel} className="overflow-hidden p-0">
              <div className="relative mx-auto bg-black" style={{ aspectRatio: cam.largura / cam.altura, maxHeight: '62vh', width: cam.largura < cam.altura ? `min(100%, calc(62vh * ${cam.largura / cam.altura}))` : '100%' }}>
                <video ref={(el) => { refs.current[cam.papel] = el; }} src={cam.video} controls autoPlay muted playsInline preload="auto" className="absolute inset-0 h-full w-full" />
                <Quadro cam={cam} t={t} divs={c.divergencias} grande video={refVideo(cam.papel)} />
              </div>
            </Card>
          ) : null;
        })}
        {ordem.length > 1 && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ordem.map((cam) => (
            <button key={cam.papel} type="button" onClick={() => trocar(cam.papel)} className={cn('overflow-hidden rounded border text-left transition-colors', cam.papel === principal ? 'border-primary ring-2 ring-primary/40' : 'border-outline-variant hover:border-primary/60')}>
              {cam.papel !== principal ? (
                <div className="relative bg-black" style={{ aspectRatio: 16 / 9 }}>
                  <video ref={(el) => { refs.current[cam.papel] = el; }} src={cam.video} muted playsInline preload="auto" className="absolute inset-0 h-full w-full object-contain" />
                  <div className="absolute left-1/2 top-0 h-full max-w-full -translate-x-1/2" style={{ aspectRatio: cam.largura / cam.altura }}>
                    <Quadro cam={cam} t={t} divs={c.divergencias} grande={false} video={refVideo(cam.papel)} />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center bg-surface-container-low text-xs font-semibold text-primary" style={{ aspectRatio: 16 / 9 }}>
                  Em destaque
                </div>
              )}
              <span className="block px-2 py-1 text-xs font-semibold text-on-surface">{cam.nome}</span>
            </button>
          ))}
        </div>}
      </div>

      <div className="min-w-0 space-y-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{operador ? 'Tela do operador (PDV)' : 'Tela do cliente'}</p>
          <TelaCliente c={c} t={t} pasta={pasta} operador={operador} />
        </div>
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">O que a câmera viu e o PDV não</h2>
            <span className="text-xs tabular-nums text-on-surface-variant">{horario(c.compra.nome, t)}</span>
          </div>
          {vistas.length === 0 ? (
            <p className="text-sm text-on-surface-variant">Nenhuma divergência até agora.</p>
          ) : (
            <ul className="space-y-2">
              {[...vistas].reverse().map((d) => {
                const fechada = d.t_resolucao !== null && t >= d.t_resolucao;
                const noFiscal = d.t_fiscal !== null && t >= d.t_fiscal;
                return (
                  <li key={d.id} className={cn('rounded border p-3', fechada ? 'border-[var(--color-success)]/50' : noFiscal ? 'border-error bg-error/5' : 'border-[var(--color-warning)]/60')}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-on-surface">{d.nome}</span>
                      {d.irregularidade && <span className="rounded-sm bg-[#ff4136] px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider text-white">{d.irregularidade.texto.split(' · ')[0]}</span>}
                      {fechada ? <Badge variant="success">{operador ? 'Fiscal corrigiu na tela' : 'Cliente corrigiu'}</Badge> : noFiscal ? <Badge variant="error">{operador ? 'Fiscal avisado na hora' : 'Fiscal chamado'}</Badge> : <Badge variant="warning">Aviso na tela</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {horario(c.compra.nome, d.t)} · {PAPEL_CAMERA[d.camera]}
                      {d.produto_visto ? ` · ${d.produto_visto}` : ''}
                    </p>
                    <div className="mt-2 flex gap-3 text-xs font-semibold">
                      <button type="button" onClick={() => ir(Number(d.detalhes.t_camera ?? d.t) - 4)} className="text-primary hover:underline">
                        Ver o momento
                      </button>
                      <Link href={`/alertas/${c.compra.id}/${d.id}`} className="text-primary hover:underline">
                        Abrir →
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-on-surface-variant">
          <span>Passagens pelo leitor vistas pela câmera{operador ? ' do caixa' : ' de cima'}: {c.passagens.filter((p) => p.ini <= t).length}</span>
          <span>Bips no PDV: {c.cupom.filter((l) => l.t <= t).length}</span>
          {t >= c.compra.pagamento_t && <span>{operador ? 'Operadora finalizou a venda' : 'Cliente tocou em Pagar'} às {horario(c.compra.nome, c.compra.pagamento_t)}</span>}
        </div>
      </div>
    </div>
  );
}
