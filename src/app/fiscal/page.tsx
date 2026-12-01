import { TituloPagina, Secao, Aviso } from '@/components/bonanza/Comum';
import { CelularFiscal, type ChamadoFiscal, type ResolvidoNaTela, type TerminalInfo } from '@/components/bonanza/CelularFiscal';
import { pasta, todasCompras, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, brl } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

// Atendimento, nunca acusação: o fiscal ajuda a registrar.
const ORIENTACAO: Record<string, string> = {
  ITEM_SEM_BIP: 'Vá ao terminal e ofereça ajuda: “Acho que esse aqui não passou, posso registrar para você?”. Passe o produto e libere o pagamento.',
  ITENS_JUNTOS: 'Vá ao terminal: “Passaram dois juntos e entrou um, vou registrar o outro”. Registre a unidade que faltou e libere o pagamento.',
  ITEM_FORA_DO_FLUXO: 'Vá ao terminal e pergunte se o produto ao lado do leitor também vai: se sim, registre.',
  ITEM_NO_CESTO: 'Vá ao terminal e ajude a registrar o que ficou no cesto.',
  PRODUTO_DIFERENTE: 'Vá ao terminal e ofereça ajuda: “Parece que entrou outro produto no registro, posso conferir com você?”. Corrija o item no cupom e libere o pagamento.',
};

const PONTOS = [
  ['Notificação na hora', 'O chamado chega quando o cliente toca em Pagar sem corrigir o que a tela apontou. O celular vibra.'],
  ['Vídeo de 10 s', 'O fiscal vê o que aconteceu antes de chegar: sabe qual produto faltou e quanto vale.'],
  ['Resolver daqui', 'O fiscal vê o vídeo e libera o pagamento ou pede para o cliente registrar, sem ir até o terminal (modelo Fiscal Remoto, usado pelo Assaí). Só vai ao terminal quando precisa.'],
  ['Atendimento, não acusação', 'O pagamento fica aguardando o atendente, que ajuda a registrar. É o mesmo procedimento de quando a balança da sacola trava.'],
  ['Três toques', 'Quando precisa ir: ir até o terminal, cheguei, o que aconteceu. O tempo de atendimento e o resultado ficam no painel e medem o acerto de cada regra.'],
  ['Visão dos terminais', 'Em uma tela, o estado de cada autoatendimento: aguardando fiscal, cliente corrigiu na tela, compra normal.'],
];

export default async function Fiscal({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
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
    <div>
      <TituloPagina titulo="Celular do fiscal" descricao="O aplicativo do fiscal do autoatendimento. Os chamados chegam como notificação: toque nela, veja o vídeo, vá ao terminal e registre o que aconteceu. Experimente as abas Terminais e Histórico." />
      <div className="grid items-start gap-8 lg:grid-cols-[400px_1fr]">
        <CelularFiscal chamados={chamados} resolvidosNaTela={resolvidosNaTela} terminais={terminais} inicial={inicial} />
        <div className="space-y-6">
          <Secao titulo="Como o fiscal usa">
            <ul className="space-y-3">
              {PONTOS.map(([t, d]) => (
                <li key={t}>
                  <p className="text-sm font-semibold text-on-surface">{t}</p>
                  <p className="text-sm text-on-surface-variant">{d}</p>
                </li>
              ))}
            </ul>
          </Secao>
          <Aviso>Demonstração com os casos reais das compras analisadas: {chamados.length} chamados para o fiscal e {resolvidosNaTela.length} casos que o cliente resolveu sozinho na tela. O que você marcar aqui fica guardado neste navegador e aparece na página de cada caso. No piloto, o app recebe os chamados em tempo real (aplicativo instalado no celular da loja).</Aviso>
        </div>
      </div>
    </div>
  );
}
