import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Secao } from '@/components/bonanza/Comum';
import { RetornoFiscal } from '@/components/bonanza/RetornoFiscal';
import { ReplayDemarcado } from '@/components/bonanza/Demarcacao';
import { urlDemarcacaoCamera } from '@/lib/bonanza/demarcacao';
import { lerCompra, pasta, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, PAPEL_CAMERA, STATUS, brl, horario, mmss, segundos } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

export default async function DivergenciaPage({ params }: { params: Promise<{ compra: string; id: string }> }) {
  const { compra: cid, id } = await params;
  const c = await lerCompra(cid);
  const d = c?.divergencias.find((x) => x.id === id);
  if (!c || !d) notFound();
  const dir = pasta(cid);
  const recortes = (d.detalhes.recortes_ia as string[] | undefined) ?? [];
  const perto = c.cupom.filter((l) => Math.abs(l.t - d.t) <= 12);
  const valor = valorDivergencia(c, d);
  const registrado = typeof d.detalhes.registrado === 'string' ? d.detalhes.registrado : '';
  const parecidoRegistrado = typeof d.detalhes.parecido_registrado === 'number' ? Math.round(d.detalhes.parecido_registrado * 100) : null;
  const parecidoVisto = typeof d.detalhes.parecido_visto === 'number' ? Math.round(d.detalhes.parecido_visto * 100) : null;

  const cam = c.cameras.find((x) => x.papel === d.camera);
  const operador = c.compra.tipo === 'operador';
  const passos: { t: number; titulo: string; texto: string; tom: 'neutro' | 'alerta' | 'ok' | 'erro' }[] = operador
    ? [
        { t: d.t, titulo: 'A câmera do caixa viu', texto: 'O produto passou pelo leitor nas mãos do operador e o PDV não registrou nada nesse momento.', tom: 'alerta' },
        { t: d.t_fiscal ?? d.t_tela, titulo: 'Fiscal recebe o alerta na hora', texto: 'Sem aviso na tela do caixa (o operador não é avisado). O fiscal recebe o vídeo de 10 s, o produto e o caixa, e confere a sacola antes de o cliente sair.', tom: 'erro' },
      ]
    : [
        { t: d.t, titulo: 'A câmera viu', texto: DIV[d.tipo].explicacao, tom: 'alerta' },
        { t: d.t_tela, titulo: 'Aviso na tela do cliente', texto: `“${DIV[d.tipo].tela}”`, tom: 'alerta' },
      ];
  if (operador) {
    if (d.t_resolucao !== null) passos.push({ t: d.t_resolucao, titulo: 'Fiscal corrigiu na tela do caixa', texto: `Registrou ${d.bip_resolucao ?? 'o produto'} no PDV. O alerta fechou e o valor entrou no cupom.`, tom: 'ok' });
  } else if (d.t_resolucao !== null) passos.push({ t: d.t_resolucao, titulo: 'Cliente corrigiu sozinho', texto: `Registrou ${d.bip_resolucao ?? 'o produto'}. O alerta fechou sem ninguém abordar.`, tom: 'ok' });
  if (!operador && d.t_fiscal !== null) {
    passos.push({ t: c.compra.pagamento_t, titulo: 'Cliente tocou em Pagar sem corrigir', texto: 'O pagamento aguarda o atendente.', tom: 'erro' });
    passos.push({ t: d.t_fiscal, titulo: 'Fiscal recebe o alerta no celular', texto: 'Com o vídeo de 10 s e o produto que faltou.', tom: 'erro' });
  }

  return (
    <div>
      <TituloPagina titulo={DIV[d.tipo].curto} voltar={{ href: operador ? '/alertas-operador' : '/alertas', rotulo: operador ? 'Alertas do operador' : 'Divergências' }} descricao={`${c.compra.nome} · ${operador ? (c.cameras.find((x) => x.papel === d.camera)?.nome ?? 'Câmera do caixa') : PAPEL_CAMERA[d.camera]} · às ${horario(c.compra.nome, d.t)} · ${operador ? 'caixa com operador' : 'autoatendimento'}`}>
        {d.irregularidade && <span className="rounded-sm bg-[#ff4136] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">{d.irregularidade.texto}</span>}
        <Badge variant={STATUS[d.status].variante}>{STATUS[d.status].nome}</Badge>
      </TituloPagina>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr] [&>*]:min-w-0">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden p-0">
            {cam && typeof d.clipe_ini === 'number' ? (
              <ReplayDemarcado clipe={`${dir}/clipes/${d.clipe}`} demarcacao={urlDemarcacaoCamera(cam.video)} deslocamento={d.clipe_ini} destaque={d.id} largura={cam.largura} altura={cam.altura} />
            ) : (
              <video src={`${dir}/clipes/${d.clipe}`} controls autoPlay muted loop playsInline className="mx-auto max-h-[70vh] w-full bg-black object-contain" />
            )}
          </Card>

          <Secao titulo="Visto x registrado">
            <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Câmera</p>
                <div className="rounded border border-outline-variant bg-surface-container-lowest p-3 text-sm">
                  {d.tipo === 'ITENS_JUNTOS' && <p><b>{String(d.detalhes.vistos)} produtos</b> passando juntos sobre o leitor</p>}
                  {d.tipo === 'ITEM_SEM_BIP' && <p><b>1 produto</b> passou sobre o leitor{d.produto_visto ? `: ${d.produto_visto}` : ''}</p>}
                  {d.tipo === 'ITEM_FORA_DO_FLUXO' && <p>Produto parado ao lado do leitor por <b>{segundos(Number(d.detalhes.parado_s))}</b></p>}
                  {d.tipo === 'ITEM_NO_CESTO' && <p>Quando o cliente tocou em Pagar, a IA de imagem viu no cesto: <b>{String(d.detalhes.visto_pela_ia || 'produto')}</b></p>}
                  {d.tipo === 'PRODUTO_DIFERENTE' && <p>A câmera viu <b>{d.produto_visto}</b> passando pelo leitor</p>}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Cupom do PDV</p>
                <ul className="rounded border border-outline-variant bg-surface-container-lowest p-3 font-mono text-xs">
                  {perto.length === 0 && <li className="text-on-surface-variant">nenhum registro neste momento</li>}
                  {perto.map((l, i) => (
                    <li key={i} className={cn('flex justify-between gap-2 py-0.5', l.produto === d.bip_resolucao && 'font-semibold text-[var(--color-success)]')}>
                      <span className="truncate">
                        {horario(c.compra.nome, l.t)} {l.qtd % 1 ? `${l.qtd.toFixed(3).replace('.', ',')}kg` : `${l.qtd}×`} {l.produto}
                      </span>
                      <span className="tabular-nums">{brl(l.preco * l.qtd)}</span>
                    </li>
                  ))}
                  {d.tipo === 'ITENS_JUNTOS' && <li className="mt-1 font-semibold text-error">faltou: 1× {d.produto_visto}</li>}
                  {d.tipo === 'ITEM_SEM_BIP' && <li className="mt-1 font-semibold text-error">nenhum bip na passagem das {horario(c.compra.nome, d.t)}</li>}
                  {d.tipo === 'PRODUTO_DIFERENTE' && <li className="mt-1 font-semibold text-error">registrado como: {registrado || 'outro produto'}</li>}
                </ul>
              </div>
            </div>
          </Secao>

          {d.tipo === 'PRODUTO_DIFERENTE' && (
            <Secao titulo="Registrado x visto">
              <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                <div className="rounded border border-outline-variant bg-surface-container-lowest p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Registrado no PDV</p>
                  <p className="mt-1 font-semibold text-on-surface">{registrado || '-'}</p>
                  {parecidoRegistrado !== null && (
                    <p className="mt-1 text-xs text-on-surface-variant">Semelhança com o recorte: <b className="tabular-nums text-on-surface">{parecidoRegistrado}%</b></p>
                  )}
                </div>
                <div className="rounded border border-outline-variant bg-surface-container-lowest p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">A câmera viu</p>
                  <p className="mt-1 font-semibold text-on-surface">{d.produto_visto || '-'}</p>
                  {parecidoVisto !== null && (
                    <p className="mt-1 text-xs text-on-surface-variant">Semelhança com o recorte: <b className="tabular-nums text-on-surface">{parecidoVisto}%</b></p>
                  )}
                </div>
              </div>
            </Secao>
          )}

          {recortes.length > 0 && (
            <Secao titulo="O que a IA de imagem reconheceu">
              <div className="flex flex-wrap items-end gap-3">
                {recortes.map((r) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={r} src={`${dir}/evidencias/${r}`} alt={d.produto_visto} className="h-40 w-auto rounded border border-outline-variant" />
                ))}
              </div>
              <p className="mt-3 text-sm italic text-on-surface">“{d.produto_visto}”</p>
            </Secao>
          )}

          <Secao titulo="Quadro da câmera">
            <div className="flex flex-wrap items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${dir}/evidencias/${d.quadro}`} alt="Câmera no momento em que ficou vermelho" className="max-h-[70vh] min-w-0 max-w-full flex-1 rounded object-contain" />
              {d.recorte_produto && (
                <figure className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`${dir}/evidencias/${d.recorte_produto}`} alt="Produto destacado" className="h-40 w-auto rounded border-2 border-[#ff4136]" />
                  <figcaption className="mt-1 text-xs text-on-surface-variant">Produto destacado</figcaption>
                </figure>
              )}
            </div>
          </Secao>
        </div>

        <div className="min-w-0 space-y-6">
          <Secao titulo="O que aconteceu">
            <ol className="space-y-3">
              {passos.map((p, i) => (
                <li key={i} className="flex gap-3">
                  <span className={cn('mt-1 h-2.5 w-2.5 shrink-0 rounded-full', p.tom === 'ok' ? 'bg-[var(--color-success)]' : p.tom === 'erro' ? 'bg-error' : 'bg-[var(--color-warning)]')} />
                  <div>
                    <p className="text-sm font-semibold text-on-surface">
                      <span className="mr-1.5 font-mono text-xs text-on-surface-variant">{horario(c.compra.nome, p.t)}</span>
                      {p.titulo}
                    </p>
                    <p className="text-xs text-on-surface-variant">{p.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-4 border-t border-outline-variant pt-3 text-sm">
              {d.status === 'corrigida_pelo_cliente' || d.status === 'corrigida_pelo_fiscal' ? 'Entrou no cupom depois do aviso: ' : 'Fora do cupom: '}
              <b>{brl(valor)}</b>
            </p>
          </Secao>

          {d.status === 'fiscal' && (
            <Secao titulo="Retorno do fiscal">
              <RetornoFiscal id={`${cid}-${d.id}`} />
              <Link href={`/fiscal?alerta=${cid}-${d.id}`} target="_blank" rel="noopener" className="mt-3 inline-block text-xs font-semibold text-primary hover:underline">
                Ver como chega no celular →
              </Link>
            </Secao>
          )}

          <Link href={operador ? `/caixa-ao-vivo?caixa=${cid}` : `/ao-vivo?compra=${cid}`} className="hud block rounded border border-outline-variant bg-surface p-4 text-sm font-semibold text-primary transition-colors hover:bg-surface-container-low">
            {operador ? 'Ver a venda inteira no caixa ao vivo →' : 'Ver a compra inteira no terminal ao vivo →'}
          </Link>
        </div>
      </div>
    </div>
  );
}
