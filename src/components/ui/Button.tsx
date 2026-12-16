import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

// Botão no padrão da central FUNDAC (.aip-btn em tema/pecas.css): 28 px, texto normal,
// contorno fino; primário em ciano. Nunca pílula.
type Variant = 'primary' | 'outline' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'primario',
  outline: '',
  ghost: 'fantasma',
  danger: 'perigo',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export function Button({ variant = 'primary', size = 'md', fullWidth, className, ...props }: ButtonProps) {
  return <button className={cn('aip-btn', VARIANT_CLASSES[variant], size === 'md' && 'h-8', fullWidth && 'w-full', className)} {...props} />;
}
