'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Aviso, Secao } from '@/components/bonanza/Comum';
import { cn } from '@/lib/cn';
import { ACOES, TIPOS, type Acao, type Area, type Fonte } from '@/lib/bonanza/dados';
import type { Regra } from '@/lib/bonanza/regras';

type ConferenciaSaida = {
  sorteioBase: number;
  sorteioRiscoMedio: number;
  sorteioRiscoAlto: number;
  explicacao: string;
};

const FONTES_SELOS: Record<Fonte, { rotulo: string; variante: 'primary' | 'secondary' | 'neutral' }[]> = {
  camera: [{ rotulo: 'Câmera', variante: 'primary' }],
  pdv: [{ rotulo: 'PDV', variante: 'secondary' }],
  balanca: [{ rotulo: 'Balança', variante: 'neutral' }],
  'camera+pdv': [
    { rotulo: 'Câmera', variante: 'primary' },
    { rotulo: 'PDV', variante: 'secondary' },
  ],
  'camera+balanca': [
    { rotulo: 'Câmera', variante: 'primary' },
    { rotulo: 'Balança', variante: 'neutral' },
  ],
};

const NOME_AREA: Record<Area, string> = {
  autoatendimento: 'Autoatendimento',
  caixa: 'Caixa com operador',
  loja: 'Salão e saídas',
};

const FAIXAS_RISCO: { indice: 0 | 1 | 2; rotulo: string; faixa: string }[] = [
  { indice: 0, rotulo: 'Risco baixo', faixa: '0 a 54' },
  { indice: 1, rotulo: 'Risco médio', faixa: '55 a 79' },
  { indice: 2, rotulo: 'Risco alto', faixa: '80 a 99' },
];

const LISTA_ACOES = Object.entries(ACOES) as [Acao, (typeof ACOES)[Acao]][];

function clonarRegras(lista: Regra[]): Regra[] {
  return lista.map((r) => ({
    ...r,
    parametros: r.parametros.map((p) => ({ ...p })),
    escada: [...r.escada] as [Acao, Acao, Acao],
  }));
}

export function EditorRegras({
  regrasIniciais,
  conferenciaInicial,
}: {
  regrasIniciais: Regra[];
  conferenciaInicial: ConferenciaSaida;
}) {
  const [regras, setRegras] = useState<Regra[]>(() => clonarRegras(regrasIniciais));
  const [conferencia, setConferencia] = useState<ConferenciaSaida>(() => ({ ...conferenciaInicial }));
  const [filtroArea, setFiltroArea] = useState<'todas' | Area>('todas');
  const [avisoSalvo, setAvisoSalvo] = useState(false);

  const ativas = regras.filter((r) => r.ativa).length;
  const visiveis = filtroArea === 'todas' ? regras : regras.filter((r) => TIPOS[r.tipo].area === filtroArea);

  function alternarRegra(id: string) {
    setAvisoSalvo(false);
    setRegras((prev) => prev.map((r) => (r.id === id ? { ...r, ativa: !r.ativa } : r)));
  }

  function atualizarParametro(regraId: string, paramId: string, valor: number) {
    setAvisoSalvo(false);
    setRegras((prev) =>
      prev.map((r) => {
        if (r.id !== regraId) return r;
        return {
          ...r,
          parametros: r.parametros.map((p) => {
            if (p.id !== paramId) return p;
            const limitado = Math.min(p.max, Math.max(p.min, valor));
            return { ...p, valor: Number.isNaN(limitado) ? p.min : limitado };
          }),
        };
      }),
    );
  }

  function atualizarEscada(regraId: string, faixa: 0 | 1 | 2, acao: Acao) {
    setAvisoSalvo(false);
    setRegras((prev) =>
      prev.map((r) => {
        if (r.id !== regraId) return r;
        const nova: [Acao, Acao, Acao] = [...r.escada];
        nova[faixa] = acao;
        return { ...r, escada: nova };
      }),
    );
  }

  function restaurar() {
    setRegras(clonarRegras(regrasIniciais));
    setConferencia({ ...conferenciaInicial });
    setAvisoSalvo(false);
  }

  const botaoFiltro = (ativo: boolean) =>
    cn(
      'rounded-sm px-3 py-1.5 text-xs font-medium transition-colors',
      ativo ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low',
    );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded border border-outline-variant bg-surface p-1">
          {(
            [
              ['todas', `Todas (${regras.length})`],
              ['autoatendimento', 'Autoatendimento'],
              ['caixa', 'Caixas'],
              ['loja', 'Salão e saídas'],
            ] as const
          ).map(([chave, rotulo]) => (
            <button key={chave} type="button" onClick={() => setFiltroArea(chave)} className={botaoFiltro(filtroArea === chave)}>
              {rotulo}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-on-surface-variant">
            <strong className="font-semibold text-on-surface">{ativas}</strong> de {regras.length} regras ligadas
          </span>
          <button
            type="button"
            onClick={restaurar}
            className="rounded-sm border border-outline-variant bg-surface px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
          >
            Restaurar padrão
          </button>
          <button
            type="button"
            onClick={() => setAvisoSalvo(true)}
            className="rounded-sm bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary"
          >
            Salvar alterações
          </button>
        </div>
      </div>

      {avisoSalvo && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded border border-outline-variant bg-warning-container px-4 py-3 text-xs text-on-warning-container"
        >
          <p>
            <strong className="font-semibold">Protótipo: alterações não são gravadas.</strong> Os ajustes ficam ativos apenas nesta tela enquanto você navega.
          </p>
          <button
            type="button"
            onClick={() => setAvisoSalvo(false)}
            className="rounded-sm border border-outline-variant bg-surface px-2.5 py-1 text-[11px] font-medium text-on-surface"
          >
            Fechar aviso
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visiveis.map((regra) => {
          const area = TIPOS[regra.tipo].area;
          const selosFonte = FONTES_SELOS[regra.fontes];

          return (
            <Card key={regra.id} className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                      {NOME_AREA[area]}
                    </span>
                    {selosFonte.map((s) => (
                      <Badge key={s.rotulo} variant={s.variante}>
                        {s.rotulo}
                      </Badge>
                    ))}
                  </div>
                  <h2 className="text-base font-bold text-on-surface">{regra.nome}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">{regra.quando}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={regra.ativa}
                  aria-label={`${regra.ativa ? 'Desligar' : 'Ligar'} regra ${regra.nome}`}
                  onClick={() => alternarRegra(regra.id)}
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-outline-variant transition-colors',
                    regra.ativa ? 'bg-primary' : 'bg-surface-container',
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-4 w-4 rounded-full bg-surface transition-transform',
                      regra.ativa ? 'translate-x-5' : 'translate-x-1',
                    )}
                  />
                </button>
              </div>

              <div className={cn('flex flex-col gap-4', !regra.ativa && 'opacity-50')}>
                {regra.parametros.length > 0 && (
                  <div className="flex flex-col gap-3 rounded border border-outline-variant bg-surface-container-low/60 p-3">
                    {regra.parametros.map((p) => {
                      const ehBooleano = p.unidade === 'sim/não';
                      return (
                        <div key={p.id} className="flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label htmlFor={`${regra.id}-${p.id}`} className="text-xs font-medium text-on-surface">
                              {p.rotulo}
                            </label>
                            {ehBooleano ? (
                              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-on-surface">
                                <input
                                  id={`${regra.id}-${p.id}`}
                                  type="checkbox"
                                  disabled={!regra.ativa}
                                  checked={p.valor === 1}
                                  onChange={(e) => atualizarParametro(regra.id, p.id, e.target.checked ? 1 : 0)}
                                  className="h-4 w-4"
                                />
                                {p.valor === 1 ? 'Sim' : 'Não'}
                              </label>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <input
                                  id={`${regra.id}-${p.id}`}
                                  type="number"
                                  disabled={!regra.ativa}
                                  min={p.min}
                                  max={p.max}
                                  step={p.passo}
                                  value={p.valor}
                                  onChange={(e) => atualizarParametro(regra.id, p.id, Number(e.target.value))}
                                  className="w-20 rounded-sm border border-outline-variant bg-surface px-2 py-1 text-right text-xs font-semibold tabular-nums text-on-surface"
                                />
                                <span className="text-xs text-on-surface-variant">{p.unidade}</span>
                              </div>
                            )}
                          </div>

                          {!ehBooleano && (
                            <input
                              type="range"
                              disabled={!regra.ativa}
                              min={p.min}
                              max={p.max}
                              step={p.passo}
                              value={p.valor}
                              onChange={(e) => atualizarParametro(regra.id, p.id, Number(e.target.value))}
                              aria-label={p.rotulo}
                              className="w-full accent-[var(--color-primary)]"
                            />
                          )}

                          {p.ajuda && <p className="text-[11px] leading-relaxed text-on-surface-variant">{p.ajuda}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Escada de ação por faixa de risco
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {FAIXAS_RISCO.map((f) => (
                      <div key={f.indice} className="flex flex-col gap-1">
                        <label
                          htmlFor={`${regra.id}-escada-${f.indice}`}
                          className="text-[11px] font-medium text-on-surface-variant"
                        >
                          {f.rotulo} ({f.faixa})
                        </label>
                        <select
                          id={`${regra.id}-escada-${f.indice}`}
                          disabled={!regra.ativa}
                          value={regra.escada[f.indice]}
                          onChange={(e) => atualizarEscada(regra.id, f.indice, e.target.value as Acao)}
                          className="w-full rounded-sm border border-outline-variant bg-surface px-2 py-1.5 text-xs text-on-surface"
                        >
                          {LISTA_ACOES.map(([chave, info]) => (
                            <option key={chave} value={chave}>
                              {info.nome}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Secao
        titulo="Conferência na saída por sorteio"
        descricao="Sorteio ponderado no autoatendimento: previsível para todos os clientes e mais frequente em compras de risco."
      >
        <div className="flex flex-col gap-4">
          <Aviso>{conferencia.explicacao}</Aviso>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {(
              [
                {
                  chave: 'sorteioBase' as const,
                  rotulo: 'Compras normais (sorteio base)',
                  ajuda: 'Chance padrão de conferência rápida de rotina.',
                  min: 0,
                  max: 15,
                },
                {
                  chave: 'sorteioRiscoMedio' as const,
                  rotulo: 'Compras com risco médio',
                  ajuda: 'Ex.: várias alterações manuais de quantidade ou alertas resolvidos.',
                  min: 0,
                  max: 50,
                },
                {
                  chave: 'sorteioRiscoAlto' as const,
                  rotulo: 'Compras com risco alto',
                  ajuda: 'Ex.: divergência relevante ou saída apressada do terminal.',
                  min: 0,
                  max: 100,
                },
              ] as const
            ).map((item) => (
              <div key={item.chave} className="flex flex-col gap-2 rounded border border-outline-variant bg-surface-container-low/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`conf-${item.chave}`} className="text-xs font-semibold text-on-surface">
                    {item.rotulo}
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      id={`conf-${item.chave}`}
                      type="number"
                      min={item.min}
                      max={item.max}
                      step={1}
                      value={conferencia[item.chave]}
                      onChange={(e) => {
                        setAvisoSalvo(false);
                        const v = Math.min(item.max, Math.max(item.min, Number(e.target.value) || 0));
                        setConferencia((prev) => ({ ...prev, [item.chave]: v }));
                      }}
                      className="w-16 rounded-sm border border-outline-variant bg-surface px-2 py-1 text-right text-xs font-semibold tabular-nums text-on-surface"
                    />
                    <span className="text-xs text-on-surface-variant">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={1}
                  value={conferencia[item.chave]}
                  onChange={(e) => {
                    setAvisoSalvo(false);
                    setConferencia((prev) => ({ ...prev, [item.chave]: Number(e.target.value) }));
                  }}
                  aria-label={item.rotulo}
                  className="w-full accent-[var(--color-primary)]"
                />
                <p className="text-[11px] leading-relaxed text-on-surface-variant">{item.ajuda}</p>
              </div>
            ))}
          </div>
        </div>
      </Secao>
    </div>
  );
}
