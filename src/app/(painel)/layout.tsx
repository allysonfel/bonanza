import { MenuLateral, MenuMovel } from '@/components/bonanza/Menu';

// Painel da loja (computador): menu lateral + conteúdo. O app do fiscal (/fiscal) fica fora daqui.
export default function PainelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="tema-shopping min-h-screen overflow-x-clip bg-surface-dim">
      <MenuLateral />
      <MenuMovel />
      <main className="pb-24 lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
