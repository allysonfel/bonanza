import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import {
  Aviso,
  FiltroLojaPeriodo,
  NomeTipo,
  Secao,
  SeloExemplo,
  SeloRisco,
  SeloStatus,
  Tabela,
  TituloPagina,
  lerFiltro,
} from '@/components/bonanza/Comum';
import {
  LOJAS,
  OPERADORES,
  TIPOS,
  agora,
  brl,
  dataCurta,
  excecoesPorOperador,
  hora,
  loja,
  num,
  ocorrencias,
  operador,
  resumir,
  somarDias,
  terminal,
  type ExcecoesOperador,
} from '@/lib/bonanza/dados';

type Busca = Record<string, string | string[] | undefined>;

type TaxasOperador = {
  exc: ExcecoesOperador;
  nome: string;
  lojaId: string;
  lojaNome: string;
  turno: string;
  cancelamentos: number;
  qtdManual: number;
  codDigitado: number;
  descontos: number;
  devolucoes: number;
  semRegistro: number;
  gaveta: number;
  indice: number;
};

function mediana(valores: number[]): number {
  if (!valores.length) return 1;
  const ord = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ord.length / 2);
  return ord.length % 2 === 0 ? (ord[meio - 1] + ord[meio]) / 2 : ord[meio];
}

function calcularTaxas(lista: ExcecoesOperador[]): TaxasOperador[] {
  const base = lista.map((e) => {
    const op = OPERADORES.find((o) => o.id === e.operadorId)!;
    const k = Math.max(e.cupons / 1000, 0.001);
    return {
      exc: e,
      nome: op.nome,
      lojaId: op.lojaId,
      lojaNome: loja(op.lojaId).nome,
      turno: op.turno,
      cancelamentos: (e.cancelamentosItem + e.cancelamentosCupom) / k,
      qtdManual: e.quantidadeManual / k,
      codDigitado: e.codigoDigitado / k,
      descontos: e.descontosManuais / k,
      devolucoes: e.devolucoes / k,
      semRegistro: e.semRegistroCamera / k,
      gaveta: e.gavetaSemVenda / k,
    };
  });

  // Mediana de cada indicador por loja para comparar cada operador com colegas do mesmo perfil.
  const medianasPorLoja = new Map<
    string,
    {
      cancelamentos: number;
      qtdManual: number;
      codDigitado: number;
      descontos: number;
      devolucoes: number;
      semRegistro: number;
      gaveta: number;
    }
  >();

  for (const l of LOJAS) {
    const daLoja = base.filter((b) => b.lojaId === l.id);
    if (!daLoja.length) continue;
    medianasPorLoja.set(l.id, {
      cancelamentos: Math.max(mediana(daLoja.map((x) => x.cancelamentos)), 0.5),
      qtdManual: Math.max(mediana(daLoja.map((x) => x.qtdManual)), 0.5),
      codDigitado: Math.max(mediana(daLoja.map((x) => x.codDigitado)), 0.5),
      descontos: Math.max(mediana(daLoja.map((x) => x.descontos)), 0.3),
      devolucoes: Math.max(mediana(daLoja.map((x) => x.devolucoes)), 0.2),
      semRegistro: Math.max(mediana(daLoja.map((x) => x.semRegistro)), 0.25),
      gaveta: Math.max(mediana(daLoja.map((x) => x.gaveta)), 0.3),
    });
  }

  return base
    .map((b) => {
      const m = medianasPorLoja.get(b.lojaId)!;
      // Pesos maiores para sinais fortes (item sem registro na câmera, descontos manuais e cancelamentos).
      const indice =
        (b.cancelamentos / m.cancelamentos) * 0.16 +
        (b.qtdManual / m.qtdManual) * 0.1 +
        (b.codDigitado / m.codDigitado) * 0.1 +
        (b.descontos / m.descontos) * 0.18 +
        (b.devolucoes / m.devolucoes) * 0.11 +
        (b.semRegistro / m.semRegistro) * 0.25 +
        (b.gaveta / m.gaveta) * 0.1;

      return { ...b, indice };
    })
    .sort((a, b) => b.indice - a.indice);
}

export default async function CaixasPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const hoje = agora().data;
  const { lojaId, periodo, inicio, fim } = lerFiltro(sp, hoje, somarDias);

  const excecoes = excecoesPorOperador(inicio, fim, lojaId);
  const operadores = calcularTaxas(excecoes);
  const atipicos = operadores.filter((o) => o.indice >= 2);

  const ocsCaixa = ocorrencias(inicio, fim, lojaId).filter((o) => TIPOS[o.tipo].area === 'caixa');
  const res = resumir(ocsCaixa);
  const totalSemRegistro = excecoes.reduce((s, e) => s + e.semRegistroCamera, 0);

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Caixas e operadores"
        descricao="Acompanhamento de exceções do PDV cruzadas com a câmera do caixa para identificar padrões fora da curva da loja."
      >
        <SeloExemplo />
      </TituloPagina>

      <FiltroLojaPeriodo base="/caixas" lojaId={lojaId} periodo={periodo} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Operadores para revisar"
          value={num(atipicos.length)}
          hint={`de ${num(operadores.length)} operadores (índice a partir de 2,0×)`}
          tone={atipicos.length > 0 ? 'error' : 'neutral'}
        />
        <StatCard
          label="Ocorrências em caixas"
          value={num(res.ocorrencias)}
          hint={`${num(res.abertas)} em aberto para o gerente`}
          tone="primary"
        />
        <StatCard
          label="Valor em risco (caixas)"
          value={brl(res.emRisco)}
          hint="soma das divergências no período"
          tone="warning"
        />
        <StatCard
          label="Sem registro na câmera"
          value={num(totalSemRegistro)}
          hint="produtos vistos passando sem bip no PDV"
        />
      </div>

      <Aviso>
        <strong className="font-semibold text-on-surface">Como ler este painel:</strong> o índice de atenção mostra quantas vezes as taxas de um operador ficam acima da mediana da própria loja a cada 1.000 cupons. Ele é apenas um indicador para orientar a revisão com vídeo e cupom, nunca uma prova de irregularidade.
      </Aviso>

      <Secao
        titulo="Indicadores por operador (a cada 1.000 cupons)"
        descricao="Ordenado do maior desvio em relação à mediana da loja. Operadores destacados merecem conferência dos vídeos recentes."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-outline-variant text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
                <th className="px-2 py-2 font-semibold">Operador</th>
                <th className="px-2 py-2 text-right font-semibold">Índice</th>
                <th className="px-2 py-2 text-right font-semibold">Cupons</th>
                <th className="px-2 py-2 text-right font-semibold">Cancel.</th>
                <th className="px-2 py-2 text-right font-semibold">Qtd. manual</th>
                <th className="px-2 py-2 text-right font-semibold">Cód. digitado</th>
                <th className="px-2 py-2 text-right font-semibold">Descontos</th>
                <th className="px-2 py-2 text-right font-semibold">Devoluções</th>
                <th className="px-2 py-2 text-right font-semibold">Sem registro</th>
                <th className="px-2 py-2 text-right font-semibold">Gaveta s/ venda</th>
              </tr>
            </thead>
            <tbody>
              {operadores.map((op) => {
                const destaque = op.indice >= 2;
                const moderado = !destaque && op.indice >= 1.5;
                return (
                  <tr
                    key={op.exc.operadorId}
                    className={
                      destaque
                        ? 'border-b border-outline-variant/60 bg-error-container/30 transition-colors last:border-0 hover:bg-error-container/45'
                        : 'border-b border-outline-variant/60 transition-colors last:border-0 hover:bg-surface-container-low/70'
                    }
                  >
                    <td className="px-2 py-2.5 text-on-surface">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{op.nome}</span>
                        {destaque && <Badge variant="error">Fora do padrão</Badge>}
                      </div>
                      <p className="text-xs text-on-surface-variant">
                        {op.lojaNome} · turno {op.turno}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      <Badge variant={destaque ? 'error' : moderado ? 'warning' : 'neutral'}>{num(op.indice, 1)}×</Badge>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.exc.cupons)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.cancelamentos, 1)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.qtdManual, 1)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.codDigitado, 1)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.descontos, 1)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.devolucoes, 1)}</td>
                    <td className="px-2 py-2.5 text-right font-medium tabular-nums text-on-surface">{num(op.semRegistro, 1)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-on-surface">{num(op.gaveta, 1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Secao>

      <Secao
        titulo="Últimas ocorrências de caixa"
        descricao={
          ocsCaixa.length > 20
            ? `Mostrando as 20 mais recentes de ${num(ocsCaixa.length)} ocorrências no período.`
            : `${num(ocsCaixa.length)} ocorrência(s) registrada(s) nos caixas com operador.`
        }
      >
        {ocsCaixa.length === 0 ? (
          <p className="py-6 text-center text-sm text-on-surface-variant">Nenhuma ocorrência de caixa neste período.</p>
        ) : (
          <Tabela
            cabecalho={['Quando', 'Loja e caixa', 'Operador', 'Tipo', 'Valor', 'Risco', 'Status', 'Evidência']}
            alinharDireita={[4]}
            linhas={ocsCaixa.slice(0, 20).map((o) => {
              const op = operador(o.operadorId);
              const term = terminal(o.terminalId);
              return [
                <span key="q" className="whitespace-nowrap tabular-nums text-xs text-on-surface-variant">
                  {dataCurta(o.quando)} · {hora(o.quando)}
                </span>,
                <span key="l" className="whitespace-nowrap">
                  {loja(o.lojaId).nome} · {term?.nome ?? 'Caixa'}
                </span>,
                <span key="op" className="whitespace-nowrap font-medium">
                  {op?.nome ?? 'Não informado'}
                </span>,
                <NomeTipo key="t" tipo={o.tipo} />,
                <span key="v" className="whitespace-nowrap font-medium">
                  {brl(o.valor)}
                </span>,
                <SeloRisco key="r" risco={o.risco} />,
                <SeloStatus key="s" status={o.status} />,
                <Link
                  key="a"
                  href={`/ocorrencias/${o.id}`}
                  className="whitespace-nowrap text-xs font-semibold text-primary hover:underline"
                >
                  Ver vídeo e cupom →
                </Link>,
              ];
            })}
          />
        )}
      </Secao>
    </div>
  );
}
