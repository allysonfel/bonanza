import Link from 'next/link';
import { TituloPagina } from '@/components/bonanza/Comum';
import { CartaoCameraEpi } from '@/components/bonanza/Epi';
import { CartaoTerminal } from '@/components/bonanza/CartaoTerminal';
import { CAIXAS, lerCompra, type Compra } from '@/lib/bonanza/autoatendimento';
import { CENTRAL } from '@/lib/bonanza/estadoTerminal';
import { todasCamerasEpi } from '@/lib/bonanza/epi';
import { cn } from '@/lib/cn';

export const dynamic = 'force-dynamic';

const AREAS = [
  { id: 'todas', nome: 'Todas' },
  { id: 'autoatendimento', nome: 'Autoatendimento' },
  { id: 'operador', nome: 'Caixa com operador' },
  { id: 'epi', nome: 'EPI' },
] as const;
type Area = (typeof AREAS)[number]['id'];

const ler = async (ids: string[]) => (await Promise.all(ids.map(lerCompra))).filter((c): c is Compra => c !== null);

/** Todas as câmeras da loja num mosaico, com filtro por área (padrão Verkada/Spot AI). */
export default async function Cameras({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const pedido = Array.isArray(sp.area) ? sp.area[0] : sp.area;
  const area: Area = AREAS.some((a) => a.id === pedido) ? (pedido as Area) : 'todas';
  const [terminais, caixas, epi] = await Promise.all([ler(CENTRAL), ler(CAIXAS), todasCamerasEpi()]);
  const qtd: Record<Area, number> = { todas: terminais.length + caixas.length + epi.length, autoatendimento: terminais.length, operador: caixas.length, epi: epi.length };
  const ver = (a: Area) => area === 'todas' || area === a;
  const titulo = (nome: string, n: number) =>
    area === 'todas' && (
      <h2 className="mb-3 flex items-baseline gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">
        {nome} <span className="text-sm font-normal text-on-surface-variant">{n}</span>
      </h2>
    );

  return (
    <div className="space-y-8">
      <TituloPagina titulo="Câmeras">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded border border-outline-variant bg-surface p-1 [scrollbar-width:none]">
          {AREAS.map((a) => (
            <Link
              key={a.id}
              href={a.id === 'todas' ? '/cameras' : `/cameras?area=${a.id}`}
              className={cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', a.id === area ? 'bg-primary-container text-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'text-on-surface-variant hover:bg-surface-container-low')}
            >
              {a.nome} <span className="tabular-nums opacity-60">{qtd[a.id]}</span>
            </Link>
          ))}
        </div>
      </TituloPagina>

      {ver('autoatendimento') && (
        <section>
          {titulo('Autoatendimento', terminais.length)}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {terminais.map((c) => <CartaoTerminal key={c.compra.id} compra={c} operador={false} />)}
          </div>
        </section>
      )}
      {ver('operador') && (
        <section>
          {titulo('Caixa com operador', caixas.length)}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {caixas.map((c) => <CartaoTerminal key={c.compra.id} compra={c} operador />)}
          </div>
        </section>
      )}
      {ver('epi') && (
        <section>
          {titulo('EPI', epi.length)}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {epi.map((c) => <CartaoCameraEpi key={c.camera.id} c={c} />)}
          </div>
        </section>
      )}
    </div>
  );
}
