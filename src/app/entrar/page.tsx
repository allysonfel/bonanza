import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { obterSessao } from '@/lib/auth';
import { FormEntrar } from './FormEntrar';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Entrar · AIP | Bonanza',
  robots: { index: false, follow: false },
};

export default async function PaginaEntrar() {
  const sessao = await obterSessao();
  if (sessao) {
    redirect(sessao.perfil === 'fiscal' ? '/fiscal' : '/');
  }
  return <FormEntrar />;
}
