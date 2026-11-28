import Link from 'next/link';
import { StatCard } from '@/components/ui/StatCard';
import { GraficoBarras } from '@/components/shopping/Graficos';
import { TituloPagina, Secao, Tabela, SeloExemplo, SeloStatus, SeloRisco, NomeTipo, NomeAcao, FiltroLojaPeriodo, lerFiltro, Aviso } from '@/components/bonanza/Comum';
import { agora, brl, dataCurta, hora, loja, movimentoDia, num, ocorrencias, resumir, somarDias, terminal, TIPOS, LOJAS, type TipoOcorrencia } from '@/lib/bonanza/dados';

export const dynamic = 'force-dynamic';

export default async function VisaoGeral({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const hoje = agora();
  const f = lerFiltro(await searchParams, hoje.data, somarDias);
  const lista = ocorrencias(f.inicio, f.fim, f.lojaId);
  const r = resumir(lista);

  // Base de comparação: cupons do autoatendimento no período.
  let cuponsSco = 0;
  for (let d = f.inicio; d <= f.fim; d = somarDias(d, 1)) for (const l of LOJAS) if (!f.lojaId || l.id === f.lojaId) cuponsSco += movimentoDia(d, l.id).cuponsSco;
  const sco = lista.filter((o) => TIPOS[o.tipo].area === 'autoatendimento');
  const taxaSco = cuponsSco ? (sco.length / cuponsSco) * 100 : 0;

  const abertas = lista.filter((o) => o.status === 'nova' || o.status === 'em_analise').slice(0, 8);

  // Por tipo (valor em risco)
  const porTipo = new Map<TipoOcorrencia, { n: number; valor: number }>();
  for (const o of lista) {
    const v = porTipo.get(o.tipo) ?? { n: 0, valor: 0 };
    v.n++;
    v.valor += o.valor;
    porTipo.set(o.tipo, v);
  }
  const tipos = [...porTipo.entries()].sort((a, b) => b[1].valor - a[1].valor);

  // Por hora
  const porHora = Array.from({ length: 16 }, (_, i) => ({ hora: i + 7, autoatendimento: 0, caixa: 0, loja: 0 }));
  for (const o of lista) {
    const h = Number(o.quando.slice(11, 13));
    const linha = porHora.find((x) => x.hora === h);
    if (linha) linha[TIPOS[o.tipo].area]++;
  }

  const periodoTexto = f.periodo === 'hoje' ? 'hoje' : `nos últimos ${f.dias} dias`;

  return (
    <div>
      <TituloPagina titulo="Visão geral" descricao={`O que as câmeras, os caixas e as balanças apontaram ${periodoTexto}, quanto já foi recuperado na hora e o que ainda precisa de alguém.`}>
        <SeloExemplo />
      </TituloPagina>

      <Link href="/gravacoes" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded border border-primary/30 bg-primary-container px-5 py-4 transition-shadow hover:shadow-[var(--sombra-hover)]">
        <span>
          <span className="block text-sm font-bold text-on-primary-container">Gravações com alerta</span>
          <span className="block text-xs text-on-surface-variant">Duas latas com um bip só, garrafa deixada ao lado do leitor, item esquecido no cesto, balança e corredor: o vídeo de cada alerta com o que a IA marcou.</span>
        </span>
        <span className="rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary">Ver gravações →</span>
      </Link>

      <div className="mb-6">
        <FiltroLojaPeriodo base="/fases/resumo-autoatendimento" lojaId={f.lojaId} periodo={f.periodo} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Valor em risco detectado" value={brl(r.emRisco)} hint={`${num(r.ocorrencias)} ocorrências ${periodoTexto}`} />
        <StatCard label="Recuperado na hora" value={brl(r.recuperado)} tone="primary" hint={`${num(r.emRisco ? (r.recuperado / r.emRisco) * 100 : 0, 0)}% do valor em risco`} />
        <StatCard label="Corrigidas pelo próprio cliente" value={`${num(r.taxaAutocorrecao, 0)}%`} hint="dos avisos na tela, sem precisar de fiscal" />
        <StatCard label="Precisam de alguém" value={num(r.abertas)} tone={r.abertas ? 'error' : 'neutral'} hint="novas ou em análise" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Secao
          titulo="Precisa da sua atenção"
          descricao="Ocorrências abertas, das mais recentes. Clique para ver vídeo e cupom lado a lado."
          acao={
            <Link href="/ocorrencias" className="text-xs font-semibold text-primary hover:underline">
              Ver todas
            </Link>
          }
        >
          {abertas.length ? (
            <ul className="divide-y divide-outline-variant/60">
              {abertas.map((o) => (
                <li key={o.id}>
                  <Link href={`/ocorrencias/${o.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm px-2 py-2.5 hover:bg-surface-container-low">
                    <span className="w-12 text-xs tabular-nums text-on-surface-variant">{f.periodo === 'hoje' ? hora(o.quando) : dataCurta(o.quando)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-on-surface">
                        <NomeTipo tipo={o.tipo} />
                      </span>
                      <span className="block truncate text-xs text-on-surface-variant">
                        {loja(o.lojaId).nome} · {terminal(o.terminalId)?.nome ?? 'Salão'} · {o.resumo}
                      </span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-on-surface">{brl(o.valor)}</span>
                    <SeloStatus status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-on-surface-variant">Nada aberto agora.</p>
          )}
        </Secao>

        <Secao titulo="Autoatendimento" descricao="Quanto das compras teve algum alerta.">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-on-surface-variant">Compras no autoatendimento</p>
              <p className="text-2xl font-semibold tabular-nums text-on-surface">{num(cuponsSco)}</p>
            </div>
            <div>
              <p className="text-xs text-on-surface-variant">Com alerta</p>
              <p className="text-2xl font-semibold tabular-nums text-on-surface">{num(taxaSco, 1)}%</p>
              <p className="text-[11px] text-on-surface-variant">{num(sco.length)} compras</p>
            </div>
          </div>
          <div className="mt-5 space-y-2">
            {(['aviso_na_tela', 'fiscal_chamado', 'pagamento_retido'] as const).map((a) => {
              const n = sco.filter((o) => o.acao === a).length;
              const pct = sco.length ? (n / sco.length) * 100 : 0;
              const nome = { aviso_na_tela: 'Resolvido com aviso na tela', fiscal_chamado: 'Fiscal chamado', pagamento_retido: 'Pagamento aguardou fiscal' }[a];
              return (
                <div key={a}>
                  <div className="flex justify-between text-xs">
                    <span className="text-on-surface">{nome}</span>
                    <span className="tabular-nums text-on-surface-variant">
                      {num(n)} · {num(pct, 0)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-surface-container">
                    <div className="h-1.5 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <Aviso className="mt-5">
            A maior parte é resolvida sem ninguém ser abordado: a tela pede para conferir o item com a imagem do momento. O fiscal só vai quando o valor ou a repetição justificam.
          </Aviso>
        </Secao>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Secao titulo="Onde está a perda" descricao="Valor em risco por tipo de ocorrência.">
          <Tabela
            cabecalho={['Tipo', 'Ocorrências', 'Valor em risco']}
            alinharDireita={[1, 2]}
            linhas={tipos.map(([t, v]) => [<NomeTipo key={t} tipo={t} />, num(v.n), brl(v.valor)])}
          />
        </Secao>
        <Secao titulo="Por horário" descricao="Ocorrências por hora, separadas por área.">
          <GraficoBarras
            dados={porHora}
            x="hora"
            formatoX="hora"
            series={[
              { chave: 'autoatendimento', nome: 'Autoatendimento', cor: 1 },
              { chave: 'caixa', nome: 'Caixas', cor: 2 },
              { chave: 'loja', nome: 'Salão', cor: 3 },
            ]}
          />
        </Secao>
      </div>

      <Secao className="mt-6" titulo="Últimas ocorrências" descricao="Tudo que o sistema registrou, inclusive o que já foi resolvido.">
        <Tabela
          cabecalho={['Quando', 'Loja', 'Onde', 'Tipo', 'Valor', 'Risco', 'Ação', 'Situação']}
          alinharDireita={[4]}
          linhas={lista.slice(0, 12).map((o) => [
            <Link key="q" href={`/ocorrencias/${o.id}`} className="tabular-nums text-primary hover:underline">
              {dataCurta(o.quando)} {hora(o.quando)}
            </Link>,
            loja(o.lojaId).nome,
            terminal(o.terminalId)?.nome ?? 'Salão',
            <NomeTipo key="t" tipo={o.tipo} />,
            brl(o.valor),
            <SeloRisco key="r" risco={o.risco} />,
            <NomeAcao key="a" o={o} />,
            <SeloStatus key="s" status={o.status} />,
          ])}
        />
      </Secao>
    </div>
  );
}
