'use client';

import { useEffect, useState } from 'react';
import { IconeSol, IconeLua } from '@/components/ui/icones';

const CHAVE_STORAGE = 'aip-theme';

// Alternador claro/escuro: escuro é o padrão (ver script em layout.tsx, que só
// tira a classe "dark" se o localStorage disser "light"). Escolha salva no navegador.
export function ThemeToggle({ compacto = false, segmento = false }: { compacto?: boolean; segmento?: boolean }) {
  const [escuro, setEscuro] = useState(false);

  useEffect(() => {
    setEscuro(document.documentElement.classList.contains('dark'));
  }, []);

  function aplicarTema(dark: boolean) {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(CHAVE_STORAGE, dark ? 'dark' : 'light');
    } catch {
      // Sem localStorage (modo privado etc.) - a escolha so nao persiste
      // entre sessoes, sem quebrar o alternador nessa aba.
    }
    setEscuro(dark);
  }

  // Segmento escuro/claro da barra lateral (como .fx-tema da FUNDAC)
  if (segmento) {
    return (
      <div className="bz-tema" role="group" aria-label="Tema">
        <button type="button" onClick={() => aplicarTema(true)} aria-label="Modo escuro" aria-pressed={escuro} title="Modo escuro" className={escuro ? 'ativo' : undefined}>
          <IconeLua width={14} height={14} />
        </button>
        <button type="button" onClick={() => aplicarTema(false)} aria-label="Modo claro" aria-pressed={!escuro} title="Modo claro" className={!escuro ? 'ativo' : undefined}>
          <IconeSol width={14} height={14} />
        </button>
      </div>
    );
  }

  if (compacto) {
    return (
      <button
        type="button"
        onClick={() => aplicarTema(!escuro)}
        aria-label={escuro ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
        title={escuro ? 'Modo claro' : 'Modo escuro'}
        className="flex h-9 w-9 items-center justify-center rounded-sm border border-outline-variant text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
      >
        {escuro ? <IconeSol width={16} height={16} /> : <IconeLua width={16} height={16} />}
      </button>
    );
  }

  return (
    <div className="flex gap-1">
      <button
        type="button"
        onClick={() => aplicarTema(false)}
        aria-label="Modo claro"
        aria-pressed={!escuro}
        className={`flex h-8 w-8 items-center justify-center rounded-sm border transition-colors ${
          !escuro
            ? 'border-outline bg-surface-container-low text-on-surface'
            : 'border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
        }`}
      >
        <IconeSol width={16} height={16} />
      </button>
      <button
        type="button"
        onClick={() => aplicarTema(true)}
        aria-label="Modo escuro"
        aria-pressed={escuro}
        className={`flex h-8 w-8 items-center justify-center rounded-sm border transition-colors ${
          escuro
            ? 'border-outline bg-surface-container-low text-on-surface'
            : 'border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
        }`}
      >
        <IconeLua width={16} height={16} />
      </button>
    </div>
  );
}
