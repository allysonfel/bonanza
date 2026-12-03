import Link from 'next/link';
import { VideoAutoatendimento } from '@/components/bonanza/SecaoAoVivo';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela } from '@/components/bonanza/Comum';
import { todasCompras, valorDivergencia, type TipoDiv } from '@/lib/bonanza/autoatendimento';
import { DIV, PAPEL_CAMERA, STATUS, brl, horario } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function Divergencias({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const compras = await todasCompras();
  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const tipos = Object.keys(DIV) as TipoDiv[];

  return (
    <div>
      <TituloPagina titulo="Divergências">
        <Link href="/historico?modulo=autoatendimento" className="rounded-sm border border-outline-variant px-4 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-low">
          Histórico por data →
        </Link>
      </TituloPagina>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tipos.map((t) => {
          const n = divs.filter(({ d }) => d.tipo === t);
          return (
            <div key={t} className="hud rounded border border-outline-variant bg-surface p-4" title={DIV[t].explicacao}>
              <p className="text-xs text-on-surface-variant">
                {DIV[t].curto}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{n.length}</p>
              <p className="text-xs text-on-surface-variant">{n.filter(({ d }) => d.status === 'corrigida_pelo_cliente').length} corrigidas na tela</p>
            </div>
          );
        })}
      </div>

      <Secao titulo="Lista">
        <Tabela
          cabecalho={['Código', 'O que aconteceu', 'Câmera viu', 'Terminal', 'Quando', 'Valor', 'Resultado', '']}
          alinharDireita={[5]}
          linhas={divs.map(({ c, d }) => [
            <span key="id" className="font-mono text-xs text-on-surface-variant">{d.id}</span>,
            DIV[d.tipo].curto,
            <span key="v" className="text-xs">{d.produto_visto || '-'}</span>,
            <span key="t" className="text-xs">{c.compra.terminal} · {PAPEL_CAMERA[d.camera]}</span>,
            horario(c.compra.nome, d.t),
            brl(valorDivergencia(c, d)),
            <Badge key="s" variant={STATUS[d.status].variante}>{STATUS[d.status].nome}</Badge>,
            <Link key="l" href={`/alertas/${c.compra.id}/${d.id}`} className="text-xs font-semibold text-primary hover:underline">
              Abrir →
            </Link>,
          ])}
        />
      </Secao>
      <VideoAutoatendimento pedido={um(sp.compra)} />
    </div>
  );
}
