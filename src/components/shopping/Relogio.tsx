'use client';

import { useEffect, useState } from 'react';

// Relógio do cabeçalho, como na central FUNDAC (hora grande, data em caixa alta).
export function Relogio() {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    setAgora(new Date());
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!agora) return <div className="bz-relogio" aria-hidden />;
  const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const data = agora.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).replace('.', '');
  return (
    <div className="bz-relogio">
      <div className="hora">{hora}</div>
      <div className="data">{data}</div>
    </div>
  );
}
