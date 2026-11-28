import Link from 'next/link';
import { cn } from '@/lib/cn';
import { TituloPagina, Secao, Tabela, SeloExemplo, SeloStatus, SeloRisco, NomeTipo, NomeAcao, FiltroLojaPeriodo, lerFiltro } from '@/components/bonanza/Comum';
import { agora, brl, dataCurta, hora, loja, ocorrencias, resumir, somarDias, terminal, operador, TIPOS, type Area } from '@/lib/bonanza/dados';

export const dynamic = 'force-dynamic';

const AREAS: { id: Area | 'todas'; nome: string }[] = [
  { id: 'todas', nome: 'Todas as áreas' },
  { id: 'autoatendimento', nome: 'Autoatendimento' },
  { id: 'caixa', nome: 'Caixas' },
  { id: 'loja', nome: 'Salão' },
];

const SITUACOES = [
  { id: 'abertas', nome: 'Abertas' },
  { id: 'todas', nome: 'Todas' },
  { id: 'confirmadas', nome: 'Perdas confirmadas' },
  { id: 'resolvidas', nome: 'Resolvidas na hora' },
];

export default async function OcorrenciasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const hoje = agora();
  const f = lerFiltro(sp, hoje.data, somarDias);
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const area = (AREAS.find((a) => a.id === um(sp.area))?.id ?? 'todas') as Area | 'todas';
  const sit = SITUACOES.find((s) => s.id === um(sp.situacao))?.id ?? 'todas';

  let lista = ocorrencias(f.inicio, f.fim, f.lojaId);
  if (area !== 'todas') lista = lista.filter((o) => TIPOS[o.tipo].area === area);
  if (sit === 'abertas') lista = lista.filter((o) => o.status === 'nova' || o.status === 'em_analise');
  if (sit === 'confirmadas') lista = lista.filter((o) => o.status === 'confirmada');
  if (sit === 'resolvidas') lista = lista.filter((o) => o.status === 'autocorrigida' || o.status === 'erro_do_cliente');
  const r = resumir(lista);

  const link = (mud: Record<string, string>) => {
    const q = new URLSearchParams();
    if (f.lojaId) q.set('loja', f.lojaId);
    if (f.periodo !== 'hoje') q.set('periodo', f.periodo);
    if (area !== 'todas') q.set('area', area);
    if (sit !== 'todas') q.set('situacao', sit);
    for (const [k, v] of Object.entries(mud)) {
      if (v === 'todas') q.delete(k);
      else q.set(k, v);
    }
    const s = q.toString();
    return s ? `/ocorrencias?${s}` : '/ocorrencias';
  };
  const botao = (ativo: boolean) => cn('rounded-sm px-3 py-1.5 text-xs font-medium', ativo ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low');

  return (
    <div>
      <TituloPagina titulo="Ocorrências" descricao="Cada divergência entre o que as câmeras viram e o que foi registrado, com vídeo, cupom e o que foi feito.">
        <SeloExemplo />
      </TituloPagina>

      <div className="mb-3">
        <FiltroLojaPeriodo base="/ocorrencias" lojaId={f.lojaId} periodo={f.periodo} />
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
          {AREAS.map((a) => (
            <Link key={a.id} href={link({ area: a.id })} className={botao(area === a.id)}>
              {a.nome}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
          {SITUACOES.map((s) => (
            <Link key={s.id} href={link({ situacao: s.id })} className={botao(sit === s.id)}>
              {s.nome}
            </Link>
          ))}
        </div>
      </div>

      <Secao titulo={`${lista.length.toLocaleString('pt-BR')} ocorrências`} descricao={`${brl(r.emRisco)} em risco · ${brl(r.recuperado)} recuperados na hora`}>
        <Tabela
          cabecalho={['Quando', 'Loja', 'Onde', 'Tipo', 'Resumo', 'Valor', 'Risco', 'Ação', 'Situação']}
          alinharDireita={[5]}
          linhas={lista.slice(0, 150).map((o) => [
            <Link key="q" href={`/ocorrencias/${o.id}`} className="whitespace-nowrap tabular-nums text-primary hover:underline">
              {dataCurta(o.quando)} {hora(o.quando)}
            </Link>,
            loja(o.lojaId).nome,
            <span key="o" className="whitespace-nowrap">
              {terminal(o.terminalId)?.nome ?? 'Salão'}
              {o.operadorId && <span className="block text-[11px] text-on-surface-variant">{operador(o.operadorId)?.nome}</span>}
            </span>,
            <span key="t" className="whitespace-nowrap">
              <NomeTipo tipo={o.tipo} />
            </span>,
            <span key="r" className="line-clamp-2 min-w-[16rem] text-xs text-on-surface-variant">
              {o.resumo}
            </span>,
            <span key="v" className="whitespace-nowrap">
              {brl(o.valor)}
            </span>,
            <SeloRisco key="ri" risco={o.risco} />,
            <span key="a" className="whitespace-nowrap">
              <NomeAcao o={o} />
            </span>,
            <SeloStatus key="s" status={o.status} />,
          ])}
        />
        {lista.length > 150 && <p className="mt-3 text-xs text-on-surface-variant">Mostrando as 150 mais recentes.</p>}
        {lista.length === 0 && <p className="py-6 text-center text-sm text-on-surface-variant">Nenhuma ocorrência com esses filtros.</p>}
      </Secao>
    </div>
  );
}
