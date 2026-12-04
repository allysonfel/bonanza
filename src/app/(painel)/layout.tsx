import { EstruturaPainel } from '@/components/bonanza/Menu';

// Painel da loja (computador): menu lateral recolhivel + conteudo. O app do fiscal (/fiscal) fica fora daqui.
export default function PainelLayout({ children }: { children: React.ReactNode }) {
  return <EstruturaPainel>{children}</EstruturaPainel>;
}
