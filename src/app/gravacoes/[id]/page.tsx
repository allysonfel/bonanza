import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { TituloPagina } from '@/components/bonanza/Comum';
import { PlayerCaso } from '@/components/bonanza/PlayerCaso';
import { caso } from '@/lib/bonanza/casos';
import { brl } from '@/lib/bonanza/dados';

export default async function CasoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = caso(id);
  if (!c) notFound();
  return (
    <div>
      <Link href="/gravacoes" className="mb-4 inline-block text-sm text-primary hover:underline">
        ← Gravações
      </Link>
      <TituloPagina titulo={c.titulo} descricao={c.resumo}>
        <span className="rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-container">{c.tipo}</span>
      </TituloPagina>
      <PlayerCaso url={`/bonanza/casos/${c.id}.json`} />
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">O que o sistema faz na loja</p>
          <p className="mt-2 text-sm leading-relaxed text-on-surface">{c.acao}</p>
          {c.valor > 0 && <p className="mt-3 text-sm font-semibold text-primary">{c.valorTexto ?? `Valor protegido neste caso: ${brl(c.valor)}`}</p>}
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">De onde vem o vídeo</p>
          <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{c.fonte.texto}</p>
          <a href={c.fonte.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-primary hover:underline">
            Ver o vídeo original
          </a>
        </Card>
      </div>
    </div>
  );
}
