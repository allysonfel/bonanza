import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Secao, Tabela } from '@/components/bonanza/Comum';

function Numero({ valor, texto, fonte }: { valor: string; texto: string; fonte: string }) {
  return (
    <Card>
      <p className="text-3xl font-semibold tabular-nums text-on-surface">{valor}</p>
      <p className="mt-1 text-sm text-on-surface">{texto}</p>
      <p className="mt-2 text-[11px] text-on-surface-variant">{fonte}</p>
    </Card>
  );
}

function Camada({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary">{n}</span>
      <div className="min-w-0">
        <h3 className="text-base font-bold text-on-surface">{titulo}</h3>
        <div className="mt-1 space-y-1.5 text-sm leading-relaxed text-on-surface-variant">{children}</div>
      </div>
    </div>
  );
}

const FRAUDES: [string, string, string, string][] = [
  ['Quantidade digitada menor', 'Bipa 1, digita 6, leva 10', 'Câmera conta unidades indo para a sacola x quantidade no registro', 'Câmera + terminal'],
  ['Item sem bip', 'Passa o produto por cima do leitor, ou direto para a sacola', 'Câmera vê o produto na mão e o movimento até a sacola, sem bip em até 4 s', 'Câmera + terminal'],
  ['Troca de código', 'Etiqueta de sabonete colada no whisky; bipa outro produto igual mais barato', 'Câmera reconhece o produto na mão e compara com o código bipado', 'Câmera + terminal'],
  ['Hortifrúti trocado ("truque da banana")', 'Escolhe banana na balança e pesa carne ou castanha', 'Câmera da balança reconhece o produto; tela sugere o certo', 'Câmera + balança'],
  ['Peso divergente', 'Coloca mais coisa na sacola do que registrou', 'Balança da área de ensacamento x peso esperado dos itens', 'Balança'],
  ['Item no carrinho', 'Volume grande ou cesto de baixo "esquecido"', 'Câmera vê produto no carrinho ao tocar em Finalizar', 'Câmera + terminal'],
  ['Cancelado e ensacado', 'Bipa, ensaca e cancela o item depois', 'Cancelamento sem o item voltar da sacola', 'Câmera + terminal'],
  ['Saída sem pagar', 'Registra tudo e sai sem concluir o pagamento', 'Cliente deixa o terminal com sacolas e pagamento aberto', 'Câmera + terminal'],
  ['Conivência no caixa', 'Operador passa produto sem registrar para conhecido', 'Item sem registro no caixa + operador fora da curva', 'Câmera + PDV'],
  ['Estorno/cancelamento fraudulento', 'Cancela cupom ou estorna sem cliente presente', 'Cancelamento/estorno sem pessoa do lado do cliente', 'Câmera + PDV'],
  ['Desconto manual', 'Preço alterado à mão sem promoção', 'Desconto fora da regra e da média do operador', 'PDV'],
  ['Furto no salão', 'Esconde produto de alto valor e sai pela entrada', 'Permanência e retirada em áreas de alto valor; saída sem passar por caixa', 'Câmeras do salão'],
];

export default function EstrategiaPage() {
  return (
    <div className="max-w-5xl">
      <TituloPagina
        titulo="Como funciona"
        descricao="A pesquisa por trás do protótipo e a estratégia proposta para o Bonanza: o que causa a perda, o que funciona no mundo, o que a AIP já tem pronto e como começar."
      />

      <h2 className="mb-3 text-lg font-bold text-on-surface">1. O tamanho do problema</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Numero valor="R$ 42,1 bi" texto="perdas do varejo brasileiro em 2025 (+15,3% no ano)" fonte="Pesquisa ABRAPPE de Prevenção de Perdas, 9ª edição" />
        <Numero valor="2,8% a 3,3%" texto="do faturamento perdido em supermercados convencionais e de vizinhança" fonte="ABRAPPE, 9ª edição" />
        <Numero valor="+22%" texto="de perdas no primeiro ano após instalar autoatendimento (33% acima de lojas sem)" fonte="Self-Checkout Loss Report 2026, ECR Retail Loss / Univ. de Leicester, 39 varejistas" />
        <Numero valor="1% a 4,8%" texto="das compras no autoatendimento têm algum item não registrado" fonte="ECR Retail Loss 2026" />
      </div>
      <p className="mt-3 text-sm text-on-surface-variant">
        Ponto importante dos estudos: boa parte da perda no autoatendimento é <strong className="text-on-surface">erro sem intenção</strong> (as empresas estimam entre 6% e 80% como furto; um levantamento com 93 varejistas chegou a 43%). Por isso a resposta não pode ser só segurança: precisa corrigir o erro na hora e reservar a abordagem para quem insiste.
      </p>

      <h2 className="mb-3 mt-10 text-lg font-bold text-on-surface">2. Onde a perda acontece e como detectar</h2>
      <Card>
        <Tabela cabecalho={['Situação', 'Como acontece', 'Como a AIP detecta', 'Fonte']} linhas={FRAUDES.map((f) => f.map((c, i) => (i === 0 ? <strong key={i}>{c}</strong> : c)))} />
      </Card>
      <p className="mt-3 text-sm text-on-surface-variant">
        A ideia central: <strong className="text-on-surface">cruzar o que aconteceu (câmera) com o que foi registrado (terminal/PDV) e com o que foi pesado (balança)</strong>. Cada fonte sozinha erra muito; juntas, a divergência tem valor em reais, vídeo e cupom, e dá para agir em segundos.
      </p>

      <h2 className="mb-4 mt-10 text-lg font-bold text-on-surface">3. A estratégia em cinco camadas</h2>
      <Card className="space-y-6">
        <Camada n={1} titulo="Desenho que evita o erro (custo quase zero)">
          <p>Regra de quantidade: acima de X unidades digitadas, o terminal pede para bipar cada uma, ou a câmera confirma a contagem. Balança mostra primeiro os 3 produtos que a câmera reconheceu, em vez da lista inteira (fornecedores relatam o erro de escolha caindo de ~15% para ~3%). Monitor acima do terminal mostrando a própria imagem do cliente. Itens de alto valor com etiqueta antifurto e fiscal posicionado com visão das telas.</p>
        </Camada>
        <Camada n={2} titulo="Detecção em tempo real em cada terminal">
          <p>Uma câmera simples acima de cada autoatendimento (e a das balanças). A IA da AIP reconhece o produto na mão, conta unidades indo para a sacola e compara com o registro e com o peso. Nos caixas com operador, a mesma lógica pega produto que passa sem registro.</p>
        </Camada>
        <Camada n={3} titulo="Resposta proporcional ao risco">
          <p>
            <strong className="text-on-surface">Nível 1 · aviso na tela</strong> com a imagem do momento, pedindo conferência (o estudo da ECR mostra autocorreção em mais de 80% dos casos). <strong className="text-on-surface">Nível 2 · fiscal</strong> recebe no celular o vídeo de 10 s e o cupom e vai &quot;ajudar&quot;. <strong className="text-on-surface">Nível 3 · pagamento aguarda liberação</strong>, como já acontece com bebida alcoólica. Mais uma{' '}
            <strong className="text-on-surface">conferência de saída por sorteio ponderado</strong>: qualquer compra pode ser sorteada (rotina, sem acusação), com chance maior para compras de risco.
          </p>
        </Camada>
        <Camada n={4} titulo="Investigação com evidência">
          <p>Cada ocorrência guarda vídeo + cupom + linha do tempo. Relatórios de exceções do PDV por operador (cancelamentos, estornos, quantidade manual, descontos) mostram quem foge da média da loja, para investigar furto interno e conivência. No salão: áreas de alto valor, saída sem passar por caixa e movimento fora do horário, tudo por comportamento.</p>
        </Camada>
        <Camada n={5} titulo="Gestão e aprendizado">
          <p>O gerente classifica cada ocorrência (perda, erro sem intenção, falso alerta). Isso treina a IA, ajusta as regras e mede o resultado em reais: valor detectado, recuperado na hora, taxa de autocorreção, precisão e perda por loja, terminal, tipo e horário.</p>
        </Camada>
      </Card>

      <h2 className="mb-3 mt-10 text-lg font-bold text-on-surface">4. O que a AIP já tem pronto e reaproveita</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Secao titulo="Motor de visão (AIP Visão)">
          <ul className="list-disc space-y-1 pl-5 text-sm text-on-surface-variant">
            <li>Detecção de pessoas e objetos (RF-DETR) e rastreio com IDs estáveis (OC-SORT + costura + reidentificação por aparência).</li>
            <li>Zonas e linhas de contagem configuráveis por câmera, ocupação e permanência: base de &quot;área do leitor&quot;, &quot;sacola&quot;, &quot;alto valor&quot; e &quot;saída&quot;.</li>
            <li>Entrega ao vivo para o painel por WebSocket, com caminho de cada pessoa (saída sem passar por caixa).</li>
            <li>Já testado com vídeos de caixa e autoatendimento de hipermercado.</li>
          </ul>
        </Secao>
        <Secao titulo="Painel, alertas e produtos AIP">
          <ul className="list-disc space-y-1 pl-5 text-sm text-on-surface-variant">
            <li>Painel web com perfis de acesso, modo claro/escuro e celular (base do Shopping Caruaru).</li>
            <li>Alertas, ocorrências com registro de ação e exportação CSV.</li>
            <li>&quot;Pergunte à AIP&quot;: o gerente pergunta em português (&quot;qual terminal mais perdeu essa semana?&quot;).</li>
            <li>Já previstos na proposta do Bonanza: ruptura de gôndola, filas, fluxo/conversão e lista de restrição (opcional, com validação jurídica).</li>
          </ul>
        </Secao>
      </div>

      <h3 className="mb-3 mt-6 text-base font-bold text-on-surface">Peças abertas que a pesquisa no GitHub trouxe</h3>
      <Card>
        <Tabela
          cabecalho={['Projeto', 'O que é', 'Licença', 'Como usamos']}
          linhas={[
            [<strong key="a">intel-retail/loss-prevention</strong>, 'Referência da Intel para prevenção de perdas no autoatendimento: 6 cenários (item no cesto, item escondido, falso bip, vários produtos, troca de produto, conivência) e vídeos encenados no Pexels', 'Apache 2.0 (código) e Pexels (vídeos)', 'Mesmos cenários do nosso motor; os vídeos deles viraram nossos casos reais'],
            [<strong key="b">Grounding DINO</strong>, 'Detector que encontra objetos descritos em texto (“produto”, “garrafa”, “mão”, “sacola”) sem treino específico', 'Apache 2.0', 'Produto na mão, no cesto, no balcão e na sacola'],
            [<strong key="c">CLIP</strong>, 'Modelo que compara imagem com texto', 'MIT', 'Reconhecer o produto no prato da balança'],
            [<strong key="d">RF-DETR + OC-SORT</strong>, 'Detecção e rastreio de pessoas (já no motor AIP)', 'Apache 2.0 / MIT', 'Pessoas, filas, permanência e saídas'],
            [<strong key="e">RetailS / PoseLift</strong>, 'Bases de furto real e encenado em loja, só com esqueletos de pose', 'Uso comercial sob consulta à universidade', 'Referência para detectar ocultação no salão (a negociar)'],
            [<strong key="f">RetailAction (Standard AI)</strong>, '41 h de vídeo de loja com “pegou / devolveu / tocou” no produto', 'Proprietária', 'Só referência; não usamos'],
          ]}
        />
        <p className="mt-3 text-sm text-on-surface-variant">
          Veja o motor rodando nesses vídeos em{' '}
          <Link href="/gravacoes" className="font-semibold text-primary hover:underline">
            Gravações
          </Link>
          .
        </p>
      </Card>

      <h2 className="mb-3 mt-10 text-lg font-bold text-on-surface">5. O que precisamos do Bonanza</h2>
      <Card>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-on-surface-variant">
          <li>
            <strong className="text-on-surface">Sistema do autoatendimento e do PDV</strong> (fabricante/versão): é por ele que recebemos cada bip, quantidade alterada, cancelamento e pagamento em tempo real, e enviamos o aviso para a tela. É o ponto que define o prazo da integração.
          </li>
          <li>
            <strong className="text-on-surface">Câmeras</strong>: uma simples acima de cada terminal de autoatendimento, olhando de cima para baixo o leitor e a área da sacola (como no caso real “Duas latas, um bip”). Nos testes, a câmera atrás do cliente perde produto escondido pela mão; a de cima não. As dos caixas e do salão podem ser as atuais se tiverem bom ângulo.
          </li>
          <li>
            <strong className="text-on-surface">Balanças</strong>: se têm câmera/saída de dados e se a área de ensacamento tem balança.
          </li>
          <li>
            <strong className="text-on-surface">Números de base</strong>: perdas por loja e categoria (balanço), participação do autoatendimento nas vendas e os itens mais furtados.
          </li>
        </ul>
      </Card>

      <h2 className="mb-3 mt-10 text-lg font-bold text-on-surface">6. Cuidados jurídicos (desenho do produto)</h2>
      <Card>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-on-surface-variant">
          <li>
            <strong className="text-on-surface">Abordagem</strong>: o STJ aceita a abordagem por suspeita, mas condena a vexatória (ex.: indenização em 2025 por abordagem ríspida a uma adolescente; tribunais estaduais com valores de R$ 5 mil a R$ 10 mil). Por isso o sistema nunca acusa, a mensagem pede conferência, o fiscal vai &quot;ajudar&quot; e a decisão final é sempre humana, com o vídeo em mãos.
          </li>
          <li>
            <strong className="text-on-surface">LGPD</strong>: o protótipo não usa reconhecimento facial (a ANPD trata biometria como dado sensível e o tema está entre as prioridades de fiscalização). Tudo é por comportamento e por item. Placas de aviso, retenção curta dos clipes (ex.: 30 dias, salvo ocorrência confirmada) e relatório de impacto antes de ir para produção.
          </li>
          <li>
            <strong className="text-on-surface">Operadores</strong>: indicadores de exceção servem para investigar com vídeo, nunca como prova sozinhos.
          </li>
        </ul>
      </Card>

      <h2 className="mb-3 mt-10 text-lg font-bold text-on-surface">7. Piloto recomendado</h2>
      <Card>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-on-surface-variant">
          <li>
            <strong className="text-on-surface">1 loja, 4 a 6 terminais de autoatendimento + 2 caixas</strong>, com integração ao sistema do terminal.
          </li>
          <li>
            <strong className="text-on-surface">2 semanas só medindo</strong> (detecta e registra, sem aviso ao cliente): mostra a perda real, em reais, por tipo e horário.
          </li>
          <li>
            <strong className="text-on-surface">4 semanas com a escada de resposta ligada</strong>: mede autocorreção, valor recuperado, falsos alertas e tempo do fiscal.
          </li>
          <li>
            <strong className="text-on-surface">Comparação com o balanço</strong> da loja e decisão de expansão com o retorno calculado.
          </li>
        </ol>
        <p className="mt-4 text-sm text-on-surface-variant">
          No protótipo:{' '}
          <Link href="/autoatendimento" className="font-semibold text-primary hover:underline">
            veja o caso &quot;leva 10, bipa 1 e digita 6&quot; acontecendo
          </Link>
          .
        </p>
      </Card>

      <h2 className="mb-3 mt-10 text-lg font-bold text-on-surface">Fontes</h2>
      <ul className="list-disc space-y-1 pl-5 text-xs text-on-surface-variant">
        <li>
          <a className="text-primary hover:underline" href="https://gironews.com/negocios/varejo-brasileiro-registra-r-421-bilhoes-em-perdas-no-ano-de-2025/" target="_blank" rel="noreferrer">
            ABRAPPE 9ª edição: varejo registra R$ 42,1 bi em perdas em 2025 (GiroNews)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://kpmg.com/br/pt/insights/2026/01/pesquisa-abrappe.html" target="_blank" rel="noreferrer">
            Pesquisa ABRAPPE (KPMG)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://le.ac.uk/news/2026/june/retail-loss-self-checkout" target="_blank" rel="noreferrer">
            Universidade de Leicester: Self-Checkout Loss Report 2026 (ECR Retail Loss)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.thegrocer.co.uk/news/self-checkouts-increase-store-losses-by-22-in-first-year-major-study-finds/720246.article" target="_blank" rel="noreferrer">
            The Grocer: self-checkouts aumentam perdas em 22% no primeiro ano
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.ncrvoyix.com/newsroom/new-report-reveals-the-extent-of-losses-from-self-checkout-and-identifies-practical-ways-to-manage-it" target="_blank" rel="noreferrer">
            ECR/NCR 2018: Self-Checkout in Retail, Measuring the Loss
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.supermarketnews.com/technology/cracking-code-self-checkout" target="_blank" rel="noreferrer">
            Supermarket News: reconhecimento de hortifrúti na balança (erro de 15% para 3%, dado do fornecedor)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.ncr.com/resources/blog/how-to-reduce-shrink-at-self-checkout-with-visual-ai" target="_blank" rel="noreferrer">
            NCR: IA visual no autoatendimento
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://techcrunch.com/2023/05/11/everseen-raises-over-70m-for-ai-tech-to-spot-potential-retail-theft" target="_blank" rel="noreferrer">
            TechCrunch: Everseen e os limites de medir a precisão desses sistemas
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.dizerodireito.com.br/2025/06/supermercado-deve-pagar-indenizacao-por.html" target="_blank" rel="noreferrer">
            Dizer o Direito: STJ, supermercado indeniza por abordagem vexatória (2025)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.migalhas.com.br/depeso/447652/reconhecimento-facial-no-varejo-e-os-limites-juridicos-da-vigilancia" target="_blank" rel="noreferrer">
            Migalhas: reconhecimento facial no varejo e LGPD
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://github.com/intel-retail/loss-prevention" target="_blank" rel="noreferrer">
            GitHub: intel-retail/loss-prevention (Apache 2.0)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://github.com/TeCSAR-UNCC/RetailS" target="_blank" rel="noreferrer">
            GitHub: RetailS, base de furto em loja por pose (UNC Charlotte)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://huggingface.co/IDEA-Research/grounding-dino-tiny" target="_blank" rel="noreferrer">
            Grounding DINO tiny (Apache 2.0)
          </a>
        </li>
        <li>
          <a className="text-primary hover:underline" href="https://www.cbc.ca/lite/story/1.6899677" target="_blank" rel="noreferrer">
            CBC: conferência de cupom e reação dos clientes
          </a>
        </li>
      </ul>
    </div>
  );
}
