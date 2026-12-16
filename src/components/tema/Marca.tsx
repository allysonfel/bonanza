// Logos AIP | cliente, no padrão da central FUNDAC. A logo do cliente troca sozinha
// entre a versão para fundo claro e para fundo escuro (sem piscar: só CSS).
import { LogoAIP } from '@/components/shopping/Logo';
import { MARCA } from '@/tema/marca';
import { cn } from '@/lib/cn';

export function LogoCliente({ className, forcar }: { className?: string; forcar?: 'claro' | 'escuro' }) {
  const { logo, nomeCompleto } = MARCA;
  if (forcar) {
    // eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto)
    return <img src={forcar === 'claro' ? logo.claro : logo.escuro} alt={nomeCompleto} className={className} />;
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
      <img src={logo.claro} alt={nomeCompleto} className={cn('aip-logo-claro', className)} />
      {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
      <img src={logo.escuro} alt="" aria-hidden className={cn('aip-logo-escuro', className)} />
    </>
  );
}

export function Marca({ className, aipClassName, clienteClassName }: { className?: string; aipClassName?: string; clienteClassName?: string }) {
  return (
    <div className={cn('aip-marca', className)}>
      <LogoAIP className={cn('aip', aipClassName)} />
      <span className="sep" aria-hidden />
      <span className="cliente">
        <LogoCliente className={clienteClassName} />
      </span>
    </div>
  );
}
