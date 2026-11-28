import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/cn';
import { ACOES, LOJAS, STATUS, TIPOS, type Ocorrencia, type Status, type TipoOcorrencia } from '@/lib/bonanza/dados';

export { TituloPagina, Secao, Tabela, Numero, Variacao } from '@/components/shopping/Comum';

/** Selo fixo: tudo no protótipo é dado de demonstração. */
export function SeloExemplo({ className }: { className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full border border-outline-variant px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-on-surface-variant', className)}>Exemplo</span>;
}

const TOM_VARIANTE = { sucesso: 'success', alerta: 'warning', erro: 'error', neutro: 'neutral', primario: 'primary' } as const;

export function SeloStatus({ status }: { status: Status }) {
  const s = STATUS[status];
  return <Badge variant={TOM_VARIANTE[s.tom]}>{s.nome}</Badge>;
}

export function SeloRisco({ risco }: { risco: number }) {
  const tom = risco >= 80 ? 'error' : risco >= 55 ? 'warning' : 'neutral';
  const nome = risco >= 80 ? 'Alto' : risco >= 55 ? 'Médio' : 'Baixo';
  return (
    <Badge variant={tom}>
      {nome} · {risco}
    </Badge>
  );
}

export function NomeTipo({ tipo }: { tipo: TipoOcorrencia }) {
  return <span title={TIPOS[tipo].explicacao}>{TIPOS[tipo].curto}</span>;
}

export function NomeAcao({ o }: { o: Ocorrencia }) {
  const a = ACOES[o.acao];
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('h-1.5 w-1.5 rounded-full', a.nivel === 1 ? 'bg-[var(--color-success)]' : a.nivel === 2 ? 'bg-[var(--color-warning)]' : 'bg-error')} />
      {a.nome}
    </span>
  );
}

/** Filtro de loja + período via querystring (links simples, sem JS). */
export function FiltroLojaPeriodo({ base, lojaId, periodo }: { base: string; lojaId?: string; periodo: string }) {
  const link = (l: string | undefined, p: string) => {
    const q = new URLSearchParams();
    if (l) q.set('loja', l);
    if (p !== 'hoje') q.set('periodo', p);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const botao = (ativo: boolean) => cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', ativo ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
        <Link href={link(undefined, periodo)} className={botao(!lojaId)}>
          Todas as lojas
        </Link>
        {LOJAS.map((l) => (
          <Link key={l.id} href={link(l.id, periodo)} className={botao(lojaId === l.id)}>
            {l.nome}
          </Link>
        ))}
      </div>
      <div className="flex gap-1 rounded border border-outline-variant bg-surface p-1">
        {[
          ['hoje', 'Hoje'],
          ['7', '7 dias'],
          ['30', '30 dias'],
        ].map(([p, r]) => (
          <Link key={p} href={link(lojaId, p)} className={botao(periodo === p)}>
            {r}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Lê ?loja= e ?periodo= e devolve o intervalo. */
export function lerFiltro(sp: Record<string, string | string[] | undefined>, hoje: string, somarDias: (d: string, n: number) => string) {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const l = um(sp.loja);
  const lojaId = LOJAS.some((x) => x.id === l) ? l : undefined;
  const p = um(sp.periodo);
  const periodo = p === '7' || p === '30' ? p : 'hoje';
  const dias = periodo === 'hoje' ? 1 : Number(periodo);
  return { lojaId, periodo, inicio: somarDias(hoje, -(dias - 1)), fim: hoje, dias };
}

export function Aviso({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('rounded border border-outline-variant bg-surface-container-low px-4 py-3 text-xs leading-relaxed text-on-surface-variant', className)}>{children}</p>;
}
