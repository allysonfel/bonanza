import { EstruturaPainel } from '@/components/bonanza/Menu';
import { exigirSessao } from '@/lib/auth';

// Painel da loja (computador): exige perfil central no servidor (nao depende so do proxy).
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirSessao(['central']);
  return <EstruturaPainel usuario={usuario}>{children}</EstruturaPainel>;
}
