'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { ThemeToggle } from '@/components/admin/ThemeToggle';
import { LogoAIP } from '@/components/shopping/Logo';
import { IconeVisaoGeral, IconeCamera, IconeLoja, IconeAlerta, IconePessoas, IconeConfig, IconeAtividade, IconeEscudo, IconeLaptop, IconeComparar } from '@/components/ui/icones';

const GRUPOS = [
  {
    titulo: 'Loja',
    abas: [
      { href: '/', label: 'Visão geral', Icone: IconeVisaoGeral },
      { href: '/indicadores', label: 'Indicadores', Icone: IconeComparar },
      { href: '/fiscal', label: 'Celular do fiscal', Icone: IconePessoas },
    ],
  },
  {
    titulo: 'Autoatendimento',
    abas: [
      { href: '/central', label: 'Central dos caixas', Icone: IconeLoja },
      { href: '/ao-vivo', label: 'Terminal ao vivo', Icone: IconeCamera },
      { href: '/alertas', label: 'Divergências', Icone: IconeAlerta },
      { href: '/tela-cliente', label: 'Tela do cliente', Icone: IconeLaptop },
    ],
  },
  {
    titulo: 'Caixa com operador',
    abas: [
      { href: '/central-operador', label: 'Central dos caixas', Icone: IconeLoja },
      { href: '/caixa-ao-vivo', label: 'Caixa ao vivo', Icone: IconeCamera },
      { href: '/alertas-operador', label: 'Alertas do operador', Icone: IconeAlerta },
    ],
  },
  {
    titulo: 'EPI (touca)',
    abas: [
      { href: '/epi', label: 'Central do EPI', Icone: IconeLoja },
      { href: '/epi/ao-vivo', label: 'EPI ao vivo', Icone: IconeCamera },
      { href: '/epi/alertas', label: 'Alertas de EPI', Icone: IconeAlerta },
    ],
  },
  {
    titulo: 'Configuração',
    abas: [
      { href: '/zonas-regras', label: 'Câmeras e regras', Icone: IconeConfig },
      { href: '/estrategia', label: 'Como funciona', Icone: IconeEscudo },
      { href: '/fases', label: 'Próximas fases', Icone: IconeAtividade },
    ],
  },
];

function ehAtiva(pathname: string, href: string) {
  // detalhe de um alerta do caixa com operador fica sob "Alertas do operador"
  if (pathname.startsWith('/alertas/caixa-')) return href === '/alertas-operador';
  if (href === '/epi') return pathname === '/epi';
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

function Navegacao({ aoNavegar }: { aoNavegar?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-4">
      {GRUPOS.map((g) => (
        <div key={g.titulo}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{g.titulo}</p>
          <div className="flex flex-col gap-0.5">
            {g.abas.map(({ href, label, Icone }) => {
              const ativa = ehAtiva(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={aoNavegar}
                  className={cn(
                    'relative flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors',
                    ativa
                      ? 'bg-primary-container font-semibold text-on-primary-container before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
                  )}
                >
                  <Icone strokeWidth={ativa ? 2 : 1.75} className="shrink-0" />
                  {label}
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
    <div className="flex items-center gap-3 px-6 pb-4 pt-6">
      <LogoAIP className="h-7 text-on-surface" />
      <span className="h-6 w-px bg-outline-variant" />
      <span className="text-[11px] font-semibold uppercase leading-tight tracking-wider text-on-surface-variant">
        Prevenção
        <br />
        de perdas
      </span>
    </div>
  );
}

function Rodape() {
  return (
    <div className="border-t border-outline-variant p-4">
      <ThemeToggle />
      <div className="rounded border border-outline-variant bg-white px-3 py-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
        <img src="/bonanza/clientes/bonanza.png" alt="Bonanza Supermercados" className="mx-auto h-7 w-auto object-contain" />
      </div>
      <p className="mt-2 text-center text-[11px] text-on-surface-variant">Protótipo · vídeos de demonstração</p>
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
        <LogoAIP className="h-7 text-on-surface" />
        <button onClick={() => setAberto(true)} className="rounded-sm border border-outline-variant px-3 py-1.5 text-sm text-on-surface" aria-label="Abrir menu">
          Menu
        </button>
      </div>
      {aberto && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex w-72 flex-col bg-surface">
            <Cabecalho />
            <Navegacao aoNavegar={() => setAberto(false)} />
            <Rodape />
          </div>
          <button className="flex-1 bg-black/40" aria-label="Fechar menu" onClick={() => setAberto(false)} />
        </div>
      )}
    </div>
  );
}
