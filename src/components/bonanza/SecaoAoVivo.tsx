import Link from 'next/link';
import { cn } from '@/lib/cn';
import { TerminalAoVivo } from '@/components/bonanza/TerminalAoVivo';
import { EpiAoVivo } from '@/components/bonanza/Epi';
import { CAIXAS, COMPRAS, lerCompra, pasta, todasCompras, todosCaixas } from '@/lib/bonanza/autoatendimento';
import { CAMERAS_EPI, lerCameraEpi, todasCamerasEpi } from '@/lib/bonanza/epi';

// Vídeo dos alertas, embaixo da lista de cada aba de Alertas: escolhe a câmera e
// assiste ao alerta acontecendo (as marcas e o aviso aparecem no instante certo).

type Aba = { id: string; nome: string };

function Cabecalho({ abas, atual, base, param }: { abas: Aba[]; atual: string; base: string; param: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">Alertas em vídeo</h2>
      {abas.length > 1 && (
        <div className="flex max-w-full gap-1 overflow-x-auto rounded border border-outline-variant bg-surface p-1 [scrollbar-width:none]">
          {abas.map((a) => (
            <Link
              key={a.id}
              href={`${base}?${param}=${a.id}#video`}
              scroll={false}
              className={cn('rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', a.id === atual ? 'bg-primary-container text-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'text-on-surface-variant hover:bg-surface-container-low')}
            >
              {a.nome}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const escolher = (pedido: string | undefined, lista: string[]) => (pedido && lista.includes(pedido) ? pedido : lista[0]);

export async function VideoAutoatendimento({ pedido }: { pedido?: string }) {
  const id = escolher(pedido, COMPRAS);
  const [compra, todas] = await Promise.all([lerCompra(id), todasCompras()]);
  if (!compra) return null;
  const abas = [...todas]
    .sort((x, y) => x.compra.terminal.localeCompare(y.compra.terminal, 'pt-BR', { numeric: true }) || x.compra.nome.localeCompare(y.compra.nome))
    .map((c) => ({
      id: c.compra.id,
      nome: c.compra.terminal + (todas.filter((x) => x.compra.terminal === c.compra.terminal).length > 1 ? ` · ${c.compra.nome.match(/\d{1,2}:\d{2}\s*$/)?.[0] ?? ''}` : ''),
    }));
  return (
    <section id="video" className="mt-10 scroll-mt-6">
      <Cabecalho abas={abas} atual={id} base="/alertas" param="compra" />
      <TerminalAoVivo key={id} compra={compra} pasta={pasta(id)} />
    </section>
  );
}

export async function VideoOperador({ pedido }: { pedido?: string }) {
  const id = escolher(pedido, CAIXAS);
  const [caixa, todos] = await Promise.all([lerCompra(id), todosCaixas()]);
  if (!caixa) return null;
  return (
    <section id="video" className="mt-10 scroll-mt-6">
      <Cabecalho abas={todos.map((c) => ({ id: c.compra.id, nome: c.compra.terminal }))} atual={id} base="/alertas-operador" param="caixa" />
      <TerminalAoVivo key={id} compra={caixa} pasta={pasta(id)} operador />
    </section>
  );
}

export async function VideoEpi({ pedido, t }: { pedido?: string; t?: number }) {
  const id = escolher(pedido, CAMERAS_EPI);
  const [c, todas] = await Promise.all([lerCameraEpi(id), todasCamerasEpi()]);
  if (!c) return null;
  return (
    <section id="video" className="mt-10 scroll-mt-6">
      <Cabecalho abas={todas.map((x) => ({ id: x.camera.id, nome: x.camera.nome }))} atual={id} base="/epi/alertas" param="camera" />
      <EpiAoVivo key={`${id}-${t ?? 0}`} c={c} inicio={t !== undefined && Number.isFinite(t) ? Math.max(0, t - 2) : 0} />
    </section>
  );
}
