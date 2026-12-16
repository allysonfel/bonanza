// Marca do cliente: é o único arquivo que muda de um cliente para outro.
// O resto do visual (cores, fontes, espaçamentos, peças) vem de tema/tokens.css e tema/pecas.css,
// iguais aos da central FUNDAC. Para um cliente novo: troque as logos em public/clientes/,
// os textos abaixo e, se quiser, a cor de destaque (padrão: ciano AIP).

export type MarcaCliente = {
  /** Nome curto do cliente (cabeçalho, login, títulos). */
  cliente: string;
  /** Unidade ou local monitorado. */
  unidade: string;
  /** Texto alternativo das logos. */
  nomeCompleto: string;
  /** Logo para fundo claro e para fundo escuro (PNG com fundo transparente). */
  logo: { claro: string; escuro: string };
  /**
   * Cor de destaque. `escuro` é usada no tema escuro e nas faixas de destaque;
   * `claro` é a versão mais escura, legível como texto sobre fundo branco.
   */
  destaque: { escuro: string; claro: string };
};

export const MARCA: MarcaCliente = {
  cliente: 'Bonanza',
  unidade: 'Loja Caruaru',
  nomeCompleto: 'Bonanza Supermercados',
  logo: { claro: '/clientes/bonanza-transparente.png', escuro: '/clientes/bonanza-contorno.png' },
  destaque: { escuro: '#5fd3ff', claro: '#0a7aa6' },
};

/** CSS que aplica a cor de destaque da marca por cima dos tokens (vai no <head>). */
export function cssDaMarca(m: MarcaCliente = MARCA): string {
  const ok = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#5fd3ff');
  return `:root{--aip-destaque:${ok(m.destaque.escuro)};--aip-destaque-claro:${ok(m.destaque.claro)}}`;
}
