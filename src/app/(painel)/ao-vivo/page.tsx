import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/cn';
import { TituloPagina } from '@/components/bonanza/Comum';
import { TerminalAoVivo } from '@/components/bonanza/TerminalAoVivo';
import { COMPRAS, lerCompra, pasta, todasCompras } from '@/lib/bonanza/autoatendimento';

export const dynamic = 'force-dynamic';

export default async function AoVivo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const pedido = Array.isArray(sp.compra) ? sp.compra[0] : sp.compra;
  const id = pedido && COMPRAS.includes(pedido) ? pedido : COMPRAS[0];
  const [compra, todas] = await Promise.all([lerCompra(id), todasCompras()]);
  if (!compra) notFound();

  return (
    <div>
      <Link href="/cameras?area=autoatendimento" className="mb-2 inline-block text-xs font-semibold text-on-surface-variant hover:text-primary">← Câmeras</Link>
      <TituloPagina titulo="Terminal ao vivo">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded border border-outline-variant bg-surface p-1 [scrollbar-width:none]">
          {[...todas].sort((x, y) => x.compra.terminal.localeCompare(y.compra.terminal, 'pt-BR', { numeric: true }) || x.compra.nome.localeCompare(y.compra.nome)).map((c) => (
            <Link key={c.compra.id} href={`/ao-vivo?compra=${c.compra.id}`} className={cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', c.compra.id === id ? 'bg-primary-container text-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'text-on-surface-variant hover:bg-surface-container-low')}>
              {c.compra.terminal}
              {todas.filter((x) => x.compra.terminal === c.compra.terminal).length > 1 && ` · ${c.compra.nome.match(/\d{1,2}:\d{2}\s*$/)?.[0] ?? ''}`}
            </Link>
          ))}
        </div>
      </TituloPagina>
      <TerminalAoVivo key={id} compra={compra} pasta={pasta(id)} />
    </div>
  );
}
