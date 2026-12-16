import type { Metadata, Viewport } from 'next';
import { CelularFiscal, type ChamadoFiscal, type ResolvidoNaTela, type TerminalInfo } from '@/components/bonanza/CelularFiscal';
import { pasta, todasCompras, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, brl } from '@/lib/bonanza/textos-autoatendimento';
import { replayInfo } from '@/lib/bonanza/demarcacao';
import { exigirSessao } from '@/lib/auth';
import { saudacaoHorario } from '@/lib/usuario-ui';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'AIP Fiscal · Bonanza', robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#0b0c0d' }, { media: '(prefers-color-scheme: light)', color: '#eef0f2' }] };

// Atendimento, nunca acusação: o fiscal ajuda a registrar.
const ORIENTACAO: Record<string, string> = {
  ITEM_SEM_BIP: 'Vá ao terminal e ofereça ajuda: “Acho que esse aqui não passou, posso registrar para você?”. Passe o produto e libere o pagamento.',
  ITENS_JUNTOS: 'Vá ao terminal: “Passaram dois juntos e entrou um, vou registrar o outro”. Registre a unidade que faltou e libere o pagamento.',
  ITEM_FORA_DO_FLUXO: 'Vá ao terminal e pergunte se o produto ao lado do leitor também vai: se sim, registre.',
  ITEM_NO_CESTO: 'Vá ao terminal e ajude a registrar o que ficou no cesto.',
  PRODUTO_DIFERENTE: 'Vá ao terminal e ofereça ajuda: “Parece que entrou outro produto no registro, posso conferir com você?”. Corrija o item no cupom e libere o pagamento.',
};

export default async function Fiscal({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const usuario = await exigirSessao('fiscal');
  const saudacao = saudacaoHorario(usuario.nome);
  const sp = await searchParams;
  const inicial = Array.isArray(sp.alerta) ? sp.alerta[0] : sp.alerta;
  const compras = await todasCompras();

  const chamados: ChamadoFiscal[] = compras.flatMap((c) =>
    c.divergencias
      .filter((d) => d.status === 'fiscal')
      .map((d) => {
        const valor = valorDivergencia(c, d);
        return {
          chave: `${c.compra.id}-${d.id}`,
          terminal: c.compra.terminal,
          titulo: DIV[d.tipo].curto,
          produto: d.produto_visto || 'produto',
          valor,
          valorTexto: brl(valor),
          clipe: `${pasta(c.compra.id)}/clipes/${d.clipe}`,
          demarcacao: replayInfo(c, d),
          quadro: `${pasta(c.compra.id)}/evidencias/${d.quadro}`,
          orientacao: ORIENTACAO[d.tipo],
          telaCliente: DIV[d.tipo].tela,
        };
      }),
  );
  const resolvidosNaTela: ResolvidoNaTela[] = compras.flatMap((c) =>
    c.divergencias
      .filter((d) => d.status === 'corrigida_pelo_cliente')
      .map((d) => ({ chave: `${c.compra.id}-${d.id}`, terminal: c.compra.terminal, titulo: DIV[d.tipo].curto, produto: d.bip_resolucao || d.produto_visto, valorTexto: brl(valorDivergencia(c, d)) })),
  );
  const terminais: TerminalInfo[] = compras
    .map((c) => ({ nome: c.compra.terminal, itens: c.cupom.length, total: brl(c.cupom.reduce((s, l) => s + l.preco * l.qtd, 0)) }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <CelularFiscal
      usuario={usuario}
      saudacao={saudacao}
      chamados={chamados}
      resolvidosNaTela={resolvidosNaTela}
      terminais={terminais}
      inicial={inicial}
    />
  );
}
