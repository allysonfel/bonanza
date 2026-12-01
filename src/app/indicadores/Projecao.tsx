'use client';

import { useState } from 'react';
import { Secao } from '@/components/bonanza/Comum';
import { StatCard } from '@/components/ui/StatCard';
import { brl } from '@/lib/bonanza/textos-autoatendimento';

type Premissa = { id: string; rotulo: string; unidade: string; min: number; max: number; passo: number; inicial: number; fonte: string };

// Cada premissa com a fonte. As de mercado vêm da pesquisa de 2026-12-01
// (vault: conhecimento/raw/2026-12-01-pesquisa-bonanza-autoatendimento).
const PREMISSAS: Premissa[] = [
  { id: 'terminais', rotulo: 'Terminais de autoatendimento', unidade: '', min: 1, max: 30, passo: 1, inicial: 4, fonte: 'Do Bonanza (a confirmar).' },
  { id: 'compras', rotulo: 'Compras por terminal por dia', unidade: '', min: 20, max: 400, passo: 10, inicial: 120, fonte: 'Do Bonanza (a confirmar no PDV).' },
  { id: 'semRegistro', rotulo: 'Compras com produto sem registro', unidade: '%', min: 0.5, max: 6, passo: 0.1, inicial: 2, fonte: 'ECR Retail Loss 2026: de 1% a 4,8% das compras.' },
  { id: 'valorItem', rotulo: 'Valor médio do produto sem registro', unidade: 'R$', min: 3, max: 60, passo: 1, inicial: 12, fonte: 'Premissa nossa; no piloto sai do PDV.' },
  { id: 'autocorrecao', rotulo: 'Cliente corrige sozinho depois do aviso', unidade: '%', min: 30, max: 95, passo: 1, inicial: 80, fonte: 'Everseen informa 80% (número do fornecedor). Mais da metade da perda é erro honesto (ECR).' },
  { id: 'fiscalRecupera', rotulo: 'Do que vai ao fiscal, quanto é recuperado', unidade: '%', min: 0, max: 100, passo: 5, inicial: 50, fonte: 'Premissa nossa, conservadora.' },
  { id: 'falsos', rotulo: 'Aviso errado a cada 100 compras', unidade: '', min: 0, max: 5, passo: 0.1, inicial: 0.5, fonte: 'Medimos 0 nos vídeos; usamos 0,5 para não prometer o que o piloto ainda não mediu.' },
];

const num = (v: number, casas = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

export function Projecao() {
  const [v, setV] = useState<Record<string, number>>(() => Object.fromEntries(PREMISSAS.map((p) => [p.id, p.inicial])));

  const comprasDia = v.terminais * v.compras;
  const comprasMes = comprasDia * 30;
  const comProblema = comprasMes * (v.semRegistro / 100);
  const perdaMes = comProblema * v.valorItem;
  const corrigido = perdaMes * (v.autocorrecao / 100);
  const peloFiscal = (perdaMes - corrigido) * (v.fiscalRecupera / 100);
  const evitado = corrigido + peloFiscal;
  const avisosDia = comprasDia * ((v.semRegistro + v.falsos) / 100);
  const chamadasDia = avisosDia * (1 - v.autocorrecao / 100);

  return (
    <Secao titulo="Projeção para uma loja" descricao="Estimativa por mês. Mexa nas premissas: cada uma mostra de onde veio. Os números do Bonanza entram aqui depois das 2 semanas de medição do piloto.">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          {PREMISSAS.map((p) => (
            <div key={p.id}>
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={`p-${p.id}`} className="text-sm font-medium text-on-surface">{p.rotulo}</label>
                <span className="text-sm font-semibold tabular-nums text-on-surface">
                  {p.unidade === 'R$' ? brl(v[p.id]) : `${num(v[p.id], p.passo < 1 ? 1 : 0)}${p.unidade === '%' ? '%' : ''}`}
                </span>
              </div>
              <input
                id={`p-${p.id}`}
                type="range"
                min={p.min}
                max={p.max}
                step={p.passo}
                value={v[p.id]}
                onChange={(e) => setV((x) => ({ ...x, [p.id]: Number(e.target.value) }))}
                className="w-full accent-[var(--color-primary)]"
              />
              <p className="text-[11px] leading-relaxed text-on-surface-variant">{p.fonte}</p>
            </div>
          ))}
        </div>

        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Perda por mês sem o sistema" value={brl(perdaMes)} hint={`${num(comProblema)} compras com produto sem registro`} tone="error" />
            <StatCard label="Perda evitada por mês" value={brl(evitado)} hint={`${brl(corrigido)} na tela + ${brl(peloFiscal)} pelo fiscal`} tone="primary" />
            <StatCard label="Avisos na tela por dia" value={num(avisosDia, 1)} hint={`em ${num(comprasDia)} compras (inclui avisos errados)`} />
            <StatCard label="Chamadas ao fiscal por dia" value={num(chamadasDia, 1)} hint="o que sobra depois da tela; o fiscal resolve do celular" tone="warning" />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-on-surface-variant">
            Conta: compras por mês × % com produto sem registro × valor médio = perda. Evitado = o que o cliente corrige na tela + a parte do restante que o fiscal recupera. Avisos errados também passam pela tela antes de chegar ao fiscal. Não inclui furto no salão nem perda de estoque.
          </p>
        </div>
      </div>
    </Secao>
  );
}
