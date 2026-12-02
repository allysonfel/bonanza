import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { lerAvaliacao, lerAvaliacaoProduto, todasCompras } from '@/lib/bonanza/autoatendimento';

export const dynamic = 'force-dynamic';

const REFERENCIAS = [
  {
    nome: 'Everseen (Evercheck)',
    url: 'https://everseen.com/evercheck',
    o_que: 'Câmeras em cima do autoatendimento acompanham cada produto e comparam com o PDV. Usada pelo Walmart (“Missed Scan Detection”, mais de 1.000 lojas). Primeiro um aviso na tela para o cliente corrigir; o atendente só é chamado quando o pagamento começa sem correção. A empresa diz que 80% dos casos se resolvem sem atendente.',
    usamos: 'O ciclo inteiro: câmera x PDV, aviso na tela, fiscal só se o cliente for pagar sem corrigir.',
  },
  {
    nome: 'Intel Loss Prevention',
    url: 'https://github.com/intel-retail/loss-prevention',
    o_que: 'Projeto aberto da Intel para autoatendimento: 6 câmeras por terminal e os cenários de fraude encenados em vídeo num supermercado (Items-in-Basket, Hidden Items, Fake-Scan, Multi-Product). O lp-vlm usa IA de imagem para reconhecer o produto.',
    usamos: 'Os vídeos, os cenários (viraram nossas 4 regras), as câmeras por terminal e a IA de imagem quando a visão comum não basta (qual produto faltou, se ainda há produto no cesto).',
  },
];

const PILOTO = [
  ['Onde', '2 a 4 terminais de autoatendimento de 1 loja.'],
  ['Câmeras', '2 por terminal, em cima: uma vendo leitor e sacolas inteiros (a principal), outra vendo o cesto e o balcão ao lado. Câmeras IP comuns, a 10 quadros por segundo ou mais: nos testes, a 3 por segundo, o azeite passado rápido escapou.'],
  ['PDV', 'Os bips do autoatendimento em tempo real (integração com o fabricante do terminal ou leitura do log do PDV). É o ponto que define o prazo.'],
  ['Tela', 'O aviso aparece na tela do terminal (se o fabricante permitir) ou num monitor pequeno acima dele.'],
  ['Quanto tempo', '2 semanas só medindo (sem aviso) para calibrar, depois 4 semanas com aviso e fiscal.'],
  ['O que medir', 'Divergências por 100 compras, % corrigidas na tela, chamados ao fiscal e acerto (retorno do fiscal), e a perda do autoatendimento no balanço antes e depois.'],
];

const PRECISAMOS = [
  'Marca e modelo dos terminais de autoatendimento e do PDV (define como ler os bips em tempo real).',
  'Quantos terminais por loja e a foto de um deles de cima (para posicionar as câmeras).',
  'Perda do autoatendimento no balanço dos últimos meses, se houver.',
  'Quem é o fiscal do autoatendimento em cada turno.',
];

export default async function ComoFunciona() {
  const [compras, av, avProd] = await Promise.all([todasCompras(), lerAvaliacao(), lerAvaliacaoProduto()]);
  const margemProd = avProd?.margens?.['0.05'];
  const pctTrocas = margemProd && margemProd.trocas > 0 ? Math.round((margemProd.trocas_achadas / margemProd.trocas) * 100) : 0;
  const placar = compras.flatMap((c) => c.placar.itens);
  const extras = compras.reduce((s, c) => s + c.placar.extras.length, 0);
  const t = av?.total;
  const passReais = av?.compras.reduce((s, c) => s + c.passagens_reais, 0) ?? 0;
  const passAchadas = av?.compras.reduce((s, c) => s + c.passagens_achadas, 0) ?? 0;
  const passMais = av?.compras.reduce((s, c) => s + c.passagens_a_mais, 0) ?? 0;
  const perdidas = [...new Set(av?.compras.flatMap((c) => c.perdidas) ?? [])];
  const nPerdidas = av?.compras.reduce((s, c) => s + c.perdidas.length, 0) ?? 0;

  const TESTES: [string, string, string][] = [
    ['Fraudes encenadas', `${compras.length} compras reais em 2 terminais, conferidas à mão quadro a quadro`, `${placar.filter((p) => p.ok).length} de ${placar.length} apontadas no segundo certo; ${extras} aviso(s) a mais (inclusive na compra normal, que não teve nenhum).`],
    ['Passagens pelo leitor', t ? `${t.compras} compras, ${passReais} produtos passando pelo leitor` : '-', t ? `A câmera de cima viu ${passAchadas} de ${passReais}, nenhuma a mais${passMais ? ` (${passMais} a mais)` : ''}. Não viu: ${perdidas.join(', ') || 'nenhuma'}${nPerdidas > perdidas.length ? ` (nas ${nPerdidas} compras em que ele passa em 1 a 2 s, garrafa escura)` : ''}.` : '-'],
    ['Tira um produto do cupom', t ? `Para cada um dos ${t.produtos} produtos, o cupom sem ele (o vídeo não muda)` : '-', t ? `Apontou ${t.achados} de ${t.produtos} no produto certo, com ${t.avisos_errados} aviso(s) errado(s). Com o cupom completo: ${t.avisos_com_cupom_completo} aviso(s).` : '-'],
    ['Sem ajuste por cena', 'Mesma instalação do terminal e mesmos parâmetros para todas as compras', 'As compras 3 e 4 rodaram às cegas e mostraram 2 erros, corrigidos com regra geral (não por vídeo): na compra 3, bananas pesadas partidas em duas passagens (agora um sumiço breve de até 2,5 s não divide a passagem); na compra 4, maçã com reflexo no vidro contada como "dois juntos" (agora só conta como 2º item o produto que está perto da mão do cliente; as mãos vêm do MediaPipe, sem consultar a IA de imagem). A compra 6 foi a primeira de outro terminal, com outro ângulo de câmera, e também rodou às cegas: o leitor inteiro era detectado como pacote (agora a caixa que cobre quase toda a zona do leitor é tratada como o equipamento) e o catálogo de produtos aprendido em outro ângulo trocou a banana por salgadinho (agora cada terminal aprende só com as próprias compras). Depois das correções, as compras rodam sem aviso falso; falta confirmar numa compra nova. Produto no cesto: a IA de imagem olha o cesto no Pagar, sem foto de referência.'],
    ['Regras', '15 testes automáticos', 'Passou sem bip, dois juntos, deixado de lado, objeto da bancada, esquecido no cesto, correção pelo cliente e chamada do fiscal.'],
  ];

  return (
    <div>
      <TituloPagina titulo="Como funciona" descricao="Não inventamos o método: é o que a Everseen faz nos autoatendimentos do Walmart, com os cenários de fraude que a Intel publicou em código aberto." />

      <Secao titulo="De onde vem cada parte" className="mb-6">
        <Tabela
          cabecalho={['Referência', 'O que é', 'O que usamos']}
          linhas={REFERENCIAS.map((r) => [
            <a key="n" href={r.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
              {r.nome}
            </a>,
            <span key="o" className="text-xs leading-relaxed">{r.o_que}</span>,
            <span key="u" className="text-xs leading-relaxed">{r.usamos}</span>,
          ])}
        />
      </Secao>

      <Secao titulo="Testes feitos" className="mb-6" descricao="Motor rodando de verdade nos vídeos da Intel, 28/11/2026.">
        <Tabela
          cabecalho={['Teste', 'Base', 'Resultado']}
          linhas={TESTES.map(([t, b, r]) => [<span key="t" className="font-semibold">{t}</span>, <span key="b" className="text-xs">{b}</span>, <span key="r" className="text-xs leading-relaxed">{r}</span>])}
        />
      </Secao>

      {margemProd && (
        <Secao
          titulo="Conferência do produto (troca de etiqueta)"
          className="mb-6"
          descricao="Avaliação da comparação visual do recorte no leitor com o catálogo do terminal (margem 0,05)."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded border border-outline-variant bg-surface-container-lowest p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Cupom certo</p>
              <p className="mt-1 text-lg font-semibold text-on-surface">
                {margemProd.cupom_certo} passagens com {margemProd.avisos_errados} avisos errados
              </p>
              {margemProd.avisos_errados === 0 && <p className="mt-1 text-xs text-on-surface-variant">Nenhum cliente honesto recebeu aviso falso.</p>}
            </div>
            <div className="rounded border border-outline-variant bg-surface-container-lowest p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Trocas simuladas</p>
              <p className="mt-1 text-lg font-semibold text-on-surface">
                {margemProd.trocas_achadas} de {margemProd.trocas} trocas achadas ({pctTrocas}%)
              </p>
              <p className="mt-1 text-xs text-on-surface-variant">Comparação por impressões visuais ({avProd.modelo}).</p>
            </div>
          </div>
        </Secao>
      )}

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Secao titulo="Por que previne">
          <ul className="space-y-3 text-sm text-on-surface">
            <li>
              <b>O cliente vê que o sistema viu.</b> O aviso com o trecho da câmera aparece na hora: quem tentou desiste, quem errou corrige.
            </li>
            <li>
              <b>Ninguém é acusado.</b> O aviso é sobre o produto, não sobre a pessoa. O fiscal chega para ajudar a registrar.
            </li>
            <li>
              <b>O fiscal só vai quando vale a pena.</b> Em vez de vigiar 6 telas, ele recebe só o que o cliente não corrigiu, com o vídeo.
            </li>
            <li>
              <b>Instalação, não ajuste.</b> As áreas de cada câmera são marcadas uma vez quando o terminal é montado. Depois, qualquer compra roda igual.
            </li>
          </ul>
        </Secao>
        <Secao titulo="O que precisamos do Bonanza">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-on-surface">
            {PRECISAMOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </Secao>
      </div>

      <Secao titulo="Piloto" className="mb-6">
        <dl className="grid gap-3 sm:grid-cols-2">
          {PILOTO.map(([t, d]) => (
            <div key={t}>
              <dt className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{t}</dt>
              <dd className="text-sm text-on-surface">{d}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Aviso>Os vídeos são reais (encenados pela Intel num autoatendimento de supermercado, Pexels, licença livre). O cupom do PDV é simulado a partir da conferência manual, porque os vídeos não trazem o registro do caixa. No piloto, ele vem do PDV do Bonanza.</Aviso>
    </div>
  );
}
