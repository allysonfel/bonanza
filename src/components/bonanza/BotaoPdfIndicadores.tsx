'use client';

import { baixarRelatorioPdf, type RelatorioPdf } from '@/lib/bonanza/pdf';

export function BotaoPdfIndicadores({ relatorio }: { relatorio: RelatorioPdf }) {
  return (
    <button
      type="button"
      onClick={() => baixarRelatorioPdf(relatorio)}
      className="aip-btn primario"
    >
      Exportar PDF
    </button>
  );
}
