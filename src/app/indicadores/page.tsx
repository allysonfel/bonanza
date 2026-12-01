import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { lerAvaliacao, lerAvaliacaoProduto, todasCompras, valorDivergencia, type TipoDiv } from '@/lib/bonanza/autoatendimento';
import { DIV, brl } from '@/lib/bonanza/textos-autoatendimento';
import { Projecao } from './Projecao';

export const dynamic = 'force-dynamic';

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '-');
const seg = (s: number) => `${s.toFixed(1).replace('.', ',')} s`;

export default async function Indicadores() {
  const [compras, av, avProd] = await Promise.all([todasCompras(), lerAvaliacao(), lerAvaliacaoProduto()]);
  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const corrigidas = divs.filter(({ d }) => d.status === 'corrigida_pelo_cliente');
  const fiscal = divs.filter(({ d }) => d.status === 'fiscal');
  const comprasComFiscal = compras.filter((c) => c.divergencias.some((d) => d.status === 'fiscal')).length;
  const recuperado = corrigidas.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const aoFiscal = fiscal.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const tempoAviso = divs.length ? divs.reduce((s, { d }) => s + Math.max(0, d.t_tela - d.t), 0) / divs.length : 0;
  const t = av?.total;
  const prod = avProd?.margens?.['0.05'];

  const tipos = Object.keys(DIV) as TipoDiv[];
  const porTipo = tipos.map((tp) => {
    const ds = divs.filter(({ d }) => d.tipo === tp);
    return { tp, n: ds.length, corrigidas: ds.filter(({ d }) => d.status === 'corrigida_pelo_cliente').length, valor: ds.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0) };
  });

  return (
    <div>
      <TituloPagina
        titulo="Indicadores"
        descricao="O que o motor mediu nos vídeos e quanto isso pode valer numa loja do Bonanza. Os números de cima são medidos; a projeção de baixo é estimativa, com cada premissa à mostra."
      >
        <Badge variant="primary">Medido + projeção</Badge>
      </TituloPagina>

      <Secao titulo="Medido pelo motor" descricao={`${compras.length} compras em vídeos reais de autoatendimento (encenadas pela Intel; cupom do PDV simulado). Amostra pequena: serve para mostrar o método, não para prometer número.`} className="mb-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Cliente corrigiu na tela" value={pct(corrigidas.length, divs.length)} hint={`${corrigidas.length} de ${divs.length} divergências, sem atendente (compras encenadas com fraude de propósito)`} tone="primary" />
          <StatCard label="Compras com chamada ao fiscal" value={pct(comprasComFiscal, compras.length)} hint={`${comprasComFiscal} de ${compras.length} compras`} tone={comprasComFiscal ? 'warning' : 'neutral'} />
          <StatCard label="Aviso errado" value={t ? `${t.avisos_errados}` : '-'} hint={t ? `em ${t.produtos} produtos testados; ${t.avisos_com_cupom_completo} com o cupom completo` : ''} />
          <StatCard label="Tempo até o aviso" value={seg(tempoAviso)} hint="da câmera ver até a tela do cliente avisar" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Produto sem registro achado" value={t ? pct(t.achados, t.produtos) : '-'} hint={t ? `${t.achados} de ${t.produtos} (tira um produto do cupom)` : ''} />
          <StatCard label="Troca de produto achada" value={prod ? pct(prod.trocas_achadas, prod.trocas) : '-'} hint={prod ? `${prod.trocas_achadas} de ${prod.trocas} trocas simuladas; ${prod.avisos_errados} aviso errado` : ''} />
          <StatCard label="Entrou no cupom" value={brl(recuperado)} hint="o cliente corrigiu depois do aviso" tone="primary" />
          <StatCard label="Foi ao fiscal" value={brl(aoFiscal)} hint="o cliente ia pagar sem corrigir" tone={aoFiscal ? 'error' : 'neutral'} />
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

      <Aviso className="mt-6">
        Indicadores que vamos medir no piloto, loja a loja e por horário: % que o cliente corrige sozinho, chamadas ao fiscal por dia, aviso errado a cada 100 compras (o problema que o Walmart teve com câmeras no autoatendimento), tempo do fiscal para resolver e perda evitada em reais. Nas primeiras 2 semanas o sistema só mede, sem avisar ninguém: é essa medição que vira a linha de base da projeção.
      </Aviso>
    </div>
  );
}
