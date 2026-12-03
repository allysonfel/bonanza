import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export { TituloPagina, Secao, Tabela, Numero, Variacao } from '@/components/shopping/Comum';

export function Aviso({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('rounded border border-outline-variant bg-surface-container-low px-4 py-3 text-xs leading-relaxed text-on-surface-variant', className)}>{children}</p>;
}
