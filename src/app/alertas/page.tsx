import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { todasCompras, valorDivergencia, type TipoDiv } from '@/lib/bonanza/autoatendimento';
import { DIV, PAPEL_CAMERA, STATUS, brl, mmss } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

export default async function Divergencias() {
  const compras = await todasCompras();
  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const tipos = Object.keys(DIV) as TipoDiv[];

  return (
    <div>
      <TituloPagina titulo="Divergências" descricao="Tudo o que as câmeras viram e o PDV não registrou, com o vídeo de cada uma e o que aconteceu depois: o cliente corrigiu na tela ou o caso foi para o fiscal." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tipos.map((t) => {
          const n = divs.filter(({ d }) => d.tipo === t);
          return (
            <div key={t} className="rounded border border-outline-variant bg-surface p-4" title={DIV[t].explicacao}>
              <p className="text-xs text-on-surface-variant">
                {DIV[t].curto} <span className="text-[10px] uppercase tracking-wider">· {DIV[t].intel}</span>
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{n.length}</p>
              <p className="text-xs text-on-surface-variant">{n.filter(({ d }) => d.status === 'corrigida_pelo_cliente').length} corrigidas na tela</p>
            </div>
          );
        })}
      </div>

      <Secao titulo="Lista" className="mb-6">
        <Tabela
          cabecalho={['Código', 'O que aconteceu', 'Câmera viu', 'Terminal', 'Quando', 'Valor', 'Resultado', '']}
          alinharDireita={[5]}
          linhas={divs.map(({ c, d }) => [
            <span key="id" className="font-mono text-xs text-on-surface-variant">{d.id}</span>,
            DIV[d.tipo].curto,
            <span key="v" className="text-xs">{d.produto_visto || '-'}</span>,
            <span key="t" className="text-xs">{c.compra.terminal} · {PAPEL_CAMERA[d.camera]}</span>,
            mmss(d.t),
            brl(valorDivergencia(c, d)),
            <Badge key="s" variant={STATUS[d.status].variante}>{STATUS[d.status].nome}</Badge>,
            <Link key="l" href={`/alertas/${c.compra.id}/${d.id}`} className="text-xs font-semibold text-primary hover:underline">
              Abrir →
            </Link>,
          ])}
        />
      </Secao>

      <Secao titulo="Conferência: o que o motor apontou x o que acontece no vídeo" descricao="Cada vídeo foi assistido quadro a quadro e anotado à mão antes de rodar o motor.">
        <Tabela
          cabecalho={['Compra', 'No vídeo (conferência manual)', 'O motor apontou', '']}
          linhas={compras.flatMap((c) =>
            c.placar.itens.map((p) => [
              c.compra.terminal,
              <span key="r" className="text-xs">{p.real}</span>,
              <span key="i" className="text-xs">{p.ia}</span>,
              <Badge key="ok" variant={p.ok ? 'success' : 'error'}>{p.ok ? 'Acertou' : 'Errou'}</Badge>,
            ]),
          )}
        />
        <Aviso className="mt-4">
          {compras.map((c) => `${c.compra.terminal}: ${c.placar.itens.length ? `${c.placar.itens.filter((p) => p.ok).length} de ${c.placar.itens.length} apontadas` : 'compra normal, nenhum aviso esperado'}; ${c.placar.extras.length} aviso(s) além do esperado.`).join(' ')} O teste geral, com cada produto tirado do cupom, está em Como funciona.
        </Aviso>
      </Secao>
    </div>
  );
}
