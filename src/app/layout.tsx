import type { Metadata } from 'next';
import { Barlow, Barlow_Condensed, DM_Sans, JetBrains_Mono } from 'next/font/google';
import localFont from 'next/font/local';
import { MenuLateral, MenuMovel } from '@/components/bonanza/Menu';
import './globals.css';
import './tema.css';

// Prevenção de perdas do Bonanza Supermercados. Fora do índice.
export const metadata: Metadata = {
  title: 'AIP | Prevenção de Perdas · Bonanza',
  description: 'Prevenção de perdas: autoatendimento, caixa com operador e EPI.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  icons: { icon: '/bonanza/aip-a.png' },
};

// Mesmas fontes do site aipbrasil.com: Barlow no texto, Barlow Condensed nos títulos.
const fonteBase = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-barlow', display: 'swap' });
const fonteTitulo = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-titulo', display: 'swap' });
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

// Escuro (como o site aipbrasil.com) é o padrão; o claro só quando a pessoa escolhe.
const SCRIPT_TEMA = `try{if(localStorage.getItem('aip-theme')==='light'){document.documentElement.classList.remove('dark')}}catch(e){}`;

export default function BonanzaLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`dark ${fonteBase.variable} ${fonteTitulo.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>
    <div className={`tema-shopping ${fonteApp.variable} ${fonteTexto.variable} ${fonteMono.variable} min-h-screen bg-surface-dim`}>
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
