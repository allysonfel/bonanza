import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { todosCaixas, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, STATUS, brl, mmss } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

export default async function AlertasOperador() {
  const caixas = await todosCaixas();
  const divs = caixas.flatMap((c) => c.divergencias.map((d) => ({ c, d })));
  const total = divs.filter(({ d }) => d.status === 'fiscal').reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);
  const corrigido = divs.filter(({ d }) => d.status !== 'fiscal').reduce((s, { c, d }) => s + valorDivergencia(c, d), 0);

  return (
    <div>
      <TituloPagina titulo="Alertas do operador" descricao="Caixas com operador: o que a câmera do caixa viu passar pelo leitor e o PDV não registrou. Não há aviso na tela (o operador não é avisado); cada caso vai direto ao fiscal, com vídeo e valor." />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded border border-outline-variant bg-surface p-4">
          <p className="text-xs text-on-surface-variant">Alertas</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{divs.length}</p>
          <p className="text-xs text-on-surface-variant">em {caixas.length} {caixas.length === 1 ? 'caixa' : 'caixas'}</p>
        </div>
        <div className="rounded border border-outline-variant bg-surface p-4">
          <p className="text-xs text-on-surface-variant">Fora do cupom</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{brl(total)}</p>
          <p className="text-xs text-on-surface-variant">ainda sem registro · {brl(corrigido)} o fiscal corrigiu na tela</p>
        </div>
        <div className="rounded border border-outline-variant bg-surface p-4">
          <p className="text-xs text-on-surface-variant">Conferência manual</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">
            {caixas.reduce((s, c) => s + c.placar.itens.filter((p) => p.ok).length, 0)} de {caixas.reduce((s, c) => s + c.placar.itens.length, 0)}
          </p>
          <p className="text-xs text-on-surface-variant">casos do vídeo que o motor apontou</p>
        </div>
      </div>

      <Secao titulo="Lista" className="mb-6">
        <Tabela
          cabecalho={['Código', 'O que aconteceu', 'Caixa', 'Quando', 'Valor', 'Resultado', '']}
          alinharDireita={[4]}
          linhas={divs.map(({ c, d }) => [
            <span key="id" className="font-mono text-xs text-on-surface-variant">{d.id}</span>,
            DIV[d.tipo].curto,
            <span key="t" className="text-xs">{c.compra.terminal}</span>,
            mmss(d.t),
            brl(valorDivergencia(c, d)),
            <Badge key="s" variant={d.status === 'fiscal' ? 'error' : STATUS[d.status].variante}>{d.status === 'fiscal' ? 'Fiscal avisado na hora' : STATUS[d.status].nome}</Badge>,
            <Link key="l" href={`/alertas/${c.compra.id}/${d.id}`} className="text-xs font-semibold text-primary hover:underline">
              Abrir →
            </Link>,
          ])}
        />
      </Secao>

      <Aviso>
        Por que sem aviso na tela: no caixa com operador, o risco é o próprio operador deixar passar sem registrar (para um conhecido, ou por pressa). Avisar na tela só ensinaria a esconder; por isso o alerta vai em silêncio ao fiscal, que confere a sacola antes de o cliente sair. Vídeos de demonstração (Pexels e vídeos públicos do YouTube, com a origem em cada caixa); cupom simulado.
      </Aviso>
    </div>
  );
}
