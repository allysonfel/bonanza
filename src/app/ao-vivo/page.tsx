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
      <TituloPagina titulo="Terminal ao vivo" descricao="As câmeras do terminal, a tela do cliente e o cupom do PDV, sincronizados. Dê o play: cada produto que passa sem registrar aparece na hora, e a tela avisa o cliente.">
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
          {todas.map((c) => (
            <Link key={c.compra.id} href={`/ao-vivo?compra=${c.compra.id}`} className={cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', c.compra.id === id ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low')}>
              {c.compra.terminal}
            </Link>
          ))}
        </div>
      </TituloPagina>
      <TerminalAoVivo key={id} compra={compra} pasta={pasta(id)} />
    </div>
  );
}
