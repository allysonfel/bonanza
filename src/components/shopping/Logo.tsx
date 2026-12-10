import { cn } from '@/lib/cn';

// O logo original (public/aip-logo.png) é branco com transparência.
// Usado como MÁSCARA, ele assume a cor que o tema mandar (fica visível
// no claro e no escuro) sem redesenhar nada.
function Mascara({ src, proporcao, className }: { src: string; proporcao: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block bg-current', className)}
      style={{
        aspectRatio: proporcao,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  );
}

/** Logotipo completo "AIP" (o A tem o olhinho). */
export function LogoAIP({ className }: { className?: string }) {
  return <Mascara src="/aip-logo.png" proporcao={2238 / 586} className={className} />;
}

/** Só o "A" com olhinho, recortado do logotipo (public/aip-a.png). */
export function LogoA({ className }: { className?: string }) {
  return <Mascara src="/aip-a.png" proporcao={1090 / 586} className={className} />;
}

export function MarcaAIP({ className }: { className?: string }) {
  return <Mascara src="/aip-a.png" proporcao={1090 / 586} className={className} />;
}

/** Logo do Bonanza adaptativa ao tema: transparente no claro, contorno branco no escuro.
 *  Com `escuro`, usa sempre a versão de contorno (barra lateral, que é sempre escura). */
export function LogoBonanza({ className, escuro = false }: { className?: string; escuro?: boolean }) {
  if (escuro) {
    // eslint-disable-next-line @next/next/no-img-element -- logo do cliente
    return <img src="/clientes/bonanza-contorno.png" alt="Bonanza Supermercados" className={cn('w-auto shrink-0 object-contain', className)} />;
  }
  return (
    <span className="inline-flex shrink-0 items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
      <img src="/clientes/bonanza-transparente.png" alt="Bonanza Supermercados" className={cn('logo-bonanza-claro w-auto object-contain', className)} />
      {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente */}
      <img src="/clientes/bonanza-contorno.png" alt="Bonanza Supermercados" className={cn('logo-bonanza-escuro w-auto object-contain', className)} />
    </span>
  );
}
