import { CAIXAS, lerCompra, type Compra } from '@/lib/bonanza/autoatendimento';
import { Central } from '../central/Central';

export const dynamic = 'force-dynamic';

export default async function CentralOperadorPage() {
  const caixas = (await Promise.all(CAIXAS.map(lerCompra))).filter((c): c is Compra => c !== null);
  return <Central compras={caixas} operador />;
}
