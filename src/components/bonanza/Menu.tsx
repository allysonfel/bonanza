'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { LogoA, LogoAIP, LogoBonanza } from '@/components/shopping/Logo';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { IconeVisaoGeral, IconeCamera, IconeAlerta, IconePessoas, IconeConfig, IconeAtividade, IconeComparar, IconeCalendario } from '@/components/ui/icones';
import { iniciaisDe, rotuloPerfil, type UsuarioSessao } from '@/lib/usuario-ui';
import { usePresenca } from '@/lib/usePresenca';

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
        <LogoBonanza className="h-6" />
      </div>
      <p className="mt-3 text-center text-[10.5px] font-semibold uppercase leading-snug tracking-wider text-on-surface-variant">
        Monitoramento inteligente
      </p>
    </div>
  );
}

function IconeSair({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function BlocoUsuario({ usuario, recolhido = false, aoSair, saindo }: { usuario: UsuarioSessao; recolhido?: boolean; aoSair: () => void; saindo: boolean }) {
  const iniciais = iniciaisDe(usuario.nome);
  const perfil = rotuloPerfil(usuario.perfil);

  if (recolhido) {
    return (
      <div className="flex flex-col items-center gap-2 border-t border-outline-variant px-2 py-3">
        <span
          title={`${usuario.nome} · ${perfil}`}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/35 bg-primary-container text-xs font-bold text-on-primary-container"
        >
          {iniciais}
        </span>
        <button
          type="button"
          onClick={aoSair}
          disabled={saindo}
          aria-label="Sair"
          title="Sair"
          className="flex h-9 w-9 items-center justify-center rounded-sm border border-outline-variant text-on-surface-variant transition-colors hover:border-error/40 hover:bg-error-container hover:text-on-error-container disabled:opacity-45"
        >
          <IconeSair />
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 border-t border-outline-variant px-4 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/35 bg-primary-container text-xs font-bold text-on-primary-container">
        {iniciais}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold leading-tight text-on-surface">{usuario.nome}</p>
        <p className="truncate text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">{perfil}</p>
      </div>
      <button
        type="button"
        onClick={aoSair}
        disabled={saindo}
        aria-label="Sair"
        title="Sair"
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-sm border border-outline-variant px-2.5 text-xs font-semibold text-on-surface-variant transition-colors hover:border-error/40 hover:bg-error-container hover:text-on-error-container disabled:opacity-45"
      >
        <IconeSair className="h-3.5 w-3.5" />
        <span>Sair</span>
      </button>
    </div>
  );
}

function Rodape({ recolhido = false }: { recolhido?: boolean }) {
  if (recolhido) {
    return (
      <div className="flex items-center justify-center border-t border-outline-variant px-2 py-2.5">
        <ThemeToggle compacto />
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3 border-t border-outline-variant px-4 py-2.5">
      <span className="text-xs font-medium text-on-surface-variant">Loja Caruaru</span>
      <ThemeToggle />
    </div>
  );
}

export function MenuLateral({
  usuario,
  recolhido = false,
  aoAlternar,
  aoSair,
  saindo,
}: {
  usuario: UsuarioSessao;
  recolhido?: boolean;
  aoAlternar?: () => void;
  aoSair: () => void;
  saindo: boolean;
}) {
  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-outline-variant bg-surface transition-[width] duration-200 ease-out lg:flex print:hidden',
        recolhido ? 'w-[72px]' : 'w-64',
      )}
    >
      {aoAlternar && (
        <button
          type="button"
          onClick={aoAlternar}
          aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
          title={recolhido ? 'Expandir menu' : 'Recolher menu'}
          aria-expanded={!recolhido}
          className="group absolute -right-3.5 top-1/2 z-50 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-outline-variant bg-surface text-on-surface-variant shadow-[0_2px_10px_rgba(0,0,0,0.28)] transition-all duration-150 hover:scale-105 hover:border-primary/60 hover:bg-surface-container-low hover:text-primary active:scale-95"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn('transition-transform duration-200', recolhido && 'rotate-180')}
            aria-hidden
          >
            <path d="m11 17-5-5 5-5" />
            <path d="m18 17-5-5 5-5" />
          </svg>
        </button>
      )}
      <Cabecalho recolhido={recolhido} />
      <Navegacao recolhido={recolhido} />
      <BlocoUsuario usuario={usuario} recolhido={recolhido} aoSair={aoSair} saindo={saindo} />
      <Rodape recolhido={recolhido} />
    </aside>
  );
}

export function EstruturaPainel({ usuario, children }: { usuario: UsuarioSessao; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [recolhido, setRecolhido] = useState(false);
  const [saindo, setSaindo] = useState(false);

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

  const sair = async () => {
    if (saindo) return;
    setSaindo(true);
    try {
      await fetch('/api/auth/sair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ perfil: 'central' }),
      });
    } finally {
      router.replace('/entrar');
      router.refresh();
    }
  };

  return (
    <div className="tema-shopping min-h-screen overflow-x-clip bg-surface-dim">
      <MenuLateral usuario={usuario} recolhido={recolhido} aoAlternar={alternar} aoSair={sair} saindo={saindo} />
      <MenuMovel usuario={usuario} aoSair={sair} saindo={saindo} />
      <main className={cn('pb-24 transition-[padding] duration-200 ease-out print:pl-0', recolhido ? 'lg:pl-[72px]' : 'lg:pl-64')}>
        <div key={pathname} className="aip-pagina-entra mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}

export function MenuMovel({ usuario, aoSair, saindo }: { usuario: UsuarioSessao; aoSair: () => void; saindo: boolean }) {
  const [aberto, setAberto] = useState(false);
  const { montado, visivel } = usePresenca(aberto, 240);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aberto]);

  return (
    <div className="lg:hidden print:hidden">
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-outline-variant bg-surface/80 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <LogoAIP className="h-6 text-on-surface" />
          <span className="h-5 w-px bg-outline-variant" aria-hidden />
          <LogoBonanza className="h-5" />
        </div>
        <button onClick={() => setAberto(true)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-sm text-on-surface transition-transform duration-150 hover:bg-surface-container-low active:translate-y-px active:scale-[0.985]" aria-label="Abrir menu" aria-expanded={aberto}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>
      {montado && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setAberto(false)}
            className={cn(
              'fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-200 ease-out motion-reduce:transition-none',
              visivel ? 'opacity-100' : 'opacity-0',
            )}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu principal"
            className={cn(
              'relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-outline-variant bg-surface shadow-2xl transition-transform duration-200 ease-out motion-reduce:transition-none',
              visivel ? 'translate-x-0' : '-translate-x-full',
            )}
          >
            <button onClick={() => setAberto(false)} className="absolute right-2 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-sm text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:translate-y-px active:scale-[0.985]" aria-label="Fechar menu">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <Cabecalho />
            <Navegacao aoNavegar={() => setAberto(false)} />
            <BlocoUsuario usuario={usuario} aoSair={aoSair} saindo={saindo} />
            <Rodape />
          </div>
        </div>
      )}
    </div>
  );
}
