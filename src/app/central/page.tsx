import { lerCompra, type Compra } from '@/lib/bonanza/autoatendimento';
import { CENTRAL } from '@/lib/bonanza/estadoTerminal';
import { Central } from './Central';

export const dynamic = 'force-dynamic';

export default async function CentralPage() {
  const compras = (await Promise.all(CENTRAL.map(lerCompra))).filter((c): c is Compra => c !== null);
  return <Central compras={compras} />;
}
