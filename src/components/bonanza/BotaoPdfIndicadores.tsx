'use client';

import { baixarRelatorioPdf, type RelatorioPdf } from '@/lib/bonanza/pdf';

export function BotaoPdfIndicadores({ relatorio }: { relatorio: RelatorioPdf }) {
  return (
    <button
      type="button"
      onClick={() => baixarRelatorioPdf(relatorio)}
      className="rounded-sm border border-primary bg-primary-container px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-primary transition-colors hover:bg-primary/15"
    >
      Exportar PDF
    </button>
  );
}
