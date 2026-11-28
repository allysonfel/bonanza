import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Secao, SeloExemplo, SeloStatus, SeloRisco, NomeAcao, Aviso } from '@/components/bonanza/Comum';
import { ACOES, TIPOS, brl, dataCurta, hora, loja, ocorrenciaPorId, operador, terminal, total, type LinhaItem } from '@/lib/bonanza/dados';
import { Decisao } from './Decisao';

export const dynamic = 'force-dynamic';

const FONTE: Record<string, string> = { camera: 'Câmera', pdv: 'PDV', balanca: 'Balança', sistema: 'AIP', equipe: 'Equipe' };

function Lista({ titulo, itens, outros, destaque }: { titulo: string; itens: LinhaItem[]; outros: LinhaItem[]; destaque: 'falta' | 'sobra' }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{titulo}</p>
      <div className="rounded border border-outline-variant bg-surface-container-lowest p-3 font-mono text-xs">
        {itens.length === 0 && <p className="text-on-surface-variant">— nada —</p>}
        {itens.map((l, i) => {
          const o = outros.find((x) => x.sku === l.sku);
          const difere = !o || Math.abs(o.qtd - l.qtd) > 0.001 || Math.abs(o.preco - l.preco) > 0.001;
          return (
            <div key={i} className={cn('flex justify-between gap-3 py-0.5', difere && (destaque === 'sobra' ? 'font-semibold text-error' : 'font-semibold text-[var(--color-on-warning-container)]'))}>
              <span className="min-w-0 truncate">
                {l.porPeso ? `${l.qtd.toFixed(3).replace('.', ',')} kg` : `${l.qtd}×`} {l.nome}
              </span>
              <span className="shrink-0 tabular-nums">{brl(l.qtd * l.preco)}</span>
            </div>
          );
        })}
        <div className="mt-2 flex justify-between border-t border-dashed border-outline-variant pt-2 font-semibold text-on-surface">
          <span>TOTAL</span>
          <span className="tabular-nums">{brl(total(itens))}</span>
        </div>
      </div>
    </div>
  );
}

export default async function OcorrenciaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = ocorrenciaPorId(id);
  if (!o) notFound();
  const info = TIPOS[o.tipo];
  const term = terminal(o.terminalId);
  const op = operador(o.operadorId);
  const acao = ACOES[o.acao];

  return (
    <div>
      <Link href="/ocorrencias" className="mb-4 inline-block text-sm text-primary hover:underline">
        ← Ocorrências
      </Link>
      <TituloPagina titulo={info.nome} descricao={`${loja(o.lojaId).nome} · ${term?.nome ?? 'Salão'}${op ? ` · operador(a) ${op.nome}` : ''} · ${dataCurta(o.quando)} às ${hora(o.quando)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <SeloExemplo />
          <SeloStatus status={o.status} />
        </div>
      </TituloPagina>

      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="min-w-0 space-y-6">
          {o.video ? (
            <Card className="overflow-hidden p-0">
              <div className="relative aspect-video bg-black">
                <video src={o.video} controls muted loop playsInline autoPlay className="h-full w-full object-cover" />
                <span className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                  {hora(o.quando)} · clipe de 10 s
                </span>
              </div>
              <p className="px-4 py-2 text-[11px] text-on-surface-variant">Vídeo de demonstração (Pexels). Na operação real, o clipe é o trecho da câmera do terminal no momento exato, guardado junto com o cupom.</p>
            </Card>
          ) : (
            <Card className="flex aspect-video items-center justify-center text-sm text-on-surface-variant">Clipe da câmera do salão (demonstração sem vídeo)</Card>
          )}

          <Secao titulo="O que foi registrado x o que foi visto" descricao="Cupom do terminal ao lado do que a câmera e a balança apontaram. Em destaque, o que não bate.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Lista titulo="Registrado no cupom" itens={o.registrado} outros={o.visto} destaque="falta" />
              <Lista titulo="Visto pela câmera / balança" itens={o.visto} outros={o.registrado} destaque="sobra" />
            </div>
            <p className="mt-4 text-sm text-on-surface">{o.resumo}</p>
          </Secao>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-on-surface-variant">Valor em risco</p>
                <p className="text-2xl font-semibold tabular-nums text-on-surface">{brl(o.valor)}</p>
              </div>
              <div>
                <p className="text-xs text-on-surface-variant">Recuperado</p>
                <p className="text-2xl font-semibold tabular-nums text-primary">{brl(o.recuperado)}</p>
              </div>
              <div>
                <p className="mb-1 text-xs text-on-surface-variant">Risco</p>
                <SeloRisco risco={o.risco} />
              </div>
              <div>
                <p className="mb-1 text-xs text-on-surface-variant">Ação tomada</p>
                <p className="text-sm text-on-surface">
                  <NomeAcao o={o} />
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-on-surface-variant">{acao.descricao}</p>
          </Card>

          <Secao titulo="Linha do tempo">
            <ol className="space-y-2.5">
              {o.linhaDoTempo.map((ev, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <span className="w-12 shrink-0 text-xs tabular-nums text-on-surface-variant">+{ev.seg}s</span>
                  <span className="w-16 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">{FONTE[ev.fonte]}</span>
                  <span className="min-w-0 text-on-surface">{ev.texto}</span>
                </li>
              ))}
            </ol>
          </Secao>

          <Decisao status={o.status} />

          <Secao titulo="Como abordar" descricao="Orientação para o fiscal (padrão do protótipo).">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-on-surface">
              <li>Chegue para ajudar, não para acusar: &quot;Posso te ajudar a finalizar? O sistema pediu para conferir um item.&quot;</li>
              <li>Fale baixo, no próprio terminal. Nunca exponha o cliente na frente de outros.</li>
              <li>Mostre o item na tela; se o cliente registrar, a ocorrência fecha como erro sem intenção.</li>
              <li>Não revise bolsa nem retenha ninguém. Se houver recusa, registre e acione a segurança/gerência.</li>
            </ul>
            <Aviso className="mt-4">{info.explicacao}</Aviso>
          </Secao>
        </div>
      </div>
    </div>
  );
}
