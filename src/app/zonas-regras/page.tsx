import { notFound } from 'next/navigation';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { lerCompra, lerRegras, pasta, type TipoDiv } from '@/lib/bonanza/autoatendimento';
import { DIV } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

const COR_ZONA: Record<string, string> = { leitor: '#5FD3FF', sacola: '#a3e635', cesto: '#a3e635', fora_do_fluxo: '#f59e0b' };
const NOME_ZONA: Record<string, string> = { leitor: 'Leitor', sacola: 'Sacolas', cesto: 'Cesto', fora_do_fluxo: 'Balcão ao lado' };
const PARA_QUE: Record<string, string> = {
  cesto: 'Vê o cesto e o balcão ao lado do leitor: produto esquecido no cesto e produto deixado de lado.',
  leitor: 'Vê o vidro do leitor de perto: cada passagem, quantos produtos de uma vez, mão tampando o código.',
  sacola: 'Vê leitor e sacolas de cima: confirma as passagens e conta o que vai para a sacola.',
};

export default async function Regras() {
  const [c, regras] = await Promise.all([lerCompra('compra-1'), lerRegras()]);
  if (!c || !regras) notFound();
  const aj = regras.ajustes;
  const tipos = Object.keys(regras.divergencias) as TipoDiv[];

  return (
    <div>
      <TituloPagina titulo="Câmeras e regras" descricao="Três câmeras em cima de cada terminal e cinco regras para os cenários de fraude no autoatendimento. Os limites ficam num arquivo de configuração e são calibrados no piloto." />

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        {c.cameras.map((cam) => (
          <Secao key={cam.papel} titulo={cam.nome} descricao={PARA_QUE[cam.papel]}>
            <div className="relative mx-auto overflow-hidden rounded" style={{ aspectRatio: cam.largura / cam.altura, maxHeight: 320 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${pasta('compra-1')}/camera-${cam.papel}.jpg`} alt={cam.nome} className="absolute inset-0 h-full w-full object-cover" />
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
                {cam.zonas.map((z) => (
                  <polygon key={z.id} points={z.poli.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')} fill={`${COR_ZONA[z.id]}33`} stroke={COR_ZONA[z.id]} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
              {cam.zonas.map((z) => (
                <span key={z.id} className="absolute rounded-sm bg-black/60 px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider" style={{ left: `calc(${Math.min(...z.poli.map((p) => p[0])) * 100}% + 4px)`, top: `calc(${Math.min(...z.poli.map((p) => p[1])) * 100}% + 4px)`, color: COR_ZONA[z.id] }}>
                  {NOME_ZONA[z.id]}
                </span>
              ))}
            </div>
          </Secao>
        ))}
      </div>

      <Secao titulo="Regras" className="mb-6" descricao="Cada uma compara o que a câmera viu com o que o PDV registrou.">
        <Tabela
          cabecalho={['Divergência', 'Cenário da Intel', 'Quando dispara', 'Aviso na tela', 'Fecha sozinha quando']}
          linhas={tipos.map((t) => {
            const r = regras.divergencias[t];
            return [
              <span key="n" className="font-semibold">{DIV[t].curto}</span>,
              <span key="i" className="text-xs">{r.cenario_intel}</span>,
              <span key="g" className="text-xs">
                {r.gatilho}
                {r.limite_s ? ` (mais de ${r.limite_s} s)` : ''}
              </span>,
              <span key="tl" className="text-xs italic">“{r.tela}”</span>,
              <span key="r" className="text-xs">{r.resolve_quando}</span>,
            ];
          })}
        />
      </Secao>

      <Secao titulo="Limites" className="mb-6">
        <dl className="grid max-w-xl grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
          {aj.concordancia_cameras_s !== undefined && (
            <>
              <dt className="text-on-surface-variant">As duas câmeras precisam ver a passagem com diferença de até</dt>
              <dd className="text-right tabular-nums">{String(aj.concordancia_cameras_s).replace('.', ',')} s</dd>
            </>
          )}
          <dt className="text-on-surface-variant">Bip vale para a passagem de</dt>
          <dd className="text-right tabular-nums">
            {String(aj.bip_antes_s).replace('.', ',')} s antes a {String(aj.bip_depois_s).replace('.', ',')} s depois
          </dd>
          <dt className="text-on-surface-variant">Prazo para corrigir um aviso que surge depois do Pagar</dt>
          <dd className="text-right tabular-nums">{aj.prazo_correcao_s} s</dd>
          {aj.conferencia_margem !== undefined && (
            <>
              <dt className="text-on-surface-variant">Produto diferente: outro item do catálogo precisa parecer mais com o que passou do que o registrado, por pelo menos</dt>
              <dd className="text-right tabular-nums">{Math.round(Number(aj.conferencia_margem) * 100)} pontos</dd>
            </>
          )}
          <dt className="text-on-surface-variant">Avisos que surgem antes do Pagar vão ao fiscal</dt>
          <dd className="text-right">quando o cliente toca em Pagar</dd>
        </dl>
      </Secao>

      <Aviso>Fonte: arquivo <code>regras.yaml</code> do motor. O ciclo aviso na tela → fiscal é o da Everseen; os cinco cenários cobrem os casos encenados pela Intel no projeto aberto intel-retail/loss-prevention e a troca de produto na balança.</Aviso>
    </div>
  );
}
