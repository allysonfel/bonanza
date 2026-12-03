import type { Metadata } from 'next';
import { Conexoes } from './Conexoes';

export const metadata: Metadata = {
  title: 'Conexões · Bonanza',
};

export default function ConexoesPage() {
  return <Conexoes />;
}
