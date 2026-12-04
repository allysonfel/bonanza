'use client';

import { baixarRelatorioPdf, type RelatorioPdf } from '@/lib/bonanza/pdf';

export function BotaoPdfIndicadores({ relatorio }: { relatorio: RelatorioPdf }) {
  return (
    <button
      type="button"
      onClick={() => baixarRelatorioPdf(relatorio)}
      className="rounded-sm bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-wider text-on-primary transition-colors hover:opacity-90"
    >
      Exportar PDF
    </button>
  );
}
