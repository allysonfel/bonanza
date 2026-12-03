import type { ReactNode } from 'react';
import { Card } from './Card';
import { cn } from '@/lib/cn';

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: 'neutral' | 'primary' | 'warning' | 'error';
  className?: string;
}) {
  const toneClasses: Record<string, string> = {
    neutral: 'text-on-surface',
    primary: 'text-on-surface',
    warning: 'text-[var(--color-on-warning-container)]',
    error: 'text-error',
  };
  return (
    <Card className={cn('flex items-start justify-between gap-3 p-4 sm:p-6', className)}>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-normal text-on-surface-variant [overflow-wrap:anywhere] sm:text-xs sm:tracking-wide">{label}</p>
        <p className={cn('mt-1.5 whitespace-nowrap text-[clamp(1.25rem,5.6vw,1.875rem)] font-semibold leading-tight tabular-nums', toneClasses[tone])}>{value}</p>
        {hint && <p className="mt-1 text-xs text-on-surface-variant [overflow-wrap:anywhere]">{hint}</p>}
      </div>
      {icon && <div className="shrink-0 text-on-surface-variant">{icon}</div>}
    </Card>
  );
}
