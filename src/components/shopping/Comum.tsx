import type { ReactNode } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { Relogio } from './Relogio';

/** Cabeçalho da página no padrão da central FUNDAC: faixa no topo com título, subtítulo, ações e relógio.
 *  `voltar` mostra um link pequeno acima do título (ex.: "← Câmeras"). */
export function TituloPagina({ titulo, descricao, voltar, children }: { titulo: string; descricao?: string; voltar?: { href: string; rotulo: string }; children?: ReactNode }) {
  return (
    <div className="bz-cabeca -mx-4 mb-5 sm:-mx-6">
      <div className="min-w-0 shrink-0">
        {voltar && (
          <Link href={voltar.href} className="mb-0.5 inline-block text-[11px] text-on-surface-variant hover:text-primary">
            ← {voltar.rotulo}
          </Link>
        )}
        <h1 className="whitespace-nowrap">{titulo}</h1>
        {descricao && <p className="sub">{descricao}</p>}
      </div>
      <div className="flex min-w-0 items-center justify-end gap-4">
        {children && <div className="min-w-0 max-w-full">{children}</div>}
        <Relogio />
      </div>
    </div>
  );
}

export function Secao({ titulo, descricao, acao, children, className }: { titulo: string; descricao?: string; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('min-w-0', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">{titulo}</h2>
          {descricao && <p className="mt-0.5 text-xs text-on-surface-variant">{descricao}</p>}
        </div>
        {acao}
      </div>
      {children}
    </Card>
  );
}

/** Variação percentual com seta e rótulo (nunca só cor). */
export function Variacao({ atual, anterior, sufixo = 'vs. período anterior' }: { atual: number; anterior: number; sufixo?: string }) {
  if (!anterior) return <span className="text-xs text-on-surface-variant">sem base de comparação</span>;
  const pct = ((atual - anterior) / anterior) * 100;
  const sobe = pct >= 0;
  return (
    <span className={cn('text-xs font-medium', sobe ? 'text-[var(--color-success)]' : 'text-error')}>
      {sobe ? '▲' : '▼'} {Math.abs(pct).toFixed(1).replace('.', ',')}% <span className="font-normal text-on-surface-variant">{sufixo}</span>
    </span>
  );
}

export function Tabela({ cabecalho, linhas, alinharDireita = [], aoClicarLinha }: { cabecalho: string[]; linhas: ReactNode[][]; alinharDireita?: number[]; aoClicarLinha?: (i: number) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-outline-variant text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
            {cabecalho.map((c, i) => (
              <th key={c} className={cn('px-2 py-2 font-semibold', alinharDireita.includes(i) && 'text-right')}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i} onClick={aoClicarLinha && (() => aoClicarLinha(i))} className={cn('border-b border-outline-variant/60 transition-colors last:border-0 hover:bg-surface-container-low/70', aoClicarLinha && 'cursor-pointer')}>
              {l.map((c, j) => (
                <td key={j} className={cn('px-2 py-2 text-on-surface', alinharDireita.includes(j) && 'text-right tabular-nums')}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Número grande com rótulo (indicadores dentro de uma seção). */
export function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{valor}</p>
      {detalhe && <p className="text-[11px] text-on-surface-variant">{detalhe}</p>}
    </div>
  );
}
