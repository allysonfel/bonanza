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
    warning: 'text-warning',
    error: 'text-error',
  };
  return (
    <Card className={cn('flex items-start justify-between gap-3 px-3.5 py-3', className)}>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-on-surface-variant [overflow-wrap:anywhere]">{label}</p>
        <p className={cn('mt-1 whitespace-nowrap text-2xl font-semibold leading-tight tabular-nums', toneClasses[tone])}>{value}</p>
        {hint && <p className="mt-0.5 text-[11px] text-on-surface-variant [overflow-wrap:anywhere]">{hint}</p>}
      </div>
      {icon && <div className="shrink-0 text-on-surface-variant">{icon}</div>}
    </Card>
  );
}
