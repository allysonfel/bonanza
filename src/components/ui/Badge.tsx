import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'neutral';

// Situação no padrão da central FUNDAC (.fx-status): quadradinho de cor + texto em caixa alta, sem pílula nem fundo.
const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'text-primary before:bg-primary',
  secondary: 'text-primary before:bg-primary',
  success: 'text-on-surface-variant before:bg-success',
  warning: 'text-warning before:bg-warning',
  error: 'text-error before:bg-error',
  neutral: 'text-on-surface-variant before:bg-on-surface-variant',
};

export function Badge({ variant = 'neutral', children, className }: { variant?: Variant; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.1em] before:inline-block before:h-1.5 before:w-1.5 before:shrink-0 before:content-['']", VARIANT_CLASSES[variant], className)}>
      {children}
    </span>
  );
}
