import { StatCard } from '@/components/ui/StatCard';
import { TituloPagina, Secao, Tabela } from '@/components/bonanza/Comum';
import { BotaoPdfIndicadores } from '@/components/bonanza/BotaoPdfIndicadores';
import { todasCompras, todosCaixas, valorDivergencia, type TipoDiv } from '@/lib/bonanza/autoatendimento';
import { DIV, brl } from '@/lib/bonanza/textos-autoatendimento';
import { Projecao } from './Projecao';

export const dynamic = 'force-dynamic';

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '-');
const seg = (s: number) => `${s.toFixed(1).replace('.', ',')} s`;

export default async function Indicadores() {
  const [compras, caixas] = await Promise.all([todasCompras(), todosCaixas()]);
  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const corrigidas = divs.filter(({ d }) => d.status === 'corrigida_pelo_cliente');
  const fiscal = divs.filter(({ d }) => d.status === 'fiscal');
  const comprasComFiscal = compras.filter((c) => c.divergencias.some((d) => d.status === 'fiscal')).length;
  const recuperado = corrigidas.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const aoFiscal = fiscal.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const tempoAviso = divs.length ? divs.reduce((s, { d }) => s + Math.max(0, d.t_tela - d.t), 0) / divs.length : 0;
  const divsOp = caixas.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const valorOp = divsOp.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);

  const tipos = Object.keys(DIV) as TipoDiv[];
  const porTipo = tipos.map((tp) => {
    const ds = divs.filter(({ d }) => d.tipo === tp);
    return { tp, n: ds.length, corrigidas: ds.filter(({ d }) => d.status === 'corrigida_pelo_cliente').length, valor: ds.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0) };
  });

  const hojeIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife' }).format(new Date());
  const relatorioPdf = {
    arquivo: `indicadores-bonanza-${hojeIso}.pdf`,
    titulo: 'Relatório de indicadores',
    subtitulo: `${compras.length} compras no autoatendimento · ${caixas.length} vendas nos caixas com operador`,
    resumo: [
      { rotulo: 'Perda evitada', valor: brl(recuperado + aoFiscal + valorOp), detalhe: 'autoatendimento e caixas' },
      { rotulo: 'Corrigido na tela', valor: pct(corrigidas.length, divs.length), detalhe: `${corrigidas.length} de ${divs.length} divergências` },
      { rotulo: 'Tempo até aviso', valor: seg(tempoAviso), detalhe: 'câmera até tela' },
      { rotulo: 'Divergências', valor: String(divs.length + divsOp.length), detalhe: `${divsOp.length} em caixa com operador` },
    ],
    colunas: [
      { titulo: 'Tipo de divergência', largura: 46 },
      { titulo: 'Casos', largura: 14, alinhar: 'right' as const },
      { titulo: 'Corrigidos na tela', largura: 20, alinhar: 'right' as const },
      { titulo: 'Valor', largura: 20, alinhar: 'right' as const },
    ],
    linhas: porTipo.map((x) => [x.tp in DIV ? DIV[x.tp].curto : x.tp, String(x.n), x.n ? `${x.corrigidas} de ${x.n}` : '-', brl(x.valor)]),
  };

  return (
    <div>
      <TituloPagina titulo="Indicadores">
        <BotaoPdfIndicadores relatorio={relatorioPdf} />
      </TituloPagina>

      <Secao titulo="Hoje" descricao={`${compras.length} compras no autoatendimento e ${caixas.length} vendas nos caixas com operador.`} className="mb-6">
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Cliente corrigiu na tela" value={pct(corrigidas.length, divs.length)} hint={`${corrigidas.length} de ${divs.length} divergências, sem atendente`} tone="primary" />
          <StatCard label="Compras com chamada ao fiscal" value={pct(comprasComFiscal, compras.length)} hint={`${comprasComFiscal} de ${compras.length} compras`} tone={comprasComFiscal ? 'warning' : 'neutral'} />
          <StatCard label="Tempo até o aviso" value={seg(tempoAviso)} hint="da câmera ver até a tela do cliente avisar" />
          <StatCard label="Alertas no caixa com operador" value={divsOp.length} hint={`${brl(valorOp)} conferidos pelo fiscal`} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Entrou no cupom" value={brl(recuperado)} hint="o cliente corrigiu depois do aviso" tone="primary" />
          <StatCard label="Foi ao fiscal" value={brl(aoFiscal)} hint="o cliente ia pagar sem corrigir" tone={aoFiscal ? 'error' : 'neutral'} />
          <StatCard label="Perda evitada" value={brl(recuperado + aoFiscal + valorOp)} hint="autoatendimento e caixas com operador" tone="primary" />
          <StatCard label="Divergências" value={divs.length + divsOp.length} hint="em todos os caixas" />
        </div>
        <div className="mt-6">
          <Tabela
            cabecalho={['Tipo', 'Casos', 'Corrigidos na tela', 'Valor']}
            alinharDireita={[1, 2, 3]}
            linhas={porTipo.map((x) => [x.tp in DIV ? DIV[x.tp].curto : x.tp, x.n, x.n ? `${x.corrigidas} de ${x.n}` : '-', brl(x.valor)])}
          />
        </div>
      </Secao>

      <Projecao />
    </div>
  );
}
