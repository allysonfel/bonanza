import { TituloPagina } from '@/components/bonanza/Comum';
import { CartaoCameraEpi } from '@/components/bonanza/Epi';
import { todasCamerasEpi } from '@/lib/bonanza/epi';

export const dynamic = 'force-dynamic';

export default async function CentralEpi() {
  const cams = await todasCamerasEpi();
  const alertas = cams.reduce((s, c) => s + c.alertas.length, 0);
  return (
    <div className="space-y-6">
      <TituloPagina titulo="Central do EPI" descricao="As câmeras do açougue, dos frios e da rotisseria verificando, ao mesmo tempo, se cada pessoa na área está de touca. Vale para qualquer um que entrar: açougueiro, gerente, repositor ou visitante. Clique numa câmera para ver os detalhes.">
        <div className="rounded border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium tabular-nums text-on-surface-variant">
          {cams.length} câmeras · {alertas} {alertas === 1 ? 'alerta' : 'alertas'} nos trechos
        </div>
      </TituloPagina>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {cams.map((c) => (
          <CartaoCameraEpi key={c.camera.id} c={c} />
        ))}
      </div>
    </div>
  );
}
