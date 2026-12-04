'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { LogoAIP } from '@/components/shopping/Logo';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { IconeVisaoGeral, IconeCamera, IconeAlerta, IconePessoas, IconeConfig, IconeAtividade, IconeComparar, IconeCalendario } from '@/components/ui/icones';

const GRUPOS = [
  {
    titulo: 'Loja',
    abas: [
      { href: '/', label: 'Visão geral', Icone: IconeVisaoGeral },
      { href: '/cameras', label: 'Câmeras', Icone: IconeCamera },
      { href: '/indicadores', label: 'Indicadores', Icone: IconeComparar },
      { href: '/fiscal', label: 'App do fiscal', Icone: IconePessoas, externo: true },
    ],
  },
  {
    titulo: 'Alertas',
    abas: [
      { href: '/alertas', label: 'Autoatendimento', Icone: IconeAlerta },
      { href: '/alertas-operador', label: 'Caixa com operador', Icone: IconeAlerta },
      { href: '/epi/alertas', label: 'EPI', Icone: IconeAlerta },
      { href: '/historico', label: 'Histórico', Icone: IconeCalendario },
    ],
  },
  {
    titulo: 'Configuração',
    abas: [
      { href: '/zonas-regras', label: 'Zonas e regras', Icone: IconeConfig },
      { href: '/conexoes', label: 'Conexões', Icone: IconeAtividade },
    ],
  },
];

function ehAtiva(pathname: string, href: string) {
  // detalhe de um alerta do caixa com operador fica sob "Alertas do operador"
  if (pathname.startsWith('/alertas/caixa-')) return href === '/alertas-operador';
  if (/^\/(ao-vivo|caixa-ao-vivo|epi\/ao-vivo)/.test(pathname)) return href === '/cameras';
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Navegacao({ aoNavegar }: { aoNavegar?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-1">
      {GRUPOS.map((g) => (
        <div key={g.titulo}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{g.titulo}</p>
          <div className="flex flex-col gap-0.5">
            {g.abas.map(({ href, label, Icone, ...resto }) => {
              const externo = 'externo' in resto && resto.externo;
              const ativa = ehAtiva(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={aoNavegar}
                  {...(externo ? { target: '_blank', rel: 'noopener' } : {})}
                  className={cn(
                    'relative flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors',
                    ativa
                      ? 'bg-surface-container-low font-semibold text-on-surface before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
                  )}
                >
                  <Icone strokeWidth={ativa ? 2 : 1.75} className="shrink-0" />
                  {label}
                  {externo && <span className="ml-auto text-xs text-on-surface-variant" aria-label="abre em outra aba">↗</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Cabecalho() {
  return (
    <div className="px-5 pb-3 pt-5">
      <div className="flex items-center gap-2.5">
        <LogoAIP className="h-6 shrink-0 text-on-surface" />
        <span className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />
        <span className="inline-flex items-center rounded bg-white px-2 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
          <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" className="h-5 w-auto object-contain" />
        </span>
      </div>
      <p className="mt-2 text-[10.5px] font-semibold uppercase leading-snug tracking-wider text-on-surface-variant">
        Painel de monitoramento inteligente
      </p>
    </div>
  );
}

function Rodape() {
  return (
    <div className="flex items-center gap-3 border-t border-outline-variant px-4 py-2.5">
      <div className="rounded bg-white px-2.5 py-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
        <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" className="h-6 w-auto object-contain" />
      </div>
      <span className="flex-1 text-xs leading-tight text-on-surface-variant">
        Loja
        <br />
        Caruaru
      </span>
      <ThemeToggle />
    </div>
  );
}

export function MenuLateral() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-outline-variant bg-surface lg:flex print:hidden">
      <Cabecalho />
      <Navegacao />
      <Rodape />
    </aside>
  );
}

export function MenuMovel() {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="lg:hidden print:hidden">
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-outline-variant bg-surface/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <LogoAIP className="h-6 text-on-surface" />
          <span className="h-5 w-px bg-outline-variant" aria-hidden />
          <span className="inline-flex items-center rounded bg-white px-2 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
            <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" className="h-4 w-auto object-contain" />
          </span>
        </div>
        <button onClick={() => setAberto(true)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-sm text-on-surface hover:bg-surface-container-low" aria-label="Abrir menu" aria-expanded={aberto}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>
      {aberto && (
        <div className="fixed inset-0 z-50 flex">
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-surface">
            <button onClick={() => setAberto(false)} className="absolute right-2 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface" aria-label="Fechar menu">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <Cabecalho />
            <Navegacao aoNavegar={() => setAberto(false)} />
            <Rodape />
          </div>
          <button className="flex-1 bg-black/60" aria-label="Fechar menu" onClick={() => setAberto(false)} />
        </div>
      )}
    </div>
  );
}
