'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { LOJAS, TERMINAIS, aleatorio, brl, num, produto } from '@/lib/bonanza/dados';
import { CENARIOS, type Cenario, type Situacao } from './cenarios';

type Linha = { sku: string; qtd: number };
type Estado = {
  registrado: Linha[];
  visto: Linha[];
  tela: { mensagem: string; nivel: 1 | 2 | 3 } | null;
  situacao: Situacao;
  eventos: { t: number; texto: string; fonte: string }[];
  ultimoVisto: number; // t do último item visto (para piscar a contagem)
};

/** Estado do terminal no instante t (repete os passos do roteiro até t). */
function estadoEm(c: Cenario, t: number): Estado {
  const reg = new Map<string, number>();
  const vis = new Map<string, number>();
  const e: Estado = { registrado: [], visto: [], tela: null, situacao: 'normal', eventos: [], ultimoVisto: -99 };
  for (const p of c.passos) {
    if (p.t > t) break;
    switch (p.tipo) {
      case 'bip':
        reg.set(p.sku, (reg.get(p.sku) ?? 0) + (p.qtd ?? 1));
        if (!c.passos.some((x) => x.tipo === 'evento' && Math.abs(x.t - p.t) < 0.15)) e.eventos.push({ t: p.t, texto: `Bip: ${produto(p.sku).nome}${p.qtd && p.qtd !== 1 ? ` × ${String(p.qtd).replace('.', ',')}` : ''}`, fonte: 'pdv' });
        break;
      case 'quantidade':
        reg.set(p.sku, p.qtd);
        break;
      case 'cancelar':
        reg.delete(p.sku);
        e.eventos.push({ t: p.t, texto: `Item cancelado: ${produto(p.sku).nome}`, fonte: 'pdv' });
        break;
      case 'visto':
        vis.set(p.sku, (vis.get(p.sku) ?? 0) + p.qtd);
        e.ultimoVisto = p.t;
        break;
      case 'balanca':
        reg.set(p.escolhido, (reg.get(p.escolhido) ?? 0) + p.kg);
        vis.set(p.sku, (vis.get(p.sku) ?? 0) + p.kg);
        e.ultimoVisto = p.t;
        break;
      case 'tela':
        e.tela = p.mensagem ? { mensagem: p.mensagem, nivel: p.nivel ?? 1 } : null;
        break;
      case 'situacao':
        e.situacao = p.situacao;
        break;
      case 'evento':
        e.eventos.push({ t: p.t, texto: p.texto, fonte: p.fonte });
        break;
    }
  }
  e.registrado = [...reg.entries()].map(([sku, qtd]) => ({ sku, qtd }));
  e.visto = [...vis.entries()].map(([sku, qtd]) => ({ sku, qtd }));
  return e;
}

const SITUACAO: Record<Situacao, { nome: string; classe: string }> = {
  normal: { nome: 'Registrando', classe: 'bg-surface-container text-on-surface-variant' },
  divergencia: { nome: 'Divergência detectada', classe: 'bg-warning-container text-on-warning-container' },
  aviso: { nome: 'Aviso na tela', classe: 'bg-warning-container text-on-warning-container' },
  fiscal: { nome: 'Fiscal a caminho', classe: 'bg-error-container text-on-error-container' },
  retido: { nome: 'Pagamento aguardando fiscal', classe: 'bg-error-container text-on-error-container' },
  resolvido: { nome: 'Resolvido', classe: 'bg-success-container text-on-success-container' },
  pago: { nome: 'Pago', classe: 'bg-success-container text-on-success-container' },
};

const FONTE: Record<string, string> = { camera: 'Câmera', pdv: 'Terminal', balanca: 'Balança', sistema: 'AIP', equipe: 'Equipe' };

const fmtQtd = (q: number, porPeso: boolean) => (porPeso ? `${q.toFixed(3).replace('.', ',')} kg` : num(q));

export function AoVivo() {
  const [lojaId, setLojaId] = useState(LOJAS[0].id);
  const [cenarioId, setCenarioId] = useState(CENARIOS[0].id);
  const [t, setT] = useState(0);
  const [rodando, setRodando] = useState(true);
  const [velocidade, setVelocidade] = useState(1);
  const [tick, setTick] = useState(0);
  const listaRef = useRef<HTMLOListElement>(null);

  const cenario = CENARIOS.find((c) => c.id === cenarioId)!;
  const duracao = cenario.passos.at(-1)!.t + 4;
  const e = useMemo(() => estadoEm(cenario, t), [cenario, t]);

  useEffect(() => {
    if (!rodando) return;
    const id = setInterval(() => setT((v) => (v >= duracao ? v : v + 0.1 * velocidade)), 100);
    return () => clearInterval(id);
  }, [rodando, velocidade, duracao]);

  // Outros terminais mudam de estado a cada 3 s (demonstração).
  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 3000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    listaRef.current?.scrollTo({ top: listaRef.current.scrollHeight, behavior: 'smooth' });
  }, [e.eventos.length]);

  function trocarCenario(id: string) {
    setCenarioId(id);
    setT(0);
    setRodando(true);
  }

  // Reconciliação
  const skus = [...new Set([...e.registrado.map((l) => l.sku), ...e.visto.map((l) => l.sku)])];
  const linhas = skus.map((sku) => {
    const p = produto(sku);
    const r = e.registrado.find((l) => l.sku === sku)?.qtd ?? 0;
    const v = e.visto.find((l) => l.sku === sku)?.qtd ?? 0;
    return { p, r, v, dif: v - r };
  });
  const totalRegistrado = e.registrado.reduce((s, l) => s + l.qtd * produto(l.sku).preco, 0);
  const totalVisto = e.visto.reduce((s, l) => s + l.qtd * produto(l.sku).preco, 0);
  const emRisco = Math.max(0, totalVisto - totalRegistrado);
  const alerta = ['divergencia', 'aviso', 'fiscal', 'retido'].includes(e.situacao);
  const contagemRecente = t - e.ultimoVisto < 0.7;

  const terminais = TERMINAIS.filter((x) => x.lojaId === lojaId && x.tipo === 'sco');
  const foco = terminais[2] ?? terminais[0];

  return (
    <div className="space-y-6">
      {/* Controles */}
      <Card className="flex flex-wrap items-center gap-3 p-4">
        <label className="flex items-center gap-2 text-sm text-on-surface-variant">
          Loja
          <select value={lojaId} onChange={(ev) => setLojaId(ev.target.value)} className="rounded-sm border border-outline-variant bg-surface px-2 py-1.5 text-sm text-on-surface">
            {LOJAS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome} · {l.bairro}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 items-center gap-2 text-sm text-on-surface-variant">
          Cenário
          <select value={cenarioId} onChange={(ev) => trocarCenario(ev.target.value)} className="min-w-0 max-w-[15rem] rounded-sm border border-outline-variant bg-surface px-2 py-1.5 text-sm text-on-surface">
            {CENARIOS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button onClick={() => (t >= duracao ? trocarCenario(cenarioId) : setRodando((v) => !v))} className="rounded-sm bg-primary px-3 py-1.5 text-sm font-semibold text-on-primary">
            {t >= duracao ? 'Repetir' : rodando ? 'Pausar' : 'Continuar'}
          </button>
          <button onClick={() => trocarCenario(cenarioId)} className="rounded-sm border border-outline-variant px-3 py-1.5 text-sm text-on-surface">
            Reiniciar
          </button>
          {[1, 2].map((v) => (
            <button key={v} onClick={() => setVelocidade(v)} className={cn('rounded-sm px-2.5 py-1.5 text-sm', velocidade === v ? 'bg-surface-container-high font-semibold text-on-surface' : 'text-on-surface-variant')}>
              {v}×
            </button>
          ))}
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-container sm:ml-auto sm:w-40">
          <div className="h-1 bg-primary transition-[width]" style={{ width: `${Math.min(100, (t / duracao) * 100)}%` }} />
        </div>
      </Card>
      <p className="-mt-3 text-sm text-on-surface-variant">{cenario.descricao}</p>

      {/* Terminais da loja */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {terminais.map((term, i) => {
          const ehFoco = term.id === foco.id;
          let sit: Situacao | 'livre' = 'livre';
          let valor = 0;
          if (ehFoco) {
            sit = e.situacao;
            valor = totalRegistrado;
          } else {
            const r = aleatorio(tick * 31 + i * 7 + lojaId.charCodeAt(1));
            const x = r();
            sit = x < 0.25 ? 'livre' : x < 0.9 ? 'normal' : x < 0.97 ? 'aviso' : 'resolvido';
            valor = sit === 'livre' ? 0 : 20 + r() * 180;
          }
          const s = sit === 'livre' ? { nome: 'Livre', classe: 'bg-surface-container text-on-surface-variant' } : SITUACAO[sit];
          return (
            <div key={term.id} className={cn('rounded border bg-surface p-3', ehFoco ? 'border-primary ring-2 ring-primary/20' : 'border-outline-variant')}>
              <p className="text-xs font-semibold text-on-surface">{term.nome.replace('Autoatendimento', 'Auto')}</p>
              <p className="mt-1 text-sm tabular-nums text-on-surface">{sit === 'livre' ? '—' : brl(valor)}</p>
              <span className={cn('mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold', s.classe)}>{s.nome}</span>
              {ehFoco && <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-primary">Em foco</p>}
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        {/* Câmera + tela do cliente */}
        <div className="min-w-0 space-y-4">
          <Card className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <p className="text-sm font-semibold text-on-surface">Câmera do {foco.nome}</p>
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', SITUACAO[e.situacao].classe)}>{SITUACAO[e.situacao].nome}</span>
            </div>
            <div className={cn('relative aspect-video overflow-hidden bg-black', alerta && 'outline outline-4 -outline-offset-4 outline-[var(--color-warning)]')}>
              <video src="/bonanza/autoatendimento.mp4" autoPlay muted loop playsInline className="h-full w-full object-cover" />
              <svg viewBox="0 0 960 540" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
                <rect x="250" y="370" width="210" height="160" rx="6" fill="rgb(95 211 255 / 0.10)" stroke="#5FD3FF" strokeWidth="2" strokeDasharray="8 6" />
                <text x="258" y="390" fill="#5FD3FF" fontSize="16" fontWeight="700">ÁREA DO LEITOR</text>
                <rect x="400" y="400" width="200" height="135" rx="6" fill={alerta ? 'rgb(245 158 11 / 0.16)' : 'rgb(34 197 94 / 0.10)'} stroke={alerta ? '#f59e0b' : '#22c55e'} strokeWidth="2" strokeDasharray="8 6" />
                <text x="408" y="525" fill={alerta ? '#f59e0b' : '#22c55e'} fontSize="16" fontWeight="700">SACOLA</text>
                <rect x="470" y="20" width="470" height={linhas.length ? 48 + Math.min(linhas.length, 5) * 34 : 48} rx="10" fill="rgb(0 0 0 / 0.66)" />
                <text x="488" y="52" fill="#fff" fontSize="21" fontWeight="700">
                  VISTO / REGISTRADO
                </text>
                {linhas.slice(-5).map((l, i) => (
                  <g key={l.p.sku} fill={l.dif > 0.001 ? '#fbbf24' : '#e5e7eb'} fontSize="19" fontWeight={l.dif > 0.001 ? 700 : 500}>
                    <text x="488" y={86 + i * 34}>{l.p.nome.slice(0, 24)}</text>
                    <text x="922" y={86 + i * 34} textAnchor="end">
                      {fmtQtd(l.v, l.p.porPeso)} / {fmtQtd(l.r, l.p.porPeso)}
                    </text>
                  </g>
                ))}
                {contagemRecente && <circle cx="500" cy="465" r="26" fill="none" stroke="#5FD3FF" strokeWidth="3" opacity="0.9" />}
              </svg>
              <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[10px] text-white/80">Simulação sobre vídeo de demonstração (Pexels)</span>
            </div>
          </Card>

          {/* Tela que o cliente vê */}
          <Card className="p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">O que o cliente vê na tela do terminal</p>
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4">
              {e.tela ? (
                <div className={cn('rounded-md border-l-4 bg-surface p-4', e.tela.nivel === 1 ? 'border-[var(--color-warning)]' : 'border-error')}>
                  <p className="text-sm font-semibold text-on-surface">{e.tela.nivel === 1 ? 'Confira, por favor' : 'Só um momento'}</p>
                  <p className="mt-1 text-sm text-on-surface-variant">{e.tela.mensagem}</p>
                  {e.tela.nivel === 1 && (
                    <div className="mt-3 flex gap-2">
                      <span className="rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary">Corrigir</span>
                      <span className="rounded-sm border border-outline-variant px-3 py-1.5 text-xs text-on-surface">Chamar ajuda</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-on-surface-variant">{e.situacao === 'pago' ? 'Obrigado pela compra!' : 'Passe os produtos no leitor'}</span>
                  <span className="font-semibold tabular-nums text-on-surface">Total {brl(totalRegistrado)}</span>
                </div>
              )}
            </div>
            <p className="mt-2 text-[11px] text-on-surface-variant">A mensagem nunca acusa: pede conferência e oferece ajuda. Em estudo europeu (ECR, 2026), mais de 80% dos clientes corrigem sozinhos com esse tipo de aviso.</p>
          </Card>
        </div>

        {/* Reconciliação + linha do tempo */}
        <div className="min-w-0 space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex items-end justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-on-surface">Reconciliação da compra</p>
                <p className="text-xs text-on-surface-variant">Câmera e balança x o que o terminal registrou</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-on-surface-variant">Em risco agora</p>
                <p className={cn('text-xl font-semibold tabular-nums', emRisco > 0.01 ? 'text-error' : 'text-on-surface')}>{brl(emRisco)}</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-outline-variant text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
                    <th className="py-2 pr-2 font-semibold">Produto</th>
                    <th className="px-2 py-2 text-right font-semibold">Visto</th>
                    <th className="px-2 py-2 text-right font-semibold">Registrado</th>
                    <th className="py-2 pl-2 text-right font-semibold">Diferença</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-xs text-on-surface-variant">
                        Aguardando o primeiro item…
                      </td>
                    </tr>
                  )}
                  {linhas.map(({ p, r, v, dif }) => (
                    <tr key={p.sku} className={cn('border-b border-outline-variant/60 last:border-0', Math.abs(dif) > 0.001 && 'bg-warning-container/40')}>
                      <td className="py-2 pr-2 text-on-surface">{p.nome}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-on-surface">{fmtQtd(v, p.porPeso)}</td>
                      <td className="px-2 py-2 text-right tabular-nums text-on-surface">{fmtQtd(r, p.porPeso)}</td>
                      <td className={cn('py-2 pl-2 text-right tabular-nums', dif > 0.001 ? 'font-semibold text-error' : dif < -0.001 ? 'text-on-surface-variant' : 'text-[var(--color-success)]')}>
                        {Math.abs(dif) < 0.001 ? 'ok' : dif > 0 ? `+${fmtQtd(dif, p.porPeso)} · ${brl(dif * p.preco)}` : 'registrado, não visto'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-4">
            <p className="mb-3 text-sm font-semibold text-on-surface">Linha do tempo</p>
            <ol ref={listaRef} className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {e.eventos.map((ev, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="w-10 shrink-0 text-xs tabular-nums text-on-surface-variant">{ev.t.toFixed(1).replace('.', ',')}s</span>
                  <span className="w-16 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">{FONTE[ev.fonte]}</span>
                  <span className="min-w-0 text-on-surface">{ev.texto}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
