import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/cn';
import { TituloPagina } from '@/components/bonanza/Comum';
import { TerminalAoVivo } from '@/components/bonanza/TerminalAoVivo';
import { CAIXAS, lerCompra, pasta, todosCaixas } from '@/lib/bonanza/autoatendimento';

export const dynamic = 'force-dynamic';

export default async function CaixaAoVivo({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const pedido = Array.isArray(sp.caixa) ? sp.caixa[0] : sp.caixa;
  const id = pedido && CAIXAS.includes(pedido) ? pedido : CAIXAS[0];
  const [caixa, todos] = await Promise.all([lerCompra(id), todosCaixas()]);
  if (!caixa) notFound();

  return (
    <div>
      <Link href="/cameras?area=operador" className="mb-2 inline-block text-xs font-semibold text-on-surface-variant hover:text-primary">← Câmeras</Link>
      <TituloPagina titulo="Caixa ao vivo">
        {todos.length > 1 && (
          <div className="flex max-w-full gap-1 overflow-x-auto rounded border border-outline-variant bg-surface p-1 [scrollbar-width:none]">
            {todos.map((c) => (
              <Link key={c.compra.id} href={`/caixa-ao-vivo?caixa=${c.compra.id}`} className={cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', c.compra.id === id ? 'bg-primary-container text-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'text-on-surface-variant hover:bg-surface-container-low')}>
                {c.compra.terminal}
              </Link>
            ))}
          </div>
        )}
      </TituloPagina>
      <TerminalAoVivo key={id} compra={caixa} pasta={pasta(id)} operador />
    </div>
  );
}
