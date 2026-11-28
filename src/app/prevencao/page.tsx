import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Secao, Tabela, TituloPagina } from '@/components/bonanza/Comum';
import { BARREIRAS, MOMENTOS, type Barreira } from '@/lib/bonanza/prevencao';

const ORDEM_MOMENTOS: Barreira['momento'][] = ['antes', 'durante', 'pagamento', 'saida'];

function pluralBarreira(n: number) {
  return n === 1 ? '1 barreira' : `${n} barreiras`;
}

export default function PrevencaoPage() {
  const porMomento = ORDEM_MOMENTOS.map((m, idx) => ({
    id: m,
    etapa: idx + 1,
    titulo: MOMENTOS[m],
    itens: BARREIRAS.filter((b) => b.momento === m),
  }));

  // União sem repetição de todas as fraudes de `impede`, mapeadas para as barreiras que as pegam.
  const fraudesMapa = new Map<string, string[]>();
  for (const b of BARREIRAS) {
    for (const fraude of b.impede) {
      const lista = fraudesMapa.get(fraude) ?? [];
      if (!lista.includes(b.nome)) lista.push(b.nome);
      fraudesMapa.set(fraude, lista);
    }
  }
  const fraudesLista = [...fraudesMapa.entries()].sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="flex flex-col gap-8">
      <TituloPagina
        titulo="Prevenção"
        descricao="Barreiras que impedem a perda antes de acontecer, do começo da compra até a saída da loja."
      />

      {/* Linha do tempo dos 4 momentos: horizontal em telas maiores, vertical no celular */}
      <Card className="p-4 sm:p-5">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
          Jornada da compra · {BARREIRAS.length} barreiras em 4 momentos
        </p>
        <ol className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-2">
          {porMomento.map((m, i) => (
            <li key={m.id} className="flex flex-1 flex-col md:flex-row md:items-center md:gap-2">
              <a
                href={`#momento-${m.id}`}
                className="cartao-clicavel flex flex-1 items-center gap-3 rounded-sm border border-outline-variant bg-surface-container-low/70 px-3.5 py-3 transition-colors hover:border-primary/50 hover:bg-surface-container-low"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-bold tabular-nums text-on-primary-container">
                  {m.etapa}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-on-surface">{m.titulo}</p>
                  <p className="mt-0.5 text-xs text-on-surface-variant">{pluralBarreira(m.itens.length)}</p>
                </div>
              </a>
              {i < porMomento.length - 1 && (
                <span aria-hidden="true" className="hidden shrink-0 text-sm text-on-surface-variant md:inline">
                  →
                </span>
              )}
            </li>
          ))}
        </ol>
      </Card>

      {/* Barreiras agrupadas por momento */}
      <div className="flex flex-col gap-8">
        {porMomento.map((m) => (
          <section key={m.id} id={`momento-${m.id}`} className="scroll-mt-20">
            <div className="mb-4 flex flex-wrap items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-on-primary">
                {m.etapa}
              </span>
              <h2 className="text-lg font-bold text-on-surface">{m.titulo}</h2>
              <Badge variant="neutral">{pluralBarreira(m.itens.length)}</Badge>
            </div>

            <div className={m.itens.length === 1 ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-4 lg:grid-cols-2'}>
              {m.itens.map((b) => (
                <Card key={b.id} className="flex flex-col gap-4">
                  <div>
                    <h3 className="text-base font-bold text-on-surface">{b.nome}</h3>
                    <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                      O que o sistema faz
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-on-surface">{b.oQueFaz}</p>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                      Fraudes que impede
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {b.impede.map((f) => (
                        <Badge key={f} variant="primary">
                          {f}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {b.efeito && (
                    <div className="rounded border border-outline-variant bg-success-container/50 px-3.5 py-2.5 text-xs leading-relaxed text-on-success-container">
                      <span className="font-semibold">Efeito observado:</span> {b.efeito}
                    </div>
                  )}

                  <div className="rounded border border-outline-variant bg-surface-container-low/60 p-3.5">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                      Quem já usa no mercado
                    </p>
                    <ul className="flex flex-col gap-2">
                      {b.mercado.map((item) => (
                        <li key={item.quem} className="text-xs leading-relaxed text-on-surface-variant">
                          <span className="font-semibold text-on-surface">{item.quem}:</span> {item.texto}{' '}
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center font-semibold text-primary hover:underline"
                          >
                            fonte ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {b.experimentar && (
                    <div className="mt-auto pt-1">
                      <Link
                        href={`/terminal?cenario=${b.experimentar}`}
                        className="inline-flex items-center gap-1.5 rounded-sm bg-primary px-3.5 py-2 text-xs font-semibold text-on-primary"
                      >
                        Experimentar no terminal →
                      </Link>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Quadro final: como as barreiras se somam */}
      <Secao
        titulo="Como as barreiras se somam"
        descricao="Cada tipo de perda enfrenta uma ou mais barreiras ao longo da compra, reduzindo a dependência de um único controle."
      >
        <Tabela
          cabecalho={['Fraude ou erro evitado', 'Barreiras que pegam', 'Cobertura']}
          alinharDireita={[2]}
          linhas={fraudesLista.map(([fraude, barreiras]) => [
            <span key="f" className="font-medium text-on-surface">
              {fraude}
            </span>,
            <div key="b" className="flex flex-wrap gap-1.5">
              {barreiras.map((nome) => (
                <Badge key={nome} variant="neutral">
                  {nome}
                </Badge>
              ))}
            </div>,
            <span key="c" className="whitespace-nowrap text-xs font-semibold text-on-surface-variant">
              {pluralBarreira(barreiras.length)}
            </span>,
          ])}
        />
      </Secao>
    </div>
  );
}
