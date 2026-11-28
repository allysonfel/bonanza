'use client';

import Link from 'next/link';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { brl } from '@/lib/bonanza/dados';
import { BARREIRAS } from '@/lib/bonanza/prevencao';
import { ROTEIROS, type Linha, type Passo, type Tela } from './roteiros';

const nomeBarreira = (id?: string) => BARREIRAS.find((b) => b.id === id)?.nome;
const total = (l: Linha[]) => l.reduce((s, x) => s + x.qtd * x.preco, 0);
const qtdTxt = (l: Linha) => (l.kg ? `${l.qtd.toLocaleString('pt-BR', { minimumFractionDigits: 3 })} kg` : `${l.qtd}×`);

function TelaCliente({ tela, itens }: { tela: Tela; itens: Linha[] }) {
  if (tela.tipo === 'carrinho') {
    const travado = tela.texto.startsWith('Roda');
    return (
      <div className={cn('flex min-h-[22rem] flex-col items-center justify-center gap-4 rounded-lg p-6 text-center', travado ? 'bg-[#7f1d1d] text-white' : 'bg-surface-container-low')}>
        <svg viewBox="0 0 120 90" className="h-28 w-36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M8 12h14l12 46h58l10-34H28" />
          <circle cx="42" cy="74" r="7" className={travado ? 'text-[#fca5a5]' : ''} stroke="currentColor" />
          <circle cx="86" cy="74" r="7" />
          {travado && <path d="M30 64l24 20M54 64L30 84" stroke="#fca5a5" />}
        </svg>
        <p className="text-lg font-bold">{tela.texto}</p>
        {travado && <p className="text-sm text-white/80">Trava da roda do carrinho (vista da porta da loja)</p>}
      </div>
    );
  }
  if (tela.tipo === 'portao') {
    return (
      <div className={cn('flex min-h-[22rem] flex-col items-center justify-center gap-5 rounded-lg p-6 text-center', tela.aberto ? 'bg-success-container' : 'bg-error-container')}>
        <div className="flex items-end gap-3" aria-hidden>
          <div className="h-28 w-3 rounded bg-on-surface/60" />
          <div className={cn('h-3 w-28 origin-left rounded bg-on-surface/70 transition-transform duration-700', tela.aberto ? '-rotate-90' : 'rotate-0')} />
          <div className="h-28 w-3 rounded bg-on-surface/60" />
        </div>
        <p className={cn('text-lg font-bold', tela.aberto ? 'text-on-success-container' : 'text-on-error-container')}>{tela.texto}</p>
        <p className="text-xs text-on-surface-variant">Portão da saída do autoatendimento</p>
      </div>
    );
  }
  return (
    <div className="relative min-h-[22rem] overflow-hidden rounded-lg border border-outline-variant bg-surface">
      <div className="flex items-center justify-between border-b border-outline-variant bg-surface-container-low px-4 py-2">
        <span className="text-sm font-bold text-on-surface">Bonanza · Autoatendimento 03</span>
        <span className="text-sm font-semibold tabular-nums text-on-surface">Total {brl(total(itens))}</span>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_9rem]">
        <ul className="space-y-1 text-sm">
          {itens.length === 0 && <li className="text-on-surface-variant">Passe o primeiro produto no leitor</li>}
          {itens.map((l, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span className="min-w-0 truncate text-on-surface">
                <span className="tabular-nums text-on-surface-variant">{qtdTxt(l)}</span> {l.nome}
              </span>
              <span className="shrink-0 tabular-nums text-on-surface">{brl(l.qtd * l.preco)}</span>
            </li>
          ))}
        </ul>
        {/* Monitor: o cliente se vê na câmera de cima */}
        <div className="relative hidden overflow-hidden rounded-md bg-black sm:block">
          <video src="/bonanza/replay/monitor.mp4" autoPlay muted loop playsInline className="aspect-[4/3] h-full w-full object-cover opacity-90" />
          <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-black/60 px-1.5 text-[9px] font-bold uppercase tracking-wider text-white">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ef4444]" /> Gravando
          </span>
          <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1.5 py-0.5 text-center text-[9px] text-white">Você está sendo filmado</span>
        </div>
      </div>

      {tela.tipo === 'pago' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface/95 p-6 text-center">
          <p className="text-xl font-bold text-on-surface">Obrigado pela compra!</p>
          <div className="grid h-20 w-20 grid-cols-5 gap-0.5 rounded bg-white p-1.5" aria-label="QR do cupom">
            {Array.from({ length: 25 }, (_, i) => (
              <span key={i} className={(i * 7 + 3) % 3 ? 'bg-black' : 'bg-white'} />
            ))}
          </div>
          <p className="text-xs text-on-surface-variant">Use o QR do cupom no portão de saída</p>
        </div>
      )}
      {tela.tipo === 'pagamento' && <div className="absolute inset-0 flex items-center justify-center bg-surface/95 text-lg font-bold text-on-surface">Escolha a forma de pagamento</div>}
      {tela.tipo === 'aviso' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-3">
          <div className={cn('w-full max-w-xl rounded-lg border-l-4 bg-surface p-4 shadow-xl', tela.nivel === 1 ? 'border-[var(--color-warning)]' : 'border-error')}>
            <div className={cn('grid gap-4', tela.video && 'sm:grid-cols-[1fr_1.1fr]')}>
              <div>
                <p className="text-base font-bold text-on-surface">{tela.titulo}</p>
                <p className="mt-1 text-sm text-on-surface-variant">{tela.texto}</p>
                {tela.acao && <span className="mt-3 inline-block rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary">{tela.acao}</span>}
              </div>
              {tela.video && (
                <div className="relative overflow-hidden rounded bg-black">
                  <video key={tela.video} src={tela.video} autoPlay muted loop playsInline className="aspect-video w-full object-cover" />
                  <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 text-[9px] font-bold uppercase tracking-wider text-white">Replay · agora há pouco</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {tela.tipo === 'sugestoes' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-3">
          <div className="w-full max-w-md rounded-lg bg-surface p-4 shadow-xl">
            <p className="text-base font-bold text-on-surface">{tela.titulo}</p>
            <p className="mt-0.5 text-xs text-on-surface-variant">Balança: 1,284 kg</p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {tela.opcoes.map((o, i) => (
                <span key={o} className={cn('rounded border p-2 text-center text-xs font-semibold', i === 0 ? 'border-primary bg-primary-container text-on-primary-container' : 'border-outline-variant text-on-surface')}>
                  {o}
                </span>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] text-on-surface-variant">Não é nenhum destes? Ver lista completa</p>
          </div>
        </div>
      )}
      {tela.tipo === 'fiscal' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface/95 p-6 text-center">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-outline-variant border-t-primary" />
          <p className="text-lg font-bold text-on-surface">{tela.titulo}</p>
          <p className="max-w-sm text-sm text-on-surface-variant">{tela.texto}</p>
        </div>
      )}
    </div>
  );
}

export function Terminal({ inicial }: { inicial: string }) {
  const [id, setId] = useState(ROTEIROS.some((r) => r.id === inicial) ? inicial : ROTEIROS[0].id);
  const [k, setK] = useState(0);
  const roteiro = ROTEIROS.find((r) => r.id === id)!;
  const passo: Passo = roteiro.passos[k];
  const feitos = roteiro.passos.slice(0, k + 1);
  const evitado = feitos.reduce((s, p) => s + (p.evitado ?? 0), 0);
  const proximo = roteiro.passos[k + 1];
  const trocar = (novo: string) => {
    setId(novo);
    setK(0);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {ROTEIROS.map((r) => (
          <button key={r.id} onClick={() => trocar(r.id)} className={cn('rounded-sm border px-3 py-1.5 text-xs font-medium', r.id === id ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low')}>
            {r.nome}
          </button>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Card className="p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Tela do cliente</p>
            <TelaCliente tela={passo.tela} itens={passo.itens} />
          </Card>
          <Card className="p-4">
            <p className="text-sm text-on-surface-variant">{roteiro.resumo}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {proximo ? (
                <button onClick={() => setK(k + 1)} className="rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-on-primary">
                  Cliente: {proximo.botao} →
                </button>
              ) : (
                <span className="rounded-sm bg-success-container px-3 py-2 text-sm font-semibold text-on-success-container">Fim da compra</span>
              )}
              <button onClick={() => setK(0)} className="rounded-sm border border-outline-variant px-3 py-2 text-sm text-on-surface">
                Recomeçar
              </button>
              <span className="ml-auto text-xs text-on-surface-variant">
                Passo {k + 1} de {roteiro.passos.length}
              </span>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="p-4">
            <div className="flex items-end justify-between gap-2">
              <p className="text-sm font-semibold text-on-surface">O que o sistema fez</p>
              <div className="text-right">
                <p className="text-[11px] text-on-surface-variant">Perda evitada nesta compra</p>
                <p className={cn('text-xl font-semibold tabular-nums', evitado ? 'text-primary' : 'text-on-surface')}>{brl(evitado)}</p>
              </div>
            </div>
            <ol className="mt-3 space-y-2">
              {feitos.flatMap((p, i) =>
                p.eventos.map((e, j) => (
                  <li key={`${i}-${j}`} className={cn('rounded-sm border-l-4 py-1.5 pl-3 pr-2', e.tom === 'bloqueio' ? 'border-error' : e.tom === 'ok' ? 'border-[var(--color-success)]' : 'border-outline-variant', i === k ? 'bg-surface-container-low' : '')}>
                    {e.barreira && (
                      <Link href="/prevencao" className="text-[11px] font-semibold uppercase tracking-wider text-primary hover:underline">
                        {nomeBarreira(e.barreira)}
                      </Link>
                    )}
                    <p className="text-sm text-on-surface">{e.texto}</p>
                  </li>
                )),
              )}
            </ol>
          </Card>
          <p className="text-[11px] leading-relaxed text-on-surface-variant">
            Os vídeos de replay são trechos reais das Gravações, mostrados como o cliente os veria na tela do terminal. Integração com o sistema do autoatendimento do Bonanza: definida no levantamento.
          </p>
        </div>
      </div>
    </div>
  );
}
