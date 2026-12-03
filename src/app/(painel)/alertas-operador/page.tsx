import Link from 'next/link';
import { VideoOperador } from '@/components/bonanza/SecaoAoVivo';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela } from '@/components/bonanza/Comum';
import { todosCaixas, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, STATUS, brl, horario } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AlertasOperador({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const caixas = await todosCaixas();
  const divs = caixas.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const total = divs.filter(({ d }) => d.status === 'fiscal').reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const corrigido = divs.filter(({ d }) => d.status !== 'fiscal').reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);

  return (
    <div>
      <TituloPagina titulo="Alertas do operador">
        <Link href="/historico?modulo=operador" className="rounded-sm border border-outline-variant px-4 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-low">
          Histórico por data →
        </Link>
      </TituloPagina>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="hud rounded border border-outline-variant bg-surface p-4">
          <p className="text-xs text-on-surface-variant">Alertas</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{divs.length}</p>
          <p className="text-xs text-on-surface-variant">em {caixas.length} {caixas.length === 1 ? 'caixa' : 'caixas'}</p>
        </div>
        <div className="hud rounded border border-outline-variant bg-surface p-4">
          <p className="text-xs text-on-surface-variant">Fora do cupom</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{brl(total)}</p>
          <p className="text-xs text-on-surface-variant">ainda sem registro · {brl(corrigido)} o fiscal corrigiu na tela</p>
        </div>
        <div className="hud rounded border border-outline-variant bg-surface p-4">
          <p className="text-xs text-on-surface-variant">Vendas analisadas</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{caixas.length}</p>
          <p className="text-xs text-on-surface-variant">{caixas.filter((c) => c.divergencias.length === 0).length} sem nenhum alerta</p>
        </div>
      </div>

      <Secao titulo="Lista" className="mb-6">
        <Tabela
          cabecalho={['Código', 'O que aconteceu', 'Caixa', 'Quando', 'Valor', 'Resultado', '']}
          alinharDireita={[4]}
          linhas={divs.map(({ c, d }) => [
            <span key="id" className="font-mono text-xs text-on-surface-variant">{d.id}</span>,
            DIV[d.tipo].curto,
            <span key="t" className="text-xs">{c.compra.terminal}</span>,
            horario(c.compra.nome, d.t),
            brl(valorDivergencia(c, d)),
            <Badge key="s" variant={d.status === 'fiscal' ? 'error' : STATUS[d.status].variante}>{d.status === 'fiscal' ? 'Fiscal avisado na hora' : STATUS[d.status].nome}</Badge>,
            <Link key="l" href={`/alertas/${c.compra.id}/${d.id}`} className="text-xs font-semibold text-primary hover:underline">
              Abrir →
            </Link>,
          ])}
        />
      </Secao>
      <VideoOperador pedido={um(sp.caixa)} />
    </div>
  );
}
