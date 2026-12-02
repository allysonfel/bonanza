import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/cn';
import { TituloPagina } from '@/components/bonanza/Comum';
import { EpiAoVivo } from '@/components/bonanza/Epi';
import { CAMERAS_EPI, lerCameraEpi, todasCamerasEpi } from '@/lib/bonanza/epi';

export const dynamic = 'force-dynamic';

export default async function EpiAoVivoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const pedido = Array.isArray(sp.camera) ? sp.camera[0] : sp.camera;
  const id = pedido && CAMERAS_EPI.includes(pedido) ? pedido : CAMERAS_EPI[0];
  const tPedido = Number(Array.isArray(sp.t) ? sp.t[0] : sp.t);
  const [c, todas] = await Promise.all([lerCameraEpi(id), todasCamerasEpi()]);
  if (!c) notFound();
  return (
    <div>
      <TituloPagina titulo="EPI ao vivo" descricao="A câmera do setor com cada pessoa marcada: verde está de touca, vermelho está sem. Dê o play: quem fica sem touca na área vira alerta para o fiscal, com a foto do momento.">
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
          {todas.map((x) => (
            <Link key={x.camera.id} href={`/epi/ao-vivo?camera=${x.camera.id}`} className={cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', x.camera.id === id ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low')}>
              {x.camera.nome}
            </Link>
          ))}
        </div>
      </TituloPagina>
      <EpiAoVivo key={id} c={c} inicio={Number.isFinite(tPedido) ? Math.max(0, tPedido - 2) : 0} />
    </div>
  );
}
