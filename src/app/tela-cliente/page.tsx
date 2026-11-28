import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Aviso } from '@/components/bonanza/Comum';
import { pasta, todasCompras } from '@/lib/bonanza/autoatendimento';
import { DIV, STATUS, mmss } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

export default async function TelaCliente() {
  const compras = await todasCompras();
  const divs = compras.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  return (
    <div>
      <TituloPagina
        titulo="Tela do cliente"
        descricao="O “empurrão” da Everseen: quando a câmera vê algo que não entrou no cupom, a tela mostra na hora o trecho da câmera e pede para registrar. Sem alarme, sem atendente: a maioria corrige sozinha."
      />
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {divs.map(({ c, d }) => (
          <div key={`${c.compra.id}-${d.id}`} className="flex flex-col">
            <div className="overflow-hidden rounded-xl border-[6px] border-neutral-800 bg-white text-neutral-900 shadow-lg">
              <div className="bg-[#c8102e] px-3 py-2 text-xs font-bold tracking-wide text-white">BONANZA · {c.compra.terminal}</div>
              <div className="p-3">
                <p className="text-base font-bold text-[#c8102e]">Atenção</p>
                <p className="mt-1 text-sm leading-snug">{DIV[d.tipo].tela}</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${pasta(c.compra.id)}/evidencias/${d.quadro}`} alt="Trecho da câmera" className="mt-3 aspect-[4/3] w-full rounded bg-neutral-100 object-contain" />
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
                  <span className="rounded bg-[#c8102e] py-2 text-center text-white">Registrar agora</span>
                  <span className="rounded border border-neutral-300 py-2 text-center">Chamar ajuda</span>
                </div>
              </div>
            </div>
            <div className="mt-3 space-y-1 text-xs">
              <p className="font-semibold text-on-surface">
                {DIV[d.tipo].curto} <span className="font-normal text-on-surface-variant">· {c.compra.terminal}, {mmss(d.t_tela)}</span>
              </p>
              <Badge variant={STATUS[d.status].variante}>{STATUS[d.status].nome}</Badge>
              <Link href={`/alertas/${c.compra.id}/${d.id}`} className="block font-semibold text-primary hover:underline">
                Ver o caso →
              </Link>
            </div>
          </div>
        ))}
      </div>
      <Aviso className="mt-8">Segundo a Everseen, 80% dos casos se resolvem nessa tela, sem atendente (número da própria empresa). No piloto, o aviso é integrado à tela do terminal do Bonanza (depende do fabricante do autoatendimento) ou mostrado num monitor acima dele.</Aviso>
    </div>
  );
}
