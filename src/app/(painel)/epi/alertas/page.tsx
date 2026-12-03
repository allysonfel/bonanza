import Link from 'next/link';
import { VideoEpi } from '@/components/bonanza/SecaoAoVivo';
import { TituloPagina } from '@/components/bonanza/Comum';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { inicioEpi, pastaEpi, todasCamerasEpi } from '@/lib/bonanza/epi';
import { horario } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AlertasEpi({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const cams = await todasCamerasEpi();
  const alertas = cams.flatMap((c) => c.alertas.map((a) => ({ a, c })));
  const pessoas = cams.reduce((s, c) => s + c.pessoas.filter((p) => p.status !== '?').length, 0);
  const comTouca = cams.reduce((s, c) => s + c.pessoas.filter((p) => p.status === 'com').length, 0);
  return (
    <div className="space-y-6">
      <TituloPagina titulo="Alertas de EPI">
        <Link href="/historico?modulo=epi" className="rounded-sm border border-outline-variant px-4 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-low">
          Histórico por data →
        </Link>
      </TituloPagina>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><p className="text-xs text-on-surface-variant">Pessoas analisadas nas áreas</p><p className="mt-1 text-2xl font-bold tabular-nums text-on-surface">{pessoas}</p></Card>
        <Card><p className="text-xs text-on-surface-variant">De touca</p><p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-success)]">{comTouca}</p></Card>
        <Card><p className="text-xs text-on-surface-variant">Alertas (sem touca)</p><p className="mt-1 text-2xl font-bold tabular-nums text-error">{alertas.length}</p></Card>
      </div>
      {alertas.length === 0 ? (
        <Card><p className="text-sm text-on-surface-variant">Nenhum alerta.</p></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {alertas.map(({ a, c }) => (
            <Card key={`${c.camera.id}-${a.id}`} className="overflow-hidden p-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${pastaEpi(c.camera.id)}/evidencias/${a.quadro}`} alt={`Pessoa sem touca em ${c.camera.nome}`} className="aspect-video w-full bg-black object-contain" />
              <div className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-on-surface">Pessoa sem touca</span>
                    <Badge variant="error">Fiscal avisado</Badge>
                  </div>
                  <p className="mt-1 text-xs text-on-surface-variant">{c.camera.nome} · {c.camera.setor} · {horario(inicioEpi(c.camera.id), a.t)}</p>
                </div>
                <Link href={`/epi/alertas?camera=${c.camera.id}&t=${a.t}#video`} scroll={false} className="shrink-0 text-xs font-semibold text-primary hover:underline">Ver o momento →</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
      <VideoEpi pedido={um(sp.camera)} t={sp.t ? Number(um(sp.t)) : undefined} />
    </div>
  );
}
