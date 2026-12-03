import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { TituloPagina } from '@/components/bonanza/Comum';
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
      href: '/central',
      foto: `${pasta('compra-1')}/camera-sacola.jpg`,
      numero: divs.length,
      rotulo: divs.length === 1 ? 'produto sem registro' : 'produtos sem registro',
      frase: `${naTela} o cliente corrigiu sozinho · ${divs.length - naTela} com o fiscal`,
    },
    {
      titulo: 'Caixa com operador',
      href: '/central-operador',
      foto: `${pasta('caixa-3')}/camera-sacola.jpg`,
      numero: divsOp.length,
      rotulo: divsOp.length === 1 ? 'produto sem registro' : 'produtos sem registro',
      frase: 'todos conferidos pelo fiscal na saída',
    },
    {
      titulo: 'EPI (touca)',
      href: '/epi',
      foto: `${pastaEpi('epi-acougue')}/capa.jpg`,
      numero: semTouca,
      rotulo: semTouca === 1 ? 'pessoa sem touca' : 'pessoas sem touca',
      frase: `em ${setoresEpi.length} de ${epi.length} setores · fiscal avisado`,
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
      <TituloPagina titulo={ola.titulo} descricao={ola.dia}>
        <Badge variant="success">● Monitorando · {cameras} câmeras</Badge>
      </TituloPagina>

      <Card className="mb-6 bg-primary-container/40">
        <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Perda evitada hoje</p>
        <p className="mt-1 text-5xl font-bold tabular-nums text-primary">{brl(evitado)}</p>
        <p className="mt-2 text-sm text-on-surface">
          {produtos} produtos iam sair sem pagar e foram registrados. {semTouca} alertas de touca nos setores de manipulação.
        </p>
      </Card>

      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {AREAS.map((a) => (
          <Link key={a.titulo} href={a.href} className="group block overflow-hidden rounded border border-outline-variant bg-surface transition-colors hover:border-primary">
            <div className="relative aspect-video bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.foto} alt={a.titulo} className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
              <span className="absolute left-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                <span className="text-[#ff5a5a]">●</span> Ao vivo
              </span>
            </div>
            <div className="p-4">
              <p className="text-sm font-semibold text-on-surface">{a.titulo}</p>
              <p className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-on-surface">{a.numero}</span>
                <span className="text-sm text-on-surface-variant">{a.rotulo}</span>
              </p>
              <p className="mt-1 text-xs text-on-surface-variant">{a.frase}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-bold text-on-surface">Últimos alertas</h2>
        <Link href="/alertas" className="text-xs font-semibold text-primary hover:underline">Ver todos →</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {alertas.map((a) => (
          <Link key={a.href + a.hora} href={a.href} className="block overflow-hidden rounded border border-outline-variant bg-surface transition-colors hover:border-primary">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.foto} alt={a.titulo} className="aspect-video w-full bg-black object-cover" />
            <div className="p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-on-surface">{a.titulo}</span>
                <span className="font-mono text-xs tabular-nums text-on-surface-variant">{a.hora.slice(0, 5)}</span>
              </div>
              <p className="mt-0.5 text-xs text-on-surface-variant">{a.onde}</p>
              <Badge variant={a.tom} className="mt-2">{a.status}</Badge>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
