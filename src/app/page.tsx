import Link from 'next/link';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela } from '@/components/bonanza/Comum';
import { todasCompras, todosCaixas, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { inicioEpi, todasCamerasEpi } from '@/lib/bonanza/epi';
import { DIV, STATUS, brl, horario } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

type Linha = { hora: string; area: string; oque: string; onde: string; valor: string; status: { nome: string; variante: 'success' | 'error' | 'warning' | 'neutral' | 'primary' }; href: string };

export default async function VisaoGeral() {
  const [compras, caixas, epi] = await Promise.all([todasCompras(), todosCaixas(), todasCamerasEpi()]);

  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const corrigidas = divs.filter(({ d }) => d.status === 'corrigida_pelo_cliente');
  const aoFiscal = divs.filter(({ d }) => d.status === 'fiscal');
  const divsOp = caixas.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const alertasEpi = epi.flatMap((c) => c.alertas.map((a) => ({ c, a })));
  const pessoasEpi = epi.reduce((s, c) => s + c.pessoas.filter((p) => p.status !== '?').length, 0);

  const evitado = [...divs, ...divsOp].reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const chamadasFiscal = aoFiscal.length + divsOp.length + alertasEpi.length;
  const cameras = compras.reduce((s, c) => s + c.cameras.length, 0) + caixas.reduce((s, c) => s + c.cameras.length, 0) + epi.length;

  const linhas: Linha[] = [
    ...divs.map(({ c, d }) => ({
      hora: horario(c.compra.nome, d.t),
      area: 'Autoatendimento',
      oque: DIV[d.tipo].curto,
      onde: c.compra.terminal,
      valor: brl(valorDivergencia(c, d)),
      status: STATUS[d.status],
      href: `/alertas/${c.compra.id}/${d.id}`,
    })),
    ...divsOp.map(({ c, d }) => ({
      hora: horario(c.compra.nome, d.t),
      area: 'Caixa com operador',
      oque: DIV[d.tipo].curto,
      onde: c.compra.terminal,
      valor: brl(valorDivergencia(c, d)),
      status: d.status === 'fiscal' ? { nome: 'Fiscal avisado na hora', variante: 'error' as const } : STATUS[d.status],
      href: `/alertas/${c.compra.id}/${d.id}`,
    })),
    // EPI: uma linha por câmera (o primeiro alerta), para a lista não encher
    ...epi.filter((c) => c.alertas.length).map((c) => ({
      hora: horario(inicioEpi(c.camera.id), c.alertas[0].t),
      area: 'EPI',
      oque: c.alertas.length === 1 ? 'Pessoa sem touca' : `${c.alertas.length} pessoas sem touca`,
      onde: c.camera.nome,
      valor: '-',
      status: { nome: 'Fiscal avisado na hora', variante: 'warning' as const },
      href: '/epi/alertas',
    })),
  ].sort((x, y) => y.hora.localeCompare(x.hora));

  const MODULOS = [
    {
      titulo: 'Autoatendimento',
      href: '/central',
      itens: [
        [`${compras.length}`, 'compras analisadas'],
        [`${divs.length}`, 'divergências'],
        [`${corrigidas.length} de ${divs.length}`, 'corrigidas pelo cliente na tela'],
      ],
    },
    {
      titulo: 'Caixa com operador',
      href: '/central-operador',
      itens: [
        [`${caixas.length}`, 'vendas analisadas'],
        [`${divsOp.length}`, 'alertas ao fiscal'],
        [brl(divsOp.reduce((s, { c, d }) => s + valorDivergencia(c, d), 0)), 'conferidos na saída'],
      ],
    },
    {
      titulo: 'EPI (touca)',
      href: '/epi',
      itens: [
        [`${epi.length}`, 'áreas de manipulação'],
        [`${pessoasEpi}`, 'pessoas vistas'],
        [`${alertasEpi.length}`, 'sem touca'],
      ],
    },
  ];

  return (
    <div>
      <TituloPagina titulo="Visão geral" descricao="Hoje na loja: autoatendimento, caixas com operador e EPI nas áreas de manipulação.">
        <Badge variant="success">● Monitorando · {cameras} câmeras</Badge>
      </TituloPagina>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Perda evitada hoje" value={brl(evitado)} hint="produtos que entraram no cupom ou foram conferidos" tone="primary" />
        <StatCard label="Corrigidas na tela" value={`${corrigidas.length} de ${divs.length}`} hint="o cliente registrou sozinho, sem atendente" tone="primary" />
        <StatCard label="Chamados ao fiscal" value={chamadasFiscal} hint="autoatendimento, caixas e EPI" tone={chamadasFiscal ? 'warning' : 'neutral'} />
        <StatCard label="Sem touca" value={alertasEpi.length} hint={`em ${pessoasEpi} pessoas nas áreas`} tone={alertasEpi.length ? 'error' : 'neutral'} />
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {MODULOS.map((m) => (
          <Link key={m.titulo} href={m.href} className="block rounded border border-outline-variant bg-surface p-4 transition-colors hover:bg-surface-container-low">
            <p className="text-sm font-semibold text-on-surface">{m.titulo}</p>
            <dl className="mt-3 space-y-1.5">
              {m.itens.map(([v, r]) => (
                <div key={r} className="flex items-baseline justify-between gap-3 text-xs">
                  <dt className="text-on-surface-variant">{r}</dt>
                  <dd className="font-semibold tabular-nums text-on-surface">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs font-semibold text-primary">Abrir a central →</p>
          </Link>
        ))}
      </div>

      <Secao titulo="Últimos alertas" descricao="Tudo o que as câmeras apontaram hoje, do mais recente para o mais antigo.">
        <Tabela
          cabecalho={['Hora', 'Área', 'O que aconteceu', 'Onde', 'Valor', 'Resultado', '']}
          alinharDireita={[4]}
          linhas={linhas.map((l, i) => [
            <span key={`h${i}`} className="font-mono text-xs tabular-nums">{l.hora}</span>,
            <span key={`a${i}`} className="text-xs">{l.area}</span>,
            <span key={`o${i}`} className="font-semibold">{l.oque}</span>,
            <span key={`w${i}`} className="text-xs">{l.onde}</span>,
            l.valor,
            <Badge key={`s${i}`} variant={l.status.variante}>{l.status.nome}</Badge>,
            <Link key={`l${i}`} href={l.href} className="text-xs font-semibold text-primary hover:underline">
              Abrir →
            </Link>,
          ])}
        />
      </Secao>
    </div>
  );
}
