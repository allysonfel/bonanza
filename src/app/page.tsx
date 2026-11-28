import Link from 'next/link';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { lerAvaliacao, todasCompras, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, STATUS, brl, mmss } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

const PASSOS = [
  { titulo: 'Câmeras em cima do terminal', texto: 'Uma vê o cesto, outra o leitor, outra as sacolas. Acompanham cada produto do cesto até a sacola.' },
  { titulo: 'Câmera x PDV', texto: 'Cada passagem pelo leitor é comparada com os bips do PDV no mesmo instante.' },
  { titulo: 'Aviso na tela', texto: 'Se algo passou sem registrar, a tela do cliente avisa na hora, com o trecho da câmera.' },
  { titulo: 'Cliente corrige', texto: 'A maioria registra de novo sozinha. Ninguém é abordado.' },
  { titulo: 'Fiscal só se insistir', texto: 'Se o cliente vai pagar sem corrigir, o fiscal recebe o alerta com o vídeo.' },
];

export default async function VisaoGeral() {
  const [compras, av] = await Promise.all([todasCompras(), lerAvaliacao()]);
  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const corrigidas = divs.filter(({ d }) => d.status === 'corrigida_pelo_cliente');
  const fiscal = divs.filter(({ d }) => d.status === 'fiscal');
  const recuperado = corrigidas.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const emRisco = fiscal.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);

  return (
    <div>
      <TituloPagina
        titulo="Autoatendimento: câmera x PDV"
        descricao="O que as câmeras em cima do terminal veem é comparado com o que o PDV registrou. Passou sem registrar? A tela avisa o cliente na hora; o fiscal só vai se ele for pagar sem corrigir."
      >
        <Badge variant="primary">Motor real · cupom simulado</Badge>
      </TituloPagina>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Divergências" value={divs.length} hint={`em ${compras.length} compras`} />
        <StatCard label="Corrigidas na tela" value={`${corrigidas.length} de ${divs.length}`} hint={`${brl(recuperado)} que entraram no cupom`} tone="primary" />
        <StatCard label="Foram ao fiscal" value={fiscal.length} hint={`${brl(emRisco)} fora do cupom`} tone={fiscal.length ? 'error' : 'neutral'} />
        <StatCard label="Teste geral" value={av ? `${av.total.achados} de ${av.total.produtos}` : '-'} hint={av ? `produtos tirados do cupom achados; ${av.total.avisos_errados} aviso(s) errado(s)` : ''} />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Secao titulo="Divergências" descricao="Cada uma com o vídeo, o que a câmera viu e o que aconteceu depois." acao={<Link href="/alertas" className="text-xs font-semibold text-primary hover:underline">Ver todas →</Link>}>
          <Tabela
            cabecalho={['O que aconteceu', 'Terminal', 'Quando', 'Resultado', '']}
            linhas={divs.map(({ c, d }) => [
              <span key="n" title={DIV[d.tipo].explicacao}>
                <span className="font-semibold">{DIV[d.tipo].curto}</span>
                {d.produto_visto && <span className="block text-xs text-on-surface-variant">{d.produto_visto}</span>}
              </span>,
              c.compra.terminal,
              mmss(d.t),
              <Badge key="s" variant={STATUS[d.status].variante}>{STATUS[d.status].nome}</Badge>,
              <Link key="l" href={`/alertas/${c.compra.id}/${d.id}`} className="text-xs font-semibold text-primary hover:underline">
                Abrir
              </Link>,
            ])}
          />
        </Secao>

        <Secao titulo="Compras analisadas" descricao="Vídeos reais de um autoatendimento de supermercado.">
          <div className="space-y-3">
            {compras.map((c) => (
              <Link key={c.compra.id} href={`/ao-vivo?compra=${c.compra.id}`} className="block rounded border border-outline-variant p-3 transition-colors hover:bg-surface-container-low">
                <p className="text-sm font-semibold text-on-surface">{c.compra.nome}</p>
                {c.compra.resumo && <p className="mt-0.5 text-xs text-on-surface">{c.compra.resumo}</p>}
                <p className="mt-1 text-xs text-on-surface-variant">
                  {c.cameras.length} {c.cameras.length === 1 ? 'câmera' : 'câmeras'} · {c.cupom.length} itens no cupom · {c.divergencias.length} {c.divergencias.length === 1 ? 'divergência' : 'divergências'}
                </p>
                <p className="mt-1 text-xs font-semibold text-primary">Ver o terminal ao vivo →</p>
              </Link>
            ))}
          </div>
        </Secao>
      </div>

      <Secao titulo="Como funciona" descricao="O mesmo ciclo da Everseen, usado pelo Walmart em mais de 1.000 lojas, nos cenários de fraude que a Intel encenou.">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <Card className="h-full bg-surface-container-low p-4 shadow-none">
                <p className="text-xs font-bold text-primary">{i + 1}</p>
                <p className="mt-1 text-sm font-semibold text-on-surface">{p.titulo}</p>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">{p.texto}</p>
              </Card>
            </li>
          ))}
        </ol>
        <Aviso className="mt-4">
          Os vídeos são reais: a Intel encenou as fraudes num autoatendimento de supermercado para o projeto aberto intel-retail/loss-prevention. O que a câmera viu é do nosso motor. O cupom do PDV é simulado (os vídeos não trazem o registro do caixa): no piloto, ele vem do PDV do Bonanza em tempo real.
        </Aviso>
      </Secao>
    </div>
  );
}
