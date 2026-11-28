'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { STATUS, type Status } from '@/lib/bonanza/dados';

const OPCOES: { status: Status; texto: string }[] = [
  { status: 'confirmada', texto: 'Perda confirmada' },
  { status: 'erro_do_cliente', texto: 'Erro sem intenção' },
  { status: 'falso_alerta', texto: 'Falso alerta' },
];

/** Classificação do gerente. Protótipo: só muda na tela; na versão real alimenta o treino da IA. */
export function Decisao({ status }: { status: Status }) {
  const [atual, setAtual] = useState<Status>(status);
  const [nota, setNota] = useState('');
  const [salvo, setSalvo] = useState(false);
  return (
    <Card>
      <h2 className="text-base font-bold text-on-surface">Classificar</h2>
      <p className="mt-0.5 text-xs text-on-surface-variant">Cada classificação ensina a IA: falsos alertas diminuem com o uso.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {OPCOES.map((o) => (
          <button
            key={o.status}
            onClick={() => {
              setAtual(o.status);
              setSalvo(false);
            }}
            className={cn('rounded-sm border px-3 py-1.5 text-sm', atual === o.status ? 'border-primary bg-primary-container font-semibold text-on-primary-container' : 'border-outline-variant text-on-surface')}
          >
            {o.texto}
          </button>
        ))}
      </div>
      <textarea value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Observação (opcional)" rows={2} className="mt-3 w-full rounded-sm border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface" />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={() => setSalvo(true)} className="rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-on-primary">
          Salvar
        </button>
        {salvo && <span className="text-xs text-on-surface-variant">Protótipo: marcado como “{STATUS[atual].nome}”, sem gravar.</span>}
      </div>
    </Card>
  );
}
