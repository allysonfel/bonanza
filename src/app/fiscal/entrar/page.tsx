import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';
import { obterSessao } from '@/lib/auth';
import { FormEntrarFiscal } from './FormEntrarFiscal';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Entrar · AIP Fiscal · Bonanza',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0b0c0d' },
    { media: '(prefers-color-scheme: light)', color: '#eef0f2' },
  ],
};

export default async function PaginaEntrarFiscal() {
  const sessao = await obterSessao('fiscal');
  if (sessao) {
    redirect('/fiscal');
  }
  return <FormEntrarFiscal />;
}
