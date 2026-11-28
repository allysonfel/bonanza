import Link from 'next/link';
import { TituloPagina, Aviso } from '@/components/bonanza/Comum';

const TELAS = [
  { grupo: 'Autoatendimento (primeira versão, dados de exemplo)', itens: [
    ['/fases/resumo-autoatendimento', 'Resumo do autoatendimento', 'Ocorrências, valor em risco e horários com dados de exemplo.'],
    ['/gravacoes', 'Gravações', 'Primeira análise dos vídeos da Intel, caso a caso.'],
    ['/terminal', 'Simulador do terminal', 'Tela do cliente com 8 tentativas de fraude simuladas.'],
    ['/prevencao', 'Barreiras de prevenção', 'As 9 barreiras do mercado (trava de quantidade, balança da sacola, portão com QR...).'],
    ['/fases/pesquisa-autoatendimento', 'Pesquisa do autoatendimento', 'Números e fontes sobre perdas no autoatendimento.'],
  ] },
  { grupo: 'Caixas com operador', itens: [
    ['/caixas', 'Caixas e operadores', 'Cancelamentos, descontos e estornos por operador (dados de exemplo).'],
    ['/ocorrencias', 'Ocorrências', 'Fila de ocorrências com decisão (dados de exemplo).'],
    ['/resultados', 'Resultados', 'Perdas evitadas e retorno (dados de exemplo).'],
    ['/regras', 'Regras dos caixas', 'Editor das regras dos caixas (dados de exemplo).'],
  ] },
] as const;

export default function Fases() {
  return (
    <div>
      <TituloPagina titulo="Próximas fases" descricao="O que vem depois do piloto do autoatendimento: os caixas com operador e o salão da loja. As telas abaixo são versões anteriores, com dados de exemplo." />
      <div className="space-y-8">
        {TELAS.map((g) => (
          <section key={g.grupo}>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-on-surface-variant">{g.grupo}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.itens.map(([href, nome, desc]) => (
                <Link key={href} href={href} className="rounded border border-outline-variant bg-surface p-4 transition-colors hover:bg-surface-container-low">
                  <p className="text-sm font-semibold text-on-surface">{nome}</p>
                  <p className="mt-1 text-xs text-on-surface-variant">{desc}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <Aviso className="mt-8">Salão da loja (gesto de esconder produto na gôndola, saída sem passar no caixa): o motor já existe, no modelo Intel Store-wide Loss Prevention + Veesion, e volta para o painel quando houver vídeo de câmera fixa de supermercado (gravado no piloto).</Aviso>
    </div>
  );
}
