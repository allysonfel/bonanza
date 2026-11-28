import { TituloPagina, SeloExemplo } from '@/components/bonanza/Comum';
import { Terminal } from './Terminal';

export default async function TerminalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const c = Array.isArray(sp.cenario) ? sp.cenario[0] : sp.cenario;
  return (
    <div>
      <TituloPagina titulo="Terminal do cliente" descricao="Escolha uma tentativa de fraude e avance como se fosse o cliente. Veja, passo a passo, a barreira que impede a perda e o que aparece na tela do terminal.">
        <SeloExemplo />
      </TituloPagina>
      <Terminal inicial={!c || c === 'monitor' ? 'quantidade' : c} />
    </div>
  );
}
