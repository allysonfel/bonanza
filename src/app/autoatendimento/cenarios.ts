// Roteiros da demonstração ao vivo do autoatendimento. Cada passo acontece
// em `t` segundos desde o início. A tela aplica os passos em ordem e mostra
// a reconciliação "o que a câmera viu" x "o que foi registrado".

export type Passo =
  | { t: number; tipo: 'bip'; sku: string; qtd?: number }
  | { t: number; tipo: 'quantidade'; sku: string; qtd: number }
  | { t: number; tipo: 'visto'; sku: string; qtd: number } // câmera conta +qtd unidades indo para a sacola
  | { t: number; tipo: 'balanca'; sku: string; kg: number; escolhido: string }
  | { t: number; tipo: 'tela'; mensagem: string | null; nivel?: 1 | 2 | 3 }
  | { t: number; tipo: 'evento'; texto: string; fonte: 'camera' | 'pdv' | 'balanca' | 'sistema' | 'equipe' }
  | { t: number; tipo: 'situacao'; situacao: Situacao }
  | { t: number; tipo: 'cancelar'; sku: string };

export type Situacao = 'normal' | 'divergencia' | 'aviso' | 'fiscal' | 'retido' | 'resolvido' | 'pago';

export type Cenario = { id: string; nome: string; descricao: string; passos: Passo[] };

export const CENARIOS: Cenario[] = [
  {
    id: 'quantidade',
    nome: 'Leva 10, bipa 1 e digita 6',
    descricao: 'O caso mais comum: o cliente bipa uma unidade, altera a quantidade para menos e leva o resto. A câmera conta cada unidade que vai para a sacola.',
    passos: [
      { t: 1, tipo: 'bip', sku: 'p01' },
      { t: 1.4, tipo: 'visto', sku: 'p01', qtd: 1 },
      { t: 2.6, tipo: 'bip', sku: 'p18' },
      { t: 3, tipo: 'visto', sku: 'p18', qtd: 1 },
      { t: 4.5, tipo: 'bip', sku: 'p03' },
      { t: 5.2, tipo: 'quantidade', sku: 'p03', qtd: 6 },
      { t: 5.6, tipo: 'evento', texto: 'Quantidade alterada manualmente: Cerveja lata 350 ml → 6', fonte: 'pdv' },
      { t: 6, tipo: 'visto', sku: 'p03', qtd: 2 },
      { t: 6.8, tipo: 'visto', sku: 'p03', qtd: 2 },
      { t: 7.6, tipo: 'visto', sku: 'p03', qtd: 2 },
      { t: 8.4, tipo: 'visto', sku: 'p03', qtd: 2 },
      { t: 9.2, tipo: 'visto', sku: 'p03', qtd: 2 },
      { t: 9.6, tipo: 'evento', texto: 'Câmera contou 10 latas indo para a sacola; registradas 6', fonte: 'camera' },
      { t: 9.8, tipo: 'situacao', situacao: 'divergencia' },
      { t: 10.4, tipo: 'tela', mensagem: 'Confira a quantidade de Cerveja lata 350 ml. Contamos 10 unidades na sacola e 6 no registro.', nivel: 1 },
      { t: 10.4, tipo: 'situacao', situacao: 'aviso' },
      { t: 10.5, tipo: 'evento', texto: 'Aviso na tela com a imagem do momento (nível 1, ninguém é abordado)', fonte: 'sistema' },
      { t: 14, tipo: 'quantidade', sku: 'p03', qtd: 10 },
      { t: 14.2, tipo: 'evento', texto: 'Cliente corrigiu para 10 unidades', fonte: 'pdv' },
      { t: 14.4, tipo: 'tela', mensagem: null },
      { t: 14.4, tipo: 'situacao', situacao: 'resolvido' },
      { t: 14.6, tipo: 'evento', texto: 'Divergência resolvida · R$ 17,16 recuperados sem intervenção', fonte: 'sistema' },
      { t: 17, tipo: 'situacao', situacao: 'pago' },
      { t: 17, tipo: 'evento', texto: 'Pagamento concluído', fonte: 'pdv' },
    ],
  },
  {
    id: 'sem-bip',
    nome: 'Item passa direto para a sacola',
    descricao: 'O café passa por cima do leitor sem bip. O cliente ignora o aviso e o fiscal recebe o vídeo de 10 segundos no celular.',
    passos: [
      { t: 1, tipo: 'bip', sku: 'p02' },
      { t: 1.4, tipo: 'visto', sku: 'p02', qtd: 1 },
      { t: 2.8, tipo: 'bip', sku: 'p10', qtd: 3 },
      { t: 3.4, tipo: 'visto', sku: 'p10', qtd: 3 },
      { t: 5, tipo: 'evento', texto: 'Produto reconhecido na mão: Café torrado 500 g', fonte: 'camera' },
      { t: 5.8, tipo: 'visto', sku: 'p06', qtd: 1 },
      { t: 6, tipo: 'evento', texto: 'Movimento do leitor para a sacola sem bip em 4 s', fonte: 'camera' },
      { t: 9.6, tipo: 'situacao', situacao: 'divergencia' },
      { t: 9.8, tipo: 'tela', mensagem: 'Parece que um item não foi registrado. Passe o Café torrado 500 g no leitor, por favor.', nivel: 1 },
      { t: 9.8, tipo: 'situacao', situacao: 'aviso' },
      { t: 10, tipo: 'evento', texto: 'Aviso na tela (nível 1)', fonte: 'sistema' },
      { t: 15, tipo: 'evento', texto: 'Cliente tocou em "Finalizar" sem registrar o item', fonte: 'pdv' },
      { t: 15.2, tipo: 'tela', mensagem: 'Um momento: um fiscal vai ajudar você a concluir a compra.', nivel: 2 },
      { t: 15.2, tipo: 'situacao', situacao: 'fiscal' },
      { t: 15.4, tipo: 'evento', texto: 'Fiscal recebe no celular: vídeo de 10 s + cupom + item faltante (nível 2)', fonte: 'sistema' },
      { t: 19, tipo: 'evento', texto: 'Fiscal no terminal: "Vou te ajudar a registrar o café"', fonte: 'equipe' },
      { t: 20, tipo: 'bip', sku: 'p06' },
      { t: 20.4, tipo: 'tela', mensagem: null },
      { t: 20.4, tipo: 'situacao', situacao: 'resolvido' },
      { t: 20.6, tipo: 'evento', texto: 'Item registrado · R$ 24,90 recuperados', fonte: 'sistema' },
      { t: 23, tipo: 'situacao', situacao: 'pago' },
      { t: 23, tipo: 'evento', texto: 'Pagamento concluído', fonte: 'pdv' },
    ],
  },
  {
    id: 'balanca',
    nome: 'Picanha pesada como banana',
    descricao: 'Na balança, o cliente escolhe "banana" e coloca picanha. A câmera da balança reconhece o produto e sugere o certo.',
    passos: [
      { t: 1, tipo: 'bip', sku: 'p15', qtd: 2 },
      { t: 1.5, tipo: 'visto', sku: 'p15', qtd: 2 },
      { t: 3, tipo: 'balanca', sku: 'p11', kg: 1.284, escolhido: 'p12' },
      { t: 3.2, tipo: 'evento', texto: 'Balança: 1,284 kg · cliente escolhe "Banana prata (kg)"', fonte: 'balanca' },
      { t: 3.6, tipo: 'evento', texto: 'Câmera da balança reconhece: Picanha bovina (confiança 96%)', fonte: 'camera' },
      { t: 4, tipo: 'situacao', situacao: 'divergencia' },
      { t: 4.4, tipo: 'tela', mensagem: 'Confira o produto na balança. Ele parece ser: Picanha bovina (kg). É isso?', nivel: 1 },
      { t: 4.4, tipo: 'situacao', situacao: 'aviso' },
      { t: 9, tipo: 'evento', texto: 'Cliente mantém "Banana prata" · diferença de R$ 94,90', fonte: 'pdv' },
      { t: 9.4, tipo: 'tela', mensagem: 'Aguarde um momento, um fiscal vai liberar sua compra.', nivel: 3 },
      { t: 9.4, tipo: 'situacao', situacao: 'retido' },
      { t: 9.6, tipo: 'evento', texto: 'Pagamento aguardando liberação do fiscal (nível 3, valor acima de R$ 50)', fonte: 'sistema' },
      { t: 14, tipo: 'evento', texto: 'Fiscal confere a balança e corrige o produto', fonte: 'equipe' },
      { t: 14.4, tipo: 'cancelar', sku: 'p12' },
      { t: 14.6, tipo: 'bip', sku: 'p11', qtd: 1.284 },
      { t: 14.8, tipo: 'tela', mensagem: null },
      { t: 14.8, tipo: 'situacao', situacao: 'resolvido' },
      { t: 15, tipo: 'evento', texto: 'Produto corrigido · R$ 94,90 recuperados', fonte: 'sistema' },
      { t: 18, tipo: 'situacao', situacao: 'pago' },
      { t: 18, tipo: 'evento', texto: 'Pagamento concluído', fonte: 'pdv' },
    ],
  },
  {
    id: 'troca',
    nome: 'Bipa sabonete, leva whisky',
    descricao: 'Código de um produto barato em cima de um produto caro. A câmera reconhece o produto real na mão.',
    passos: [
      { t: 1, tipo: 'bip', sku: 'p01', qtd: 2 },
      { t: 1.5, tipo: 'visto', sku: 'p01', qtd: 2 },
      { t: 3, tipo: 'bip', sku: 'p09' },
      { t: 3.1, tipo: 'evento', texto: 'Bip: Sabonete 85 g (R$ 2,49)', fonte: 'pdv' },
      { t: 3.3, tipo: 'evento', texto: 'Produto reconhecido na mão: Whisky 12 anos 1 L (confiança 94%)', fonte: 'camera' },
      { t: 3.6, tipo: 'visto', sku: 'p04', qtd: 1 },
      { t: 4, tipo: 'situacao', situacao: 'divergencia' },
      { t: 4.2, tipo: 'tela', mensagem: 'Aguarde um momento, um fiscal vai liberar sua compra.', nivel: 3 },
      { t: 4.2, tipo: 'situacao', situacao: 'retido' },
      { t: 4.4, tipo: 'evento', texto: 'Diferença de R$ 187,41 em item de alto valor: pagamento aguardando fiscal (nível 3)', fonte: 'sistema' },
      { t: 9, tipo: 'evento', texto: 'Fiscal confere a etiqueta: código de outro produto colado', fonte: 'equipe' },
      { t: 9.6, tipo: 'cancelar', sku: 'p09' },
      { t: 9.8, tipo: 'bip', sku: 'p04' },
      { t: 10, tipo: 'tela', mensagem: null },
      { t: 10, tipo: 'situacao', situacao: 'resolvido' },
      { t: 10.2, tipo: 'evento', texto: 'Ocorrência registrada com vídeo para o histórico do gerente', fonte: 'sistema' },
    ],
  },
  {
    id: 'normal',
    nome: 'Compra sem problema',
    descricao: 'A maioria das compras: tudo bate, nada aparece para o cliente nem para o fiscal.',
    passos: [
      { t: 1, tipo: 'bip', sku: 'p18' },
      { t: 1.4, tipo: 'visto', sku: 'p18', qtd: 1 },
      { t: 2.4, tipo: 'bip', sku: 'p02' },
      { t: 2.8, tipo: 'visto', sku: 'p02', qtd: 1 },
      { t: 3.8, tipo: 'bip', sku: 'p03', qtd: 6 },
      { t: 4, tipo: 'evento', texto: 'Quantidade 6 digitada para Cerveja lata 350 ml', fonte: 'pdv' },
      { t: 4.6, tipo: 'visto', sku: 'p03', qtd: 3 },
      { t: 5.4, tipo: 'visto', sku: 'p03', qtd: 3 },
      { t: 5.6, tipo: 'evento', texto: 'Câmera contou 6 latas: confere', fonte: 'camera' },
      { t: 6.6, tipo: 'balanca', sku: 'p12', kg: 0.912, escolhido: 'p12' },
      { t: 6.8, tipo: 'evento', texto: 'Balança: Banana prata · imagem confere', fonte: 'balanca' },
      { t: 9, tipo: 'situacao', situacao: 'pago' },
      { t: 9, tipo: 'evento', texto: 'Pagamento concluído · nenhuma divergência', fonte: 'pdv' },
    ],
  },
];
