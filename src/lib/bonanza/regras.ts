// Regras do motor de prevenção de perdas (protótipo, valores de demonstração).
// Cada regra cruza fontes (câmera, PDV, balança) e define a ação por faixa de risco.

import type { Acao, Fonte, TipoOcorrencia } from './dados';

export type Parametro = { id: string; rotulo: string; valor: number; unidade: string; min: number; max: number; passo: number; ajuda: string };

export type Regra = {
  id: string;
  tipo: TipoOcorrencia;
  nome: string;
  quando: string; // descrição em linguagem simples
  fontes: Fonte;
  ativa: boolean;
  parametros: Parametro[];
  /** Ação por faixa de risco: até 54, 55-79, 80+. */
  escada: [Acao, Acao, Acao];
};

export const REGRAS: Regra[] = [
  {
    id: 'r-qtd',
    tipo: 'quantidade_divergente',
    nome: 'Quantidade digitada x unidades contadas',
    quando: 'Cliente altera a quantidade de um item e a câmera conta mais unidades indo para a sacola.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [
      { id: 'dif', rotulo: 'Diferença mínima', valor: 1, unidade: 'unid.', min: 1, max: 5, passo: 1, ajuda: 'A partir de quantas unidades a mais o sistema reage.' },
      { id: 'qtdmax', rotulo: 'Quantidade que pede conferência sempre', valor: 6, unidade: 'unid.', min: 2, max: 20, passo: 1, ajuda: 'Quantidade digitada acima disso pede para bipar cada unidade (ou contar na câmera) mesmo sem divergência.' },
    ],
    escada: ['aviso_na_tela', 'fiscal_chamado', 'pagamento_retido'],
  },
  {
    id: 'r-semreg',
    tipo: 'item_nao_registrado',
    nome: 'Item sem bip',
    quando: 'Produto passa pela área do leitor para a sacola sem registro correspondente.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [
      { id: 'janela', rotulo: 'Tempo para o bip chegar', valor: 4, unidade: 's', min: 2, max: 10, passo: 1, ajuda: 'Espera o registro antes de considerar o item sem bip.' },
      { id: 'conf', rotulo: 'Confiança mínima da câmera', valor: 85, unidade: '%', min: 60, max: 99, passo: 1, ajuda: 'Abaixo disso, vai só para revisão, sem aviso ao cliente.' },
    ],
    escada: ['aviso_na_tela', 'fiscal_chamado', 'pagamento_retido'],
  },
  {
    id: 'r-troca',
    tipo: 'troca_de_codigo',
    nome: 'Produto diferente do código bipado',
    quando: 'A câmera reconhece um produto diferente (e mais caro) do código que foi registrado.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [{ id: 'difpreco', rotulo: 'Diferença de preço mínima', valor: 10, unidade: 'R$', min: 0, max: 100, passo: 5, ajuda: 'Diferenças pequenas (sabores, tamanhos) vão só para revisão.' }],
    escada: ['fiscal_chamado', 'fiscal_chamado', 'pagamento_retido'],
  },
  {
    id: 'r-horti',
    tipo: 'hortifruti_trocado',
    nome: 'Balança: produto escolhido x produto na imagem',
    quando: 'O item escolhido na tela da balança não é o que a câmera da balança vê.',
    fontes: 'camera+balanca',
    ativa: true,
    parametros: [{ id: 'sugestao', rotulo: 'Sugerir o produto certo na tela', valor: 1, unidade: 'sim/não', min: 0, max: 1, passo: 1, ajuda: 'Mostra os 3 produtos mais prováveis antes da lista completa (reduz erro sem intenção).' }],
    escada: ['aviso_na_tela', 'fiscal_chamado', 'fiscal_chamado'],
  },
  {
    id: 'r-peso',
    tipo: 'peso_divergente',
    nome: 'Peso na área de ensacamento',
    quando: 'O peso na área de ensacamento não bate com os itens registrados.',
    fontes: 'balanca',
    ativa: true,
    parametros: [{ id: 'tol', rotulo: 'Tolerância', valor: 120, unidade: 'g', min: 30, max: 500, passo: 10, ajuda: 'Diferença aceita antes de alertar (sacolas, variação de embalagem).' }],
    escada: ['aviso_na_tela', 'fiscal_chamado', 'fiscal_chamado'],
  },
  {
    id: 'r-carrinho',
    tipo: 'item_no_carrinho',
    nome: 'Item no carrinho ao finalizar',
    quando: 'Ao tocar em "Finalizar", a câmera ainda vê produto no carrinho ou no cesto de baixo.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [],
    escada: ['aviso_na_tela', 'aviso_na_tela', 'fiscal_chamado'],
  },
  {
    id: 'r-cancel',
    tipo: 'cancelamento_apos_ensacar',
    nome: 'Cancelamento com item na sacola',
    quando: 'Item cancelado na tela que não volta da sacola.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [],
    escada: ['fiscal_chamado', 'fiscal_chamado', 'pagamento_retido'],
  },
  {
    id: 'r-saida',
    tipo: 'saida_sem_pagar',
    nome: 'Saída sem concluir o pagamento',
    quando: 'Cliente deixa o terminal com sacolas e o pagamento não foi concluído.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [{ id: 'espera', rotulo: 'Tempo sem pagamento', valor: 20, unidade: 's', min: 5, max: 90, passo: 5, ajuda: 'Tempo depois de abrir a tela de pagamento.' }],
    escada: ['conferencia_na_saida', 'conferencia_na_saida', 'seguranca_avisada'],
  },
  {
    id: 'r-pdv-semreg',
    tipo: 'passou_sem_registrar',
    nome: 'Caixa: produto sem registro',
    quando: 'No caixa com operador, produto passa pelo leitor e vai para a sacola sem registro.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [{ id: 'repet', rotulo: 'Repetições no turno para avisar gerente na hora', valor: 3, unidade: 'vezes', min: 1, max: 10, passo: 1, ajuda: 'Uma vez pode ser erro; repetição no mesmo turno vira alerta imediato.' }],
    escada: ['revisao_gerente', 'revisao_gerente', 'revisao_gerente'],
  },
  {
    id: 'r-pdv-cancel',
    tipo: 'cancelamento_sem_cliente',
    nome: 'Caixa: cancelamento ou estorno sem cliente',
    quando: 'Cancelamento ou estorno registrado quando não há cliente no caixa.',
    fontes: 'camera+pdv',
    ativa: true,
    parametros: [],
    escada: ['revisao_gerente', 'revisao_gerente', 'revisao_gerente'],
  },
  {
    id: 'r-pdv-desc',
    tipo: 'desconto_fora_da_regra',
    nome: 'Caixa: desconto ou preço manual',
    quando: 'Preço alterado à mão sem promoção cadastrada.',
    fontes: 'pdv',
    ativa: true,
    parametros: [{ id: 'pct', rotulo: 'Desconto que dispara alerta', valor: 15, unidade: '%', min: 5, max: 50, passo: 5, ajuda: 'Acima disso, alerta mesmo com senha de fiscal.' }],
    escada: ['revisao_gerente', 'revisao_gerente', 'revisao_gerente'],
  },
  {
    id: 'r-alto',
    tipo: 'alto_valor_manuseio',
    nome: 'Área de alto valor',
    quando: 'Permanência longa e muitos itens retirados em bebidas, carnes, cosméticos e chocolates.',
    fontes: 'camera',
    ativa: true,
    parametros: [
      { id: 'perm', rotulo: 'Permanência', valor: 4, unidade: 'min', min: 1, max: 15, passo: 1, ajuda: 'Tempo parado na área.' },
      { id: 'itens', rotulo: 'Itens retirados', valor: 3, unidade: 'itens', min: 1, max: 10, passo: 1, ajuda: '' },
    ],
    escada: ['revisao_gerente', 'seguranca_avisada', 'seguranca_avisada'],
  },
  {
    id: 'r-saida-loja',
    tipo: 'saida_sem_caixa',
    nome: 'Saída sem passar pelo caixa',
    quando: 'Quem pegou produtos sai pela porta sem ter passado por nenhum caixa.',
    fontes: 'camera',
    ativa: true,
    parametros: [],
    escada: ['seguranca_avisada', 'seguranca_avisada', 'seguranca_avisada'],
  },
  {
    id: 'r-noite',
    tipo: 'fora_do_horario',
    nome: 'Movimento fora do horário',
    quando: 'Pessoa na loja, depósito ou câmara fria depois do fechamento.',
    fontes: 'camera',
    ativa: true,
    parametros: [],
    escada: ['seguranca_avisada', 'seguranca_avisada', 'seguranca_avisada'],
  },
];

/** Conferência de saída por sorteio ponderado (aleatória para todos, mais frequente para risco alto). */
export const CONFERENCIA_SAIDA = {
  sorteioBase: 2, // % das compras no autoatendimento
  sorteioRiscoMedio: 10,
  sorteioRiscoAlto: 35,
  explicacao:
    'Toda compra pode ser sorteada para uma conferência rápida de rotina (sem acusar ninguém). Compras com divergência ou com muitos itens alterados à mão têm chance maior. Assim a conferência é previsível para o cliente honesto e dissuasiva para quem tenta.',
};
