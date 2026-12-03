import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { pasta, todasCompras, todosCaixas, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { inicioEpi, pastaEpi, todasCamerasEpi } from '@/lib/bonanza/epi';
import { DIV, brl, horario } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

// Saudação pelo horário da loja (Caruaru); a página é gerada a cada acesso.
function saudacao(agora = new Date()) {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Recife' }).format(agora));
  const dia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Recife' }).format(agora);
  const texto = hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite';
  return { titulo: `${texto}, Bonanza`, dia: dia.charAt(0).toUpperCase() + dia.slice(1) };
}

type Tom = 'success' | 'warning' | 'error';
type Alerta = { hora: string; titulo: string; onde: string; foto: string; status: string; tom: Tom; href: string };

export default async function VisaoGeral() {
  const ola = saudacao();
  const [compras, caixas, epi] = await Promise.all([todasCompras(), todosCaixas(), todasCamerasEpi()]);

  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const naTela = divs.filter(({ d }) => d.status === 'corrigida_pelo_cliente').length;
  const divsOp = caixas.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const setoresEpi = epi.filter((c) => c.alertas.length);
  const semTouca = epi.reduce((s, c) => s + c.alertas.length, 0);

  const produtos = divs.length + divsOp.length;
  const evitado = [...divs, ...divsOp].reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const cameras = compras.reduce((s, c) => s + c.cameras.length, 0) + caixas.reduce((s, c) => s + c.cameras.length, 0) + epi.length;

  const AREAS = [
    {
      titulo: 'Autoatendimento',
      href: '/cameras?area=autoatendimento',
      foto: `${pasta('compra-1')}/camera-sacola.jpg`,
      numero: divs.length,
      rotulo: divs.length === 1 ? 'produto sem registro' : 'produtos sem registro',
      chips: [`${naTela} corrigidos na tela`, `${divs.length - naTela} com o fiscal`, `${compras.length} compras`],
    },
    {
      titulo: 'Caixa com operador',
      href: '/cameras?area=operador',
      foto: `${pasta('caixa-3')}/camera-sacola.jpg`,
      numero: divsOp.length,
      rotulo: divsOp.length === 1 ? 'produto sem registro' : 'produtos sem registro',
      chips: ['conferidos na saída', `${caixas.length} vendas`],
    },
    {
      titulo: 'EPI',
      href: '/cameras?area=epi',
      foto: `${pastaEpi('epi-acougue')}/capa.jpg`,
      numero: semTouca,
      rotulo: semTouca === 1 ? 'pessoa sem touca' : 'pessoas sem touca',
      chips: [`${setoresEpi.length} de ${epi.length} setores`, 'fiscal avisado'],
    },
  ];

  const alertas: Alerta[] = [
    ...divs.map(({ c, d }) => ({
      hora: horario(c.compra.nome, d.t),
      titulo: DIV[d.tipo].curto,
      onde: c.compra.terminal,
      foto: `${pasta(c.compra.id)}/evidencias/${d.quadro}`,
      status: d.status === 'corrigida_pelo_cliente' ? 'Cliente corrigiu' : 'Fiscal chamado',
      tom: (d.status === 'corrigida_pelo_cliente' ? 'success' : 'warning') as Tom,
      href: `/alertas/${c.compra.id}/${d.id}`,
    })),
    ...divsOp.map(({ c, d }) => ({
      hora: horario(c.compra.nome, d.t),
      titulo: DIV[d.tipo].curto,
      onde: c.compra.terminal.replace(' (operadora)', ''),
      foto: `${pasta(c.compra.id)}/evidencias/${d.quadro}`,
      status: d.status === 'fiscal' ? 'Fiscal chamado' : 'Fiscal corrigiu',
      tom: (d.status === 'fiscal' ? 'warning' : 'success') as Tom,
      href: `/alertas/${c.compra.id}/${d.id}`,
    })),
    ...setoresEpi.map((c) => ({
      hora: horario(inicioEpi(c.camera.id), c.alertas[0].t),
      titulo: 'Sem touca',
      onde: c.camera.nome,
      foto: `${pastaEpi(c.camera.id)}/evidencias/${c.alertas[0].quadro}`,
      status: 'Fiscal avisado',
      tom: 'warning' as Tom,
      href: '/epi/alertas',
    })),
  ]
    .sort((x, y) => y.hora.localeCompare(x.hora))
    // um por lugar, para a lista mostrar a loja inteira
    .filter((a, i, todos) => todos.findIndex((b) => b.onde === a.onde) === i)
    .slice(0, 4);

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex h-14 shrink-0 items-center rounded-[12px] bg-white px-3 shadow-[0_0_0_1px_rgb(0_0_0/0.06)] sm:h-[76px] sm:rounded-[14px] sm:px-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
            <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" className="h-8 w-auto sm:h-11" />
          </div>
          <div className="min-w-0 sm:border-l sm:border-outline-variant sm:pl-5">
            <h1 className="text-[28px] font-bold leading-tight text-on-surface">{ola.titulo}</h1>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-on-surface-variant">Sua central de segurança está acompanhando a loja em tempo real. {ola.dia}.</p>
          </div>
        </div>
        <Badge variant="success">● Monitorando · {cameras} câmeras</Badge>
      </div>

      <Card className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Perda evitada hoje</p>
        <p className="mt-1 text-5xl font-bold tabular-nums text-on-surface">{brl(evitado)}</p>
        <p className="mt-2 text-sm text-on-surface">
          {produtos} produtos iam sair sem pagar e foram registrados. {semTouca} alertas de touca nos setores de manipulação.
        </p>
      </Card>

      <div className="mb-10 grid gap-5 md:grid-cols-3">
        {AREAS.map((a) => (
          <Link key={a.titulo} href={a.href} className="hud group block rounded border border-outline-variant bg-surface p-2">
            <div className="moldura-ia aspect-video bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.foto} alt={a.titulo} className="h-full w-full object-cover" />
              <span className="absolute bottom-2.5 left-2.5 z-[3] inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase text-white backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff5a5a]" /> Ao vivo
              </span>
            </div>
            <div className="px-2 pb-2 pt-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-on-surface">{a.titulo}</p>
                <span className="text-xs font-semibold text-on-surface-variant transition-colors group-hover:text-primary">Abrir →</span>
              </div>
              <p className="mt-2 flex items-baseline gap-2">
                <span className="text-4xl font-bold tabular-nums text-on-surface">{a.numero}</span>
                <span className="text-sm text-on-surface-variant">{a.rotulo}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-outline-variant pt-3">
                {a.chips.map((c) => (
                  <span key={c} className="rounded-full bg-surface-container-low px-2.5 py-0.5 text-xs text-on-surface-variant">{c}</span>
                ))}
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold text-on-surface">Últimos alertas</h2>
        <Link href="/alertas" className="text-xs font-semibold text-primary hover:underline">Ver todos →</Link>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {alertas.map((a) => (
          <Link key={a.href + a.hora} href={a.href} className="hud group block rounded border border-outline-variant bg-surface p-2">
            <div className="moldura-ia aspect-video bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.foto} alt={a.titulo} className="h-full w-full object-cover" />
              <span className="absolute bottom-2.5 right-2.5 z-[3] rounded-full bg-black/60 px-2 py-0.5 font-mono text-[10px] tabular-nums text-white backdrop-blur-sm">{a.hora.slice(0, 5)}</span>
            </div>
            <div className="px-1.5 pb-1.5 pt-3">
              <p className="truncate text-sm font-semibold text-on-surface">{a.titulo}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="truncate text-xs text-on-surface-variant">{a.onde}</span>
                <Badge variant={a.tom} className="shrink-0">{a.status}</Badge>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
