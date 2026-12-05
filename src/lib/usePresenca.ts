'use client';

import { useEffect, useState } from 'react';

/** Mantem um elemento montado ate o fim da transicao de fechamento (entrada e saida animadas). */
export function usePresenca(aberto: boolean, duracaoMs = 220): { montado: boolean; visivel: boolean } {
  const [montado, setMontado] = useState(aberto);
  const [visivel, setVisivel] = useState(aberto);

  useEffect(() => {
    const reduzido =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (aberto) {
      setMontado(true);
      if (reduzido) {
        setVisivel(true);
        return;
      }
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setVisivel(true));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }
    setVisivel(false);
    if (reduzido) {
      setMontado(false);
      return;
    }
    const timer = window.setTimeout(() => setMontado(false), duracaoMs);
    return () => window.clearTimeout(timer);
  }, [aberto, duracaoMs]);

  return { montado, visivel };
}
