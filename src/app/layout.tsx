import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import { MenuLateral, MenuMovel } from '@/components/bonanza/Menu';
import './globals.css';
import './tema.css';

// Protótipo de demonstração para o Bonanza Supermercados: sem login, sem
// banco, dados de exemplo gerados em src/lib/bonanza. Fora do índice.
export const metadata: Metadata = {
  title: 'AIP | Prevenção de Perdas · Bonanza',
  description: 'Protótipo: autoatendimento com câmera x PDV, aviso na tela do cliente e fiscal só quando precisa.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  icons: { icon: '/bonanza/aip-a.png' },
};

const fonteTitulo = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-titulo', display: 'swap' });
// Padrão Logos para o app do celular: General Sans nos títulos, DM Sans no texto, JetBrains Mono nos números.
const fonteApp = localFont({
  src: [
    { path: '../fonts/GeneralSans-500.woff2', weight: '500' },
    { path: '../fonts/GeneralSans-600.woff2', weight: '600' },
    { path: '../fonts/GeneralSans-700.woff2', weight: '700' },
  ],
  variable: '--f-head',
  display: 'swap',
});
const fonteTexto = DM_Sans({ subsets: ['latin'], variable: '--f-body', display: 'swap' });
const fonteMono = JetBrains_Mono({ subsets: ['latin'], variable: '--f-mono', display: 'swap' });

// Aplica o tema salvo antes da primeira pintura (claro é o padrão).
const SCRIPT_TEMA = `try{if(localStorage.getItem('aip-theme')==='dark'){document.documentElement.classList.add('dark')}}catch(e){}`;

export default function BonanzaLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>
    <div className={`tema-shopping ${fonteTitulo.variable} ${fonteApp.variable} ${fonteTexto.variable} ${fonteMono.variable} min-h-screen bg-surface-dim`}>
      <MenuLateral />
      <MenuMovel />
      <main className="pb-24 lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-8">{children}</div>
      </main>
    </div>
      </body>
    </html>
  );
}
