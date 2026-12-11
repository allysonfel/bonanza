'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import type { Desfecho, ItemHistorico, Modulo } from '@/lib/bonanza/historico';
import { baixarRelatorioPdf } from '@/lib/bonanza/pdf';
import { ReplayDemarcado } from '@/components/bonanza/Demarcacao';
import { usePresenca } from '@/lib/usePresenca';

type Periodo = 'hoje' | 'ontem' | '7' | '30' | 'personalizado';
type FiltroModulo = Modulo | 'todos';
type FiltroResultado = Desfecho | 'todos';

const PERIODOS: { id: Periodo; nome: string }[] = [
  { id: 'hoje', nome: 'Hoje' },
  { id: 'ontem', nome: 'Ontem' },
  { id: '7', nome: '7 dias' },
  { id: '30', nome: '30 dias' },
  { id: 'personalizado', nome: 'Escolher datas' },
];

const MODULOS: { id: FiltroModulo; nome: string }[] = [
  { id: 'todos', nome: 'Todos' },
  { id: 'autoatendimento', nome: 'Autoatendimento' },
  { id: 'operador', nome: 'Caixa com operador' },
  { id: 'epi', nome: 'EPI' },
];

const DESFECHO: Record<Desfecho, { nome: string; variante: 'success' | 'error' | 'warning' | 'neutral' }> = {
  corrigido_tela: { nome: 'Cliente corrigiu na tela', variante: 'success' },
  registrou: { nome: 'Fiscal: produto registrado', variante: 'success' },
  touca: { nome: 'Colocou a touca', variante: 'success' },
  recusou: { nome: 'Cliente recusou', variante: 'error' },
  falso: { nome: 'Falso alarme', variante: 'neutral' },
  com_fiscal: { nome: 'Fiscal avisado', variante: 'warning' },
};

const NOME_MODULO: Record<Modulo, string> = { autoatendimento: 'Autoatendimento', operador: 'Caixa com operador', epi: 'EPI' };

const RETORNO_PARA_DESFECHO: Record<string, Desfecho> = { abordou: 'registrou', furto: 'recusou', falso: 'falso' };

const POR_PAGINA = 60;
const INPUT = 'rounded-sm border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface';
const ROTULO = 'mb-1 block text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function diaAntes(data: string, n: number) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function nomeDia(data: string, hoje: string) {
  const d = new Date(`${data}T12:00:00Z`);
  const texto = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);
  const rotulo = data === hoje ? 'Hoje' : data === diaAntes(hoje, 1) ? 'Ontem' : null;
  const base = texto.charAt(0).toUpperCase() + texto.slice(1);
  return rotulo ? `${rotulo} · ${base}` : base;
}

const dataBR = (data: string) => data.split('-').reverse().join('/');

function Abas<T extends string>({ opcoes, valor, aoMudar, rotulo }: { opcoes: { id: T; nome: string }[]; valor: T; aoMudar: (v: T) => void; rotulo: string }) {
  return (
    <div>
      <p className={ROTULO}>{rotulo}</p>
      <div className="flex max-w-full gap-1 overflow-x-auto rounded border border-outline-variant bg-surface p-1 [scrollbar-width:none]" role="group" aria-label={rotulo}>
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === valor}
            onClick={() => aoMudar(o.id)}
            className={cn('shrink-0 whitespace-nowrap rounded-sm px-3 py-1.5 text-xs font-medium transition-colors', o.id === valor ? 'bg-primary-container text-primary shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'text-on-surface-variant hover:bg-surface-container-low')}
          >
            {o.nome}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Historico({ hoje, itens, moduloInicial }: { hoje: string; itens: ItemHistorico[]; moduloInicial: FiltroModulo }) {
  const minimo = itens.reduce((m, i) => (i.data < m ? i.data : m), hoje);
  const [periodo, setPeriodo] = useState<Periodo>('7');
  const [de, setDe] = useState(diaAntes(hoje, 6));
  const [ate, setAte] = useState(hoje);
  const [modulo, setModulo] = useState<FiltroModulo>(moduloInicial);
  const [resultado, setResultado] = useState<FiltroResultado>('todos');
  const [busca, setBusca] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [aberto, setAberto] = useState<ItemHistorico | null>(null);
  const [retornos, setRetornos] = useState<Record<string, Desfecho>>({});

  // Alertas de hoje que foram para o fiscal: o desfecho é o que ele marcou no app.
  useEffect(() => {
    const r: Record<string, Desfecho> = {};
    for (const i of itens) {
      if (!i.retornoChave) continue;
      try {
        const v = localStorage.getItem(`bonanza-retorno-${i.retornoChave}`);
        if (v && RETORNO_PARA_DESFECHO[v]) r[i.id] = RETORNO_PARA_DESFECHO[v];
      } catch {
        /* sem armazenamento */
      }
    }
    setRetornos(r);
  }, [itens]);

  useEffect(() => setLimite(POR_PAGINA), [periodo, de, ate, modulo, resultado, busca]);

  const intervalo = useMemo((): [string, string] => {
    if (periodo === 'hoje') return [hoje, hoje];
    if (periodo === 'ontem') return [diaAntes(hoje, 1), diaAntes(hoje, 1)];
    if (periodo === '7') return [diaAntes(hoje, 6), hoje];
    if (periodo === '30') return [diaAntes(hoje, 29), hoje];
    return de <= ate ? [de, ate] : [ate, de];
  }, [periodo, de, ate, hoje]);

  const comDesfecho = useMemo(() => itens.map((i) => (retornos[i.id] ? { ...i, desfecho: retornos[i.id] } : i)), [itens, retornos]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return comDesfecho.filter(
      (i) =>
        i.data >= intervalo[0] &&
        i.data <= intervalo[1] &&
        (modulo === 'todos' || i.modulo === modulo) &&
        (resultado === 'todos' || i.desfecho === resultado) &&
        (!termo || `${i.tipo} ${i.onde} ${i.produto}`.toLowerCase().includes(termo)),
    );
  }, [comDesfecho, intervalo, modulo, resultado, busca]);

  const resumo = useMemo(() => {
    const protegido = filtrados.filter((i) => i.desfecho === 'corrigido_tela' || i.desfecho === 'registrou').reduce((s, i) => s + i.valor, 0);
    const naTela = filtrados.filter((i) => i.desfecho === 'corrigido_tela').length;
    const falsos = filtrados.filter((i) => i.desfecho === 'falso').length;
    const dias = new Set(filtrados.map((i) => i.data)).size;
    return { protegido, naTela, falsos, dias };
  }, [filtrados]);

  const pct = (n: number) => (filtrados.length ? `${Math.round((n / filtrados.length) * 100)}%` : '-');

  const grupos = useMemo(() => {
    const visiveis = filtrados.slice(0, limite);
    const mapa = new Map<string, ItemHistorico[]>();
    for (const i of visiveis) mapa.set(i.data, [...(mapa.get(i.data) ?? []), i]);
    const totalDia = new Map<string, number>();
    for (const i of filtrados) totalDia.set(i.data, (totalDia.get(i.data) ?? 0) + 1);
    return [...mapa.entries()].map(([data, lista]) => ({ data, lista, total: totalDia.get(data) ?? lista.length }));
  }, [filtrados, limite]);

  const exportar = () => {
    const linhas = [
      ['Data', 'Hora', 'Módulo', 'Local', 'O que aconteceu', 'Produto', 'Valor', 'Resultado'],
      ...filtrados.map((i) => [dataBR(i.data), i.hora, NOME_MODULO[i.modulo], i.onde, i.tipo, i.produto, i.valor ? i.valor.toFixed(2).replace('.', ',') : '', DESFECHO[i.desfecho].nome]),
    ];
    const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `alertas-bonanza-${intervalo[0]}-a-${intervalo[1]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportarPdf = () => {
    const periodoTexto = intervalo[0] === intervalo[1] ? dataBR(intervalo[0]) : `${dataBR(intervalo[0])} a ${dataBR(intervalo[1])}`;
    const filtros = [
      `Período: ${periodoTexto}`,
      modulo !== 'todos' ? `Área: ${NOME_MODULO[modulo]}` : 'Todas as áreas',
      resultado !== 'todos' ? `Resultado: ${DESFECHO[resultado].nome}` : null,
      busca.trim() ? `Busca: "${busca.trim()}"` : null,
    ].filter(Boolean);

    baixarRelatorioPdf({
      arquivo: `relatorio-alertas-bonanza-${intervalo[0]}-a-${intervalo[1]}.pdf`,
      titulo: 'Relatório de alertas',
      subtitulo: filtros.join(' · '),
      resumo: [
        { rotulo: 'Alertas', valor: String(filtrados.length), detalhe: periodoTexto },
        { rotulo: 'Perda evitada', valor: brl(resumo.protegido), detalhe: 'entrou no cupom' },
        { rotulo: 'Corrigidos na tela', valor: pct(resumo.naTela), detalhe: `${resumo.naTela} sem o fiscal` },
        { rotulo: 'Falsos alarmes', valor: pct(resumo.falsos), detalhe: 'marcados pelo fiscal' },
      ],
      colunas: [
        { titulo: 'Data', largura: 11 },
        { titulo: 'Hora', largura: 8 },
        { titulo: 'Área', largura: 16 },
        { titulo: 'Local', largura: 17 },
        { titulo: 'Evento / Produto', largura: 22 },
        { titulo: 'Valor', largura: 10, alinhar: 'right' },
        { titulo: 'Resultado', largura: 16 },
      ],
      linhas: filtrados.map((i) => [
        dataBR(i.data),
        i.hora.slice(0, 5),
        NOME_MODULO[i.modulo],
        i.onde,
        i.produto ? `${i.tipo} (${i.produto})` : i.tipo,
        i.valor ? brl(i.valor) : '-',
        DESFECHO[i.desfecho].nome,
      ]),
    });
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-4">
          <Abas rotulo="Período" opcoes={PERIODOS} valor={periodo} aoMudar={setPeriodo} />
          {periodo === 'personalizado' && (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="hist-de" className={ROTULO}>De</label>
                <input id="hist-de" type="date" value={de} min={minimo} max={hoje} onChange={(e) => e.target.value && setDe(e.target.value)} className={INPUT} />
              </div>
              <div>
                <label htmlFor="hist-ate" className={ROTULO}>Até</label>
                <input id="hist-ate" type="date" value={ate} min={minimo} max={hoje} onChange={(e) => e.target.value && setAte(e.target.value)} className={INPUT} />
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <Abas rotulo="Área" opcoes={MODULOS} valor={modulo} aoMudar={setModulo} />
          <div>
            <label htmlFor="hist-resultado" className={ROTULO}>Resultado</label>
            <select id="hist-resultado" value={resultado} onChange={(e) => setResultado(e.target.value as FiltroResultado)} className={INPUT}>
              <option value="todos">Todos</option>
              {(Object.keys(DESFECHO) as Desfecho[]).map((d) => (
                <option key={d} value={d}>{DESFECHO[d].nome}</option>
              ))}
            </select>
          </div>
          <div className="min-w-0 flex-1 sm:max-w-xs">
            <label htmlFor="hist-busca" className={ROTULO}>Buscar</label>
            <input id="hist-busca" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Produto, terminal, caixa ou câmera" className={cn(INPUT, 'w-full')} />
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" onClick={exportar} disabled={!filtrados.length} className="rounded-sm border border-outline-variant px-4 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-low disabled:opacity-40">
              Exportar planilha
            </button>
            <button type="button" onClick={exportarPdf} disabled={!filtrados.length} className="rounded-sm border border-primary bg-primary-container px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-primary transition-colors hover:bg-primary/15 disabled:opacity-40">
              Exportar PDF
            </button>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-on-surface-variant">Alertas</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{filtrados.length}</p>
          <p className="text-xs text-on-surface-variant">
            {intervalo[0] === intervalo[1] ? dataBR(intervalo[0]) : `${dataBR(intervalo[0])} a ${dataBR(intervalo[1])}`}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-on-surface-variant">Perda evitada</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{brl(resumo.protegido)}</p>
          <p className="text-xs text-on-surface-variant">produtos que entraram no cupom</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-on-surface-variant">Corrigidos na tela</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{pct(resumo.naTela)}</p>
          <p className="text-xs text-on-surface-variant">{resumo.naTela} sem precisar do fiscal</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-on-surface-variant">Falsos alarmes</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{pct(resumo.falsos)}</p>
          <p className="text-xs text-on-surface-variant">marcados pelo fiscal</p>
        </Card>
      </div>

      {grupos.length === 0 ? (
        <Card>
          <p className="text-sm text-on-surface-variant">Nenhum alerta com esses filtros.</p>
        </Card>
      ) : (
        <div className="space-y-6">
          {grupos.map((g) => (
            <section key={g.data}>
              <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.08em] text-on-surface">{nomeDia(g.data, hoje)}</h2>
                <span className="text-xs tabular-nums text-on-surface-variant">
                  {g.total} {g.total === 1 ? 'alerta' : 'alertas'}
                </span>
              </div>
              <Card className="divide-y divide-outline-variant/60 p-0">
                {g.lista.map((i) => (
                  <button key={i.id} type="button" onClick={() => setAberto(i)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-surface-container-low/70 sm:gap-4 sm:px-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i.foto} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-sm bg-black object-cover" />
                    <span className="w-16 shrink-0 font-mono text-xs tabular-nums text-on-surface-variant">{i.hora}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-on-surface">{i.tipo}</span>
                      <span className="block truncate text-xs text-on-surface-variant">
                        {i.onde}
                        {i.produto && ` · ${i.produto}`}
                      </span>
                    </span>
                    <span className="hidden w-24 shrink-0 text-right text-sm tabular-nums text-on-surface sm:block">{i.valor ? brl(i.valor) : ''}</span>
                    <span className="hidden w-52 shrink-0 justify-end md:flex">
                      <Badge variant={DESFECHO[i.desfecho].variante}>{DESFECHO[i.desfecho].nome}</Badge>
                    </span>
                    <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full md:hidden', { success: 'bg-[var(--color-success)]', error: 'bg-error', warning: 'bg-[var(--color-warning)]', neutral: 'bg-on-surface-variant' }[DESFECHO[i.desfecho].variante])} aria-label={DESFECHO[i.desfecho].nome} />
                  </button>
                ))}
              </Card>
            </section>
          ))}
          {filtrados.length > limite && (
            <div className="text-center">
              <button type="button" onClick={() => setLimite((l) => l + POR_PAGINA)} className="rounded-sm border border-outline-variant px-5 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface hover:bg-surface-container-low">
                Mostrar mais ({filtrados.length - limite})
              </button>
            </div>
          )}
        </div>
      )}

      <Detalhe item={aberto} hoje={hoje} aoFechar={() => setAberto(null)} />
    </div>
  );
}

function Detalhe({ item, hoje, aoFechar }: { item: ItemHistorico | null; hoje: string; aoFechar: () => void }) {
  const [ultimo, setUltimo] = useState<ItemHistorico | null>(item);
  const { montado, visivel } = usePresenca(Boolean(item), 220);

  useEffect(() => {
    if (item) setUltimo(item);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [item, aoFechar]);

  if (!montado || !ultimo) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-[2px] transition-opacity duration-200 ease-out motion-reduce:transition-none sm:items-center sm:p-6',
        visivel ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
      onClick={aoFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ultimo.tipo}
        className={cn(
          'hud max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t border border-outline-variant bg-surface transition-all duration-200 ease-out motion-reduce:transition-none sm:rounded',
          visivel ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-4 opacity-0 sm:translate-y-2 sm:scale-[0.97]',
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-outline-variant p-4">
          <div className="min-w-0">
            <p className="text-xs text-on-surface-variant">
              {nomeDia(ultimo.data, hoje)} · <span className="font-mono tabular-nums">{ultimo.hora}</span>
            </p>
            <h2 className="mt-0.5 text-[17px] font-semibold text-on-surface">{ultimo.tipo}</h2>
          </div>
          <button type="button" onClick={aoFechar} className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface" aria-label="Fechar">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {ultimo.demarcacao ? (
          <div key={ultimo.id} className="flex aspect-video w-full items-center justify-center bg-black" style={{ containerType: 'size' }}>
            <ReplayDemarcado clipe={ultimo.video} poster={ultimo.foto} demarcacao={ultimo.demarcacao.src} deslocamento={ultimo.demarcacao.ini} destaque={ultimo.demarcacao.id} largura={ultimo.demarcacao.largura} altura={ultimo.demarcacao.altura} alturaMax="100cqh" />
          </div>
        ) : (
          <video key={ultimo.id} src={ultimo.video} poster={ultimo.foto} controls autoPlay muted playsInline className="aspect-video w-full bg-black" />
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm">
          <div>
            <dt className="text-xs text-on-surface-variant">Área</dt>
            <dd className="text-on-surface">{NOME_MODULO[ultimo.modulo]}</dd>
          </div>
          <div>
            <dt className="text-xs text-on-surface-variant">Local</dt>
            <dd className="text-on-surface">{ultimo.onde}</dd>
          </div>
          {ultimo.produto && (
            <div>
              <dt className="text-xs text-on-surface-variant">Produto</dt>
              <dd className="text-on-surface">{ultimo.produto}</dd>
            </div>
          )}
          {ultimo.valor > 0 && (
            <div>
              <dt className="text-xs text-on-surface-variant">Valor</dt>
              <dd className="tabular-nums text-on-surface">{brl(ultimo.valor)}</dd>
            </div>
          )}
          <div className="col-span-2">
            <dt className="mb-1 text-xs text-on-surface-variant">Resultado</dt>
            <dd>
              <Badge variant={DESFECHO[ultimo.desfecho].variante}>{DESFECHO[ultimo.desfecho].nome}</Badge>
            </dd>
          </div>
        </dl>
        {ultimo.href && (
          <div className="border-t border-outline-variant p-4">
            <Link href={ultimo.href} className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline">
              Abrir o alerta completo →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
