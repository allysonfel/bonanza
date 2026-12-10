import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

// Botão do ADMIN (ver DESIGN.md, seção "button-admin-*") — rounded-sm
// técnico, nunca pílula (isso é só pro site público, que não existe aqui).
type Variant = 'primary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'border border-primary bg-primary-container text-primary hover:bg-primary/15',
  outline: 'border border-outline bg-surface-container-low text-on-surface hover:border-on-surface-variant',
  ghost: 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
  danger: 'border border-error bg-error-container text-error hover:bg-error/15',
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'h-7 px-2.5 text-[11px] rounded-sm',
  md: 'h-9 px-4 text-[11px] rounded-sm',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export function Button({ variant = 'primary', size = 'md', fullWidth, className, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 font-semibold uppercase tracking-[0.08em] transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-40',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    />
  );
}
