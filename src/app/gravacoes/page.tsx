import Link from 'next/link';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Aviso } from '@/components/bonanza/Comum';
import { CASOS } from '@/lib/bonanza/casos';
import { brl } from '@/lib/bonanza/dados';

export const dynamic = 'force-dynamic';

const pronto = (id: string) => existsSync(path.join(process.cwd(), 'public', 'casos', `${id}.json`));

export default function CasosPage() {
  return (
    <div>
      <TituloPagina
        titulo="Gravações"
        descricao="Trechos das câmeras em que a IA registrou algo, com o que ela marcou desenhado no vídeo e a linha do tempo de cada alerta."
      />
      <div className="grid gap-5 md:grid-cols-2">
        {CASOS.map((c) => {
          const ok = pronto(c.id);
          const conteudo = (
            <Card className={ok ? 'h-full transition-shadow hover:shadow-[var(--sombra-hover)]' : 'h-full opacity-60'}>
              <div className="relative mb-4 aspect-video overflow-hidden rounded bg-black">
                {ok ? <video src={`/bonanza/casos/${c.id}.mp4#t=4`} muted playsInline preload="metadata" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-xs text-white/60">Processando…</div>}
                <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">{c.tipo}</span>
              </div>
              <h2 className="text-lg font-bold text-on-surface">{c.titulo}</h2>
              <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{c.resumo}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-3 text-xs">
                <span className="text-on-surface-variant">{c.camera}</span>
                <span className="font-semibold text-primary">{c.valorTexto ?? (c.valor ? `Evita ${brl(c.valor)} neste caso` : 'Prevenção (sem perda no vídeo)')}</span>
              </div>
            </Card>
          );
          return ok ? (
            <Link key={c.id} href={`/gravacoes/${c.id}`} className="block">
              {conteudo}
            </Link>
          ) : (
            <div key={c.id}>{conteudo}</div>
          );
        })}
      </div>
      <Aviso className="mt-6">
        Vídeos de demonstração (Pexels, licença livre). O cupom mostrado ao lado de algumas gravações é um exemplo; na loja, ele vem do sistema do autoatendimento.
      </Aviso>
    </div>
  );
}
