import { TituloPagina } from '@/components/bonanza/Comum';
import { Historico } from '@/components/bonanza/Historico';
import { historicoAlertas } from '@/lib/bonanza/historico';

export const dynamic = 'force-dynamic';

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function PaginaHistorico({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { hoje, itens } = await historicoAlertas();
  const modulo = um(sp.modulo);

  return (
    <div>
      <TituloPagina titulo="Histórico de alertas" />
      <Historico hoje={hoje} itens={itens} moduloInicial={modulo === 'autoatendimento' || modulo === 'operador' || modulo === 'epi' ? modulo : 'todos'} />
    </div>
  );
}
