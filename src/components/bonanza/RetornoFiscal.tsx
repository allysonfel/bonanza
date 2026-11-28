'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { RETORNO, type Retorno } from '@/lib/bonanza/textos-autoatendimento';

const chave = (id: string) => `bonanza-retorno-${id}`;

export function lerRetorno(id: string): Retorno | null {
  try {
    const v = localStorage.getItem(chave(id));
    return v && v in RETORNO ? (v as Retorno) : null;
  } catch {
    return null;
  }
}

/** Retorno do fiscal sobre o alerta. É o que mede o acerto de cada regra e
 * calibra os limites. Neste protótipo fica guardado só neste navegador. */
export function RetornoFiscal({ id, grande = false, aoMudar }: { id: string; grande?: boolean; aoMudar?: (r: Retorno | null) => void }) {
  const [valor, setValor] = useState<Retorno | null>(null);
  useEffect(() => setValor(lerRetorno(id)), [id]);

  const escolher = (r: Retorno) => {
    const novo = valor === r ? null : r;
    setValor(novo);
    try {
      if (novo) localStorage.setItem(chave(id), novo);
      else localStorage.removeItem(chave(id));
    } catch {
      /* sem armazenamento: vale só nesta tela */
    }
    aoMudar?.(novo);
  };

  return (
    <div className={cn('grid gap-2', grande ? 'grid-cols-1' : 'sm:grid-cols-3')}>
      {(Object.keys(RETORNO) as Retorno[]).map((r) => {
        const ativo = valor === r;
        const tom = RETORNO[r].tom;
        return (
          <button
            key={r}
            type="button"
            onClick={() => escolher(r)}
            aria-pressed={ativo}
            className={cn(
              'rounded border px-3 text-sm font-semibold transition-colors',
              grande ? 'py-3' : 'py-2',
              ativo
                ? tom === 'sucesso'
                  ? 'border-[var(--color-success)] bg-[var(--color-success)] text-white'
                  : tom === 'erro'
                    ? 'border-error bg-error text-on-error'
                    : 'border-on-surface-variant bg-on-surface-variant text-surface'
                : 'border-outline-variant text-on-surface hover:bg-surface-container-low',
            )}
          >
            {RETORNO[r].nome}
          </button>
        );
      })}
    </div>
  );
}
