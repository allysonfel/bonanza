'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { LogoA, LogoAIP, LogoBonanza } from '@/components/shopping/Logo';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { IconeVisaoGeral, IconeCamera, IconeAlerta, IconePessoas, IconeConfig, IconeAtividade, IconeComparar, IconeCalendario } from '@/components/ui/icones';
import { rotuloPerfil, type UsuarioSessao } from '@/lib/usuario-ui';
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
    <nav className={cn('bz-nav', recolhido && 'recolhido')}>
      {GRUPOS.map((g, idx) => (
        <div key={g.titulo}>
          {recolhido ? idx > 0 && <div className="bz-nav-sep" aria-hidden /> : <p className="bz-nav-sec">{g.titulo}</p>}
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
                aria-current={ativa ? 'page' : undefined}
                {...(externo ? { target: '_blank', rel: 'noopener' } : {})}
                className={cn(ativa && 'ativo')}
              >
                <Icone strokeWidth={1.75} />
                {!recolhido && (
                  <>
                    <span className="truncate">{label}</span>
                    {externo && <span className="externo" aria-label="abre em outra aba">Abre ↗</span>}
                  </>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Cabecalho({ recolhido = false }: { recolhido?: boolean }) {
  if (recolhido) {
    return (
      <div className="bz-marca flex justify-center px-0">
        <LogoA className="h-5 text-white" />
      </div>
    );
  }
  return (
    <div className="bz-marca">
      <div className="bz-marca-logos">
        <LogoAIP className="h-[22px] shrink-0" />
        <span className="sep" aria-hidden />
        <LogoBonanza escuro className="max-h-[30px] max-w-[92px]" />
      </div>
      <p className="bz-marca-sub">Monitoramento inteligente</p>
      <p className="bz-marca-cliente">Bonanza · Loja Caruaru</p>
    </div>
  );
}

function IconeSair({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function Rodape({ usuario, recolhido = false, aoSair, saindo }: { usuario: UsuarioSessao; recolhido?: boolean; aoSair: () => void; saindo: boolean }) {
  const perfil = rotuloPerfil(usuario.perfil);
  if (recolhido) {
    return (
      <div className="bz-rodape">
        <button type="button" onClick={aoSair} disabled={saindo} aria-label="Sair" title={`${usuario.nome} · ${perfil} · Sair`} className="bz-sair">
          <IconeSair />
        </button>
        <ThemeToggle segmento />
      </div>
    );
  }
  return (
    <div className="bz-rodape">
      <p className="bz-loja">Loja Caruaru</p>
      <div className="bz-usuario">
        <div className="min-w-0">
          <p className="nome truncate">{usuario.nome}</p>
          <p className="perfil truncate">{perfil}</p>
        </div>
        <button type="button" onClick={aoSair} disabled={saindo} aria-label="Sair" title="Sair" className="bz-sair">
          <IconeSair />
          <span>Sair</span>
        </button>
      </div>
      <ThemeToggle segmento />
    </div>
  );
}

function BotaoRecolher({ recolhido, aoAlternar }: { recolhido: boolean; aoAlternar: () => void }) {
  return (
    <div className="bz-recolher-linha">
      <button
        type="button"
        onClick={aoAlternar}
        aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
        title={recolhido ? 'Expandir menu' : 'Recolher menu'}
        aria-expanded={!recolhido}
        className="bz-recolher"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn(recolhido && 'rotate-180')} aria-hidden>
          <path d="m11 17-5-5 5-5" />
          <path d="m18 17-5-5 5-5" />
        </svg>
      </button>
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
    <aside className={cn('bz-lateral fixed inset-y-0 left-0 z-40 hidden flex-col lg:flex print:hidden', recolhido ? 'recolhido w-[64px]' : 'w-[236px]')}>
      <Cabecalho recolhido={recolhido} />
      <Navegacao recolhido={recolhido} />
      {aoAlternar && <BotaoRecolher recolhido={recolhido} aoAlternar={aoAlternar} />}
      <Rodape usuario={usuario} recolhido={recolhido} aoSair={aoSair} saindo={saindo} />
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
    <div className="tema-shopping min-h-screen overflow-x-clip bg-surface-dim" data-usuario={usuario.login}>
      <MenuLateral usuario={usuario} recolhido={recolhido} aoAlternar={alternar} aoSair={sair} saindo={saindo} />
      <MenuMovel usuario={usuario} aoSair={sair} saindo={saindo} />
      <main className={cn('pb-16 print:pl-0', recolhido ? 'lg:pl-[64px]' : 'lg:pl-[236px]')}>
        <div key={pathname} className="px-4 pb-6 sm:px-6">{children}</div>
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
      <div className="bz-lateral sticky top-0 z-40 flex items-center justify-between border-b px-4 py-2.5">
        <div className="flex items-center gap-2.5 text-white">
          <LogoAIP className="h-5" />
          <span className="h-5 w-px bg-[#2c3136]" aria-hidden />
          <LogoBonanza escuro className="h-6" />
        </div>
        <button onClick={() => setAberto(true)} className="-mr-2 flex h-11 w-11 items-center justify-center text-[#e7e9eb]" aria-label="Abrir menu" aria-expanded={aberto}>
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
              'fixed inset-0 bg-black/60 transition-opacity duration-200 ease-out motion-reduce:transition-none',
              visivel ? 'opacity-100' : 'opacity-0',
            )}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu principal"
            className={cn(
              'bz-lateral relative z-10 flex w-[260px] max-w-[85vw] flex-col transition-transform duration-200 ease-out motion-reduce:transition-none',
              visivel ? 'translate-x-0' : '-translate-x-full',
            )}
          >
            <button onClick={() => setAberto(false)} className="absolute right-2 top-3 z-10 flex h-10 w-10 items-center justify-center text-[#8b939a] hover:text-white" aria-label="Fechar menu">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <Cabecalho />
            <Navegacao aoNavegar={() => setAberto(false)} />
            <Rodape usuario={usuario} aoSair={aoSair} saindo={saindo} />
          </div>
        </div>
      )}
    </div>
  );
}
