'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { LogoA, LogoAIP } from '@/components/shopping/Logo';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { IconeVisaoGeral, IconeCamera, IconeAlerta, IconePessoas, IconeConfig, IconeAtividade, IconeComparar, IconeCalendario } from '@/components/ui/icones';

const CHAVE_MENU = 'bonanza-menu-recolhido';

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

function Navegacao({ aoNavegar, recolhido = false }: { aoNavegar?: () => void; recolhido?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={cn('flex flex-1 flex-col overflow-y-auto pb-1', recolhido ? 'gap-3 px-2' : 'gap-4 px-3')}>
      {GRUPOS.map((g, idx) => (
        <div key={g.titulo}>
          {recolhido ? (
            idx > 0 && <div className="mx-2 mb-2 h-px bg-outline-variant/70" aria-hidden />
          ) : (
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{g.titulo}</p>
          )}
          <div className="flex flex-col gap-0.5">
            {g.abas.map(({ href, label, Icone, ...resto }) => {
              const externo = 'externo' in resto && resto.externo;
              const ativa = ehAtiva(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={aoNavegar}
                  title={recolhido ? label : undefined}
                  aria-label={recolhido ? label : undefined}
                  {...(externo ? { target: '_blank', rel: 'noopener' } : {})}
                  className={cn(
                    'relative flex items-center rounded-sm text-sm font-medium transition-colors',
                    recolhido ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2',
                    ativa
                      ? cn(
                          'bg-surface-container-low font-semibold text-on-surface before:absolute before:inset-y-2 before:w-[3px] before:rounded-r-full before:bg-primary',
                          recolhido ? 'before:-left-2' : 'before:-left-3',
                        )
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
                  )}
                >
                  <Icone strokeWidth={ativa ? 2 : 1.75} className="shrink-0" />
                  {!recolhido && (
                    <>
                      <span className="truncate">{label}</span>
                      {externo && <span className="ml-auto text-xs text-on-surface-variant" aria-label="abre em outra aba">↗</span>}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function Cabecalho({ recolhido = false }: { recolhido?: boolean }) {
  if (recolhido) {
    return (
      <div className="flex items-center justify-center px-2 pb-8 pt-6">
        <LogoA className="h-6 text-on-surface" />
      </div>
    );
  }
  return (
    <div className="px-5 pb-10 pt-5">
      <div className="flex items-center justify-center gap-2.5">
        <LogoAIP className="h-6 shrink-0 text-on-surface" />
        <span className="h-5 w-px shrink-0 bg-outline-variant" aria-hidden />
        <span className="inline-flex items-center rounded bg-white px-2 py-1 shadow-[0_0_0_1px_rgb(0_0_0/0.06)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
          <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" className="h-5 w-auto object-contain" />
        </span>
      </div>
      <p className="mt-3 text-center text-[10.5px] font-semibold uppercase leading-snug tracking-wider text-on-surface-variant">
        Monitoramento inteligente
      </p>
    </div>
  );
}

function Rodape({ recolhido = false, aoAlternar }: { recolhido?: boolean; aoAlternar?: () => void }) {
  return (
    <div className={cn('border-t border-outline-variant py-2.5', recolhido ? 'px-2' : 'px-3')}>
      {aoAlternar && (
        <button
          type="button"
          onClick={aoAlternar}
          aria-label={recolhido ? 'Expandir menu' : 'Reduzir menu'}
          title={recolhido ? 'Expandir menu' : 'Reduzir menu'}
          aria-expanded={!recolhido}
          className={cn(
            'hidden w-full items-center rounded-sm text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface lg:flex',
            recolhido ? 'justify-center px-0 py-2' : 'gap-3 px-3 py-2',
          )}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn('shrink-0 transition-transform duration-200', recolhido && 'rotate-180')}
            aria-hidden
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
          {!recolhido && <span>Reduzir</span>}
        </button>
      )}
      <div
        className={cn(
          'flex items-center',
          aoAlternar && 'mt-2 border-t border-outline-variant/70 pt-2.5',
          recolhido ? 'justify-center' : 'justify-between gap-3 px-2',
        )}
      >
        {!recolhido && <span className="text-xs font-medium text-on-surface-variant">Loja Caruaru</span>}
        <ThemeToggle compacto={recolhido} />
      </div>
    </div>
  );
}

export function MenuLateral({ recolhido = false, aoAlternar }: { recolhido?: boolean; aoAlternar?: () => void }) {
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-outline-variant bg-surface transition-[width] duration-200 ease-out lg:flex print:hidden',
        recolhido ? 'w-[72px]' : 'w-64',
      )}
    >
      <Cabecalho recolhido={recolhido} />
      <Navegacao recolhido={recolhido} />
      <Rodape recolhido={recolhido} aoAlternar={aoAlternar} />
    </aside>
  );
}

export function EstruturaPainel({ children }: { children: ReactNode }) {
  const [recolhido, setRecolhido] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(CHAVE_MENU) === '1') setRecolhido(true);
    } catch {
      /* sem armazenamento */
    }
  }, []);

  const alternar = () => {
    setRecolhido((prev) => {
      const proximo = !prev;
      try {
        localStorage.setItem(CHAVE_MENU, proximo ? '1' : '0');
      } catch {
        /* sem armazenamento */
      }
      return proximo;
    });
  };

  return (
    <div className="tema-shopping min-h-screen overflow-x-clip bg-surface-dim">
      <MenuLateral recolhido={recolhido} aoAlternar={alternar} />
      <MenuMovel />
      <main className={cn('pb-24 transition-[padding] duration-200 ease-out print:pl-0', recolhido ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-8">{children}</div>
      </main>
    </div>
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
