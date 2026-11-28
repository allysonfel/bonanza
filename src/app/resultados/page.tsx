import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { StatCard } from '@/components/ui/StatCard';
import { GraficoBarras, GraficoLinhas } from '@/components/shopping/Graficos';
import { Aviso, Numero, Secao, SeloExemplo, Tabela, TituloPagina } from '@/components/bonanza/Comum';
import { cn } from '@/lib/cn';
import {
  LOJAS,
  TIPOS,
  agora,
  brl,
  dataCurta,
  movimentoDia,
  num,
  ocorrencias,
  resumir,
  somarDias,
  type TipoOcorrencia,
} from '@/lib/bonanza/dados';

type Busca = Record<string, string | string[] | undefined>;

export default async function ResultadosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const sp = await searchParams;
  const rawLoja = Array.isArray(sp.loja) ? sp.loja[0] : sp.loja;
  const lojaId = LOJAS.some((l) => l.id === rawLoja) ? rawLoja : undefined;

  const hoje = agora().data;
  const inicio = somarDias(hoje, -29);
  const fim = hoje;

  const dias: string[] = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d);

  const lojasSelecionadas = lojaId ? LOJAS.filter((l) => l.id === lojaId) : LOJAS;

  // Ocorrências dos últimos 30 dias
  const ocs30 = ocorrencias(inicio, fim, lojaId);
  const res = resumir(ocs30);
  const taxaRecuperacao = res.emRisco > 0 ? (res.recuperado / res.emRisco) * 100 : 0;

  // Movimento financeiro e de cupons nos 30 dias
  let vendasSco30 = 0;
  let vendasPdv30 = 0;
  let cuponsSco30 = 0;
  let cuponsPdv30 = 0;
  for (const d of dias) {
    for (const l of lojasSelecionadas) {
      const m = movimentoDia(d, l.id);
      vendasSco30 += m.vendasSco;
      vendasPdv30 += m.vendasPdv;
      cuponsSco30 += m.cuponsSco;
      cuponsPdv30 += m.cuponsPdv;
    }
  }
  const vendasTotal30 = vendasSco30 + vendasPdv30;
  const pctSco = vendasTotal30 > 0 ? (vendasSco30 / vendasTotal30) * 100 : 0;

  // Evolução diária (valor em risco x valor recuperado)
  const porDiaMapa = new Map<string, { emRisco: number; recuperado: number }>();
  for (const d of dias) porDiaMapa.set(d, { emRisco: 0, recuperado: 0 });
  for (const o of ocs30) {
    const d = o.quando.slice(0, 10);
    const atual = porDiaMapa.get(d);
    if (atual) {
      atual.emRisco += o.valor;
      atual.recuperado += o.recuperado;
    }
  }
  const serieDiaria = dias.map((d) => {
    const v = porDiaMapa.get(d)!;
    return {
      data: d,
      emRisco: Math.round(v.emRisco),
      recuperado: Math.round(v.recuperado),
    };
  });

  // Perdas (valor em risco) por tipo
  const porTipoMapa = new Map<TipoOcorrencia, number>();
  for (const o of ocs30) {
    porTipoMapa.set(o.tipo, (porTipoMapa.get(o.tipo) ?? 0) + o.valor);
  }
  const porTipo = [...porTipoMapa.entries()]
    .map(([tipo, valor]) => ({ tipo: TIPOS[tipo].curto, valor: Math.round(valor) }))
    .filter((x) => x.valor > 0)
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 8);

  // Comparativo por loja (sempre mostra todas para comparação)
  const todasOcs30 = lojaId ? ocorrencias(inicio, fim) : ocs30;
  const resumoPorLoja = LOJAS.map((l) => {
    const lista = todasOcs30.filter((o) => o.lojaId === l.id);
    const r = resumir(lista);
    const taxaRec = r.emRisco > 0 ? (r.recuperado / r.emRisco) * 100 : 0;
    return { loja: l, resumo: r, taxaRec };
  });

  // Estimativa anual com premissas visíveis
  const faturamentoAnual = vendasTotal30 * 12;
  const riscoAnual = res.emRisco * 12;
  const recuperadoAnual = res.recuperado * 12;
  const perdaSetorMin = faturamentoAnual * 0.0279; // ABRAPPE 2,79%
  const perdaSetorMax = faturamentoAnual * 0.033; // ABRAPPE 3,30%

  const botaoLoja = (ativo: boolean) =>
    cn(
      'rounded-sm px-3 py-1.5 text-xs font-medium transition-colors',
      ativo ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low',
    );

  return (
    <div className="flex flex-col gap-6">
      <TituloPagina
        titulo="Resultados"
        descricao={`Consolidado dos últimos 30 dias (${dataCurta(inicio)} a ${dataCurta(fim)}): valor recuperado, autocorreção, precisão dos alertas e projeção anual.`}
      >
        <SeloExemplo />
      </TituloPagina>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
          <Link href="/resultados" className={botaoLoja(!lojaId)}>
            Todas as lojas
          </Link>
          {LOJAS.map((l) => (
            <Link key={l.id} href={`/resultados?loja=${l.id}`} className={botaoLoja(lojaId === l.id)}>
              {l.nome}
            </Link>
          ))}
        </div>
        <p className="text-xs text-on-surface-variant">
          Janela fixa de 30 dias · {num(cuponsSco30 + cuponsPdv30)} cupons ({num(cuponsSco30)} no autoatendimento)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Valor em risco detectado"
          value={brl(res.emRisco)}
          hint={`${num(res.ocorrencias)} ocorrências em 30 dias`}
          tone="warning"
        />
        <StatCard
          label="Valor recuperado"
          value={brl(res.recuperado)}
          hint={`${num(taxaRecuperacao, 1)}% do valor em risco`}
          tone="primary"
        />
        <StatCard
          label="Autocorreção na tela"
          value={`${num(res.taxaAutocorrecao, 1)}%`}
          hint={`${num(res.autocorrigidas)} clientes corrigiram sozinhos`}
        />
        <StatCard
          label="Precisão dos alertas"
          value={`${num(res.precisao, 1)}%`}
          hint={`${num(res.falsos)} falsos alertas (${num(100 - res.precisao, 1)}%)`}
        />
      </div>

      <Secao
        titulo="Evolução diária (30 dias)"
        descricao="Valor em risco detectado comparado ao valor efetivamente recuperado por dia (em R$)"
      >
        <GraficoLinhas
          dados={serieDiaria}
          x="data"
          formatoX="data"
          altura={280}
          series={[
            { chave: 'emRisco', nome: 'Valor em risco (R$)', cor: 2 },
            { chave: 'recuperado', nome: 'Valor recuperado (R$)', cor: 1 },
          ]}
        />
      </Secao>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Secao titulo="Perdas detectadas por tipo" descricao="Principais causas ordenadas por valor em risco nos últimos 30 dias (R$)">
          <GraficoBarras
            dados={porTipo}
            x="tipo"
            series={[{ chave: 'valor', nome: 'Valor em risco (R$)', cor: 1 }]}
            horizontal
            altura={280}
          />
        </Secao>

        <Secao titulo="Comparativo por loja (30 dias)" descricao="Desempenho de cada unidade no período">
          <Tabela
            cabecalho={['Loja', 'Ocorrências', 'Em risco', 'Recuperado', 'Recup. %', 'Autocorr.', 'Precisão']}
            alinharDireita={[1, 2, 3, 4, 5, 6]}
            linhas={resumoPorLoja.map(({ loja: l, resumo: r, taxaRec }) => [
              <div key="l" className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-medium">{l.nome}</span>
                {lojaId === l.id && <Badge variant="primary">Filtro</Badge>}
              </div>,
              num(r.ocorrencias),
              brl(r.emRisco),
              brl(r.recuperado),
              `${num(taxaRec, 1)}%`,
              `${num(r.taxaAutocorrecao, 1)}%`,
              `${num(r.precisao, 1)}%`,
            ])}
          />
        </Secao>
      </div>

      <Secao
        titulo="Estimativa de impacto anual e premissas"
        descricao="Projeção simples de 12 meses baseada nos 30 dias simulados e em referências públicas do varejo supermercadista"
      >
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-1 gap-4 rounded border border-outline-variant bg-surface-container-low/60 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <Numero
              rotulo="Faturamento anual projetado"
              valor={brl(faturamentoAnual)}
              detalhe={`30 dias × 12 (${num(pctSco, 1)}% no autoatendimento)`}
            />
            <Numero
              rotulo="Valor em risco anual (detectado)"
              valor={brl(riscoAnual)}
              detalhe="projeção linear das ocorrências dos 30 dias"
            />
            <Numero
              rotulo="Recuperação anual projetada"
              valor={brl(recuperadoAnual)}
              detalhe={`${num(taxaRecuperacao, 1)}% recuperado no protótipo`}
            />
            <Numero
              rotulo="Perda típica do setor (ABRAPPE)"
              valor={`${brl(perdaSetorMin)} a ${brl(perdaSetorMax)}`}
              detalhe="referência de 2,79% a 3,30% sobre faturamento"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded border border-outline-variant bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Base das lojas (30 dias)</p>
              <p className="mt-1.5 text-sm leading-relaxed text-on-surface">
                Vendas estimadas de <strong>{brl(vendasTotal30)}</strong> no período, sendo{' '}
                <strong>{brl(vendasSco30)}</strong> ({num(pctSco, 1)}%) no autoatendimento e{' '}
                <strong>{brl(vendasPdv30)}</strong> nos caixas com operador.
              </p>
            </div>

            <div className="rounded border border-outline-variant bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Referência ABRAPPE</p>
              <p className="mt-1.5 text-sm leading-relaxed text-on-surface">
                No varejo supermercadista brasileiro, as perdas totais representam em média{' '}
                <strong>2,79% a 3,30%</strong> do faturamento líquido, somando quebras operacionais e furtos internos e externos.
              </p>
            </div>

            <div className="rounded border border-outline-variant bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Referência ECR 2026</p>
              <p className="mt-1.5 text-sm leading-relaxed text-on-surface">
                Terminais de autoatendimento sem visão computacional costumam elevar as perdas em{' '}
                <strong>22% a 33%</strong>. Já o aviso amigável na tela com a imagem do momento gera{' '}
                <strong>mais de 80% de autocorreção</strong> sem abordar o cliente.
              </p>
            </div>
          </div>

          <Aviso>
            <strong className="font-semibold text-on-surface">Nota sobre a projeção:</strong> todos os valores desta página usam o volume de demonstração do protótipo. Na implantação no Bonanza, as premissas são substituídas pelo faturamento real por loja, participação exata do autoatendimento e resultado de inventário.
          </Aviso>
        </div>
      </Secao>
    </div>
  );
}
