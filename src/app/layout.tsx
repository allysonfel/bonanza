import type { Metadata } from 'next';
import './globals.css';
import './tema.css';
import { cssDaMarca, MARCA } from '@/tema/marca';

// Prevenção de perdas do Bonanza Supermercados. Fora do índice.
export const metadata: Metadata = {
  title: `AIP | ${MARCA.cliente} · Monitoramento inteligente`,
  description: 'Monitoramento inteligente: autoatendimento, caixa com operador e EPI.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  icons: { icon: '/aip-a.png' },
};

// Fonte do sistema em tudo, como na central FUNDAC (ver globals.css).

// Escuro (como o site aipbrasil.com) é o padrão; o claro só quando a pessoa escolhe.
const SCRIPT_TEMA = `try{if(localStorage.getItem('aip-theme')==='light'){document.documentElement.classList.remove('dark')}}catch(e){}`;

export default function BonanzaLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
        {/* cor de destaque do cliente (tema/marca.ts) por cima dos tokens */}
        <style dangerouslySetInnerHTML={{ __html: cssDaMarca() }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
