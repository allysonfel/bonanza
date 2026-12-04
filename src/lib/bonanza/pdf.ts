// Gerador de relatorio PDF 1.4 puro no navegador (zero dependencias externas).
// Usa Helvetica + WinAnsiEncoding para suportar acentos do portugues.

export type CartaoResumoPdf = { rotulo: string; valor: string; detalhe?: string };
export type ColunaPdf = { titulo: string; largura: number; alinhar?: 'left' | 'right' };

export type RelatorioPdf = {
  arquivo: string;
  titulo: string;
  subtitulo: string;
  resumo: CartaoResumoPdf[];
  colunas: ColunaPdf[];
  linhas: string[][];
};

const LARGURA_A4 = 595.28;
const ALTURA_A4 = 841.89;
const MARGEM = 36;
const LARGURA_UTIL = LARGURA_A4 - MARGEM * 2;

// Converte string UTF-16 para bytes WinAnsi (ISO-8859-1 / Windows-1252) escapados para literal PDF.
function escaparPdf(texto: string): string {
  let out = '';
  for (let i = 0; i < texto.length; i++) {
    const code = texto.charCodeAt(i);
    let b: number;
    if (code <= 0xff) {
      b = code;
    } else if (code === 0x2013 || code === 0x2014) {
      b = 0x2d; // hifen simples
    } else if (code === 0x2018 || code === 0x2019) {
      b = 0x27;
    } else if (code === 0x201c || code === 0x201d) {
      b = 0x22;
    } else if (code === 0x2022) {
      b = 0x95;
    } else if (code === 0x20ac) {
      b = 0x80;
    } else {
      b = 0x3f; // '?'
    }
    if (b === 0x28 || b === 0x29 || b === 0x5c) {
      out += '\\' + String.fromCharCode(b);
    } else if (b < 0x20 || b > 0x7e) {
      out += '\\' + b.toString(8).padStart(3, '0');
    } else {
      out += String.fromCharCode(b);
    }
  }
  return out;
}

// Estimativa simples de largura para Helvetica (em pontos) para truncar e alinhar a direita.
function larguraTexto(texto: string, tamanho: number, negrito = false): number {
  let soma = 0;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if ('ilI|.,:;!\' '.includes(c)) soma += 0.28;
    else if ('fjt()[]'.includes(c)) soma += 0.34;
    else if ('mwMW@'.includes(c)) soma += 0.84;
    else if (c >= 'A' && c <= 'Z') soma += 0.67;
    else if (c >= '0' && c <= '9') soma += 0.56;
    else soma += 0.52;
  }
  return soma * tamanho * (negrito ? 1.05 : 1);
}

function truncar(texto: string, larguraMax: number, tamanho: number, negrito = false): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (larguraTexto(limpo, tamanho, negrito) <= larguraMax) return limpo;
  let fim = limpo.length;
  while (fim > 1 && larguraTexto(limpo.slice(0, fim) + '...', tamanho, negrito) > larguraMax) {
    fim--;
  }
  return limpo.slice(0, fim).trimEnd() + '...';
}

const f2 = (n: number) => n.toFixed(2);

function textoCmd(x: number, y: number, texto: string, tamanho: number, fonte: 'F1' | 'F2', cor: [number, number, number]): string {
  return `BT /${fonte} ${f2(tamanho)} Tf ${cor[0]} ${cor[1]} ${cor[2]} rg 1 0 0 1 ${f2(x)} ${f2(y)} Tm (${escaparPdf(texto)}) Tj ET\n`;
}

function retanguloCmd(x: number, y: number, w: number, h: number, fill?: [number, number, number], stroke?: [number, number, number], lw = 0.6): string {
  let cmd = '';
  if (fill) cmd += `${fill[0]} ${fill[1]} ${fill[2]} rg `;
  if (stroke) cmd += `${stroke[0]} ${stroke[1]} ${stroke[2]} RG ${f2(lw)} w `;
  cmd += `${f2(x)} ${f2(y)} ${f2(w)} ${f2(h)} re `;
  cmd += fill && stroke ? 'B\n' : fill ? 'f\n' : 'S\n';
  return cmd;
}

function linhaCmd(x1: number, y1: number, x2: number, y2: number, cor: [number, number, number], lw = 0.6): string {
  return `${cor[0]} ${cor[1]} ${cor[2]} RG ${f2(lw)} w ${f2(x1)} ${f2(y1)} m ${f2(x2)} ${f2(y2)} l S\n`;
}

const COR_PRETO: [number, number, number] = [0.05, 0.06, 0.07];
const COR_CINZA: [number, number, number] = [0.38, 0.41, 0.44];
const COR_BORDA: [number, number, number] = [0.86, 0.88, 0.9];
const COR_FUNDO_SUAVE: [number, number, number] = [0.96, 0.97, 0.98];
const COR_CIANO: [number, number, number] = [0.04, 0.56, 0.58];
const COR_CAB_TABELA: [number, number, number] = [0.08, 0.09, 0.1];
const COR_BRANCO: [number, number, number] = [1, 1, 1];

function montarPdfBytes(relatorio: RelatorioPdf): Uint8Array {
  const paginas: string[] = [];
  const agora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());

  // Normaliza larguras das colunas para somar LARGURA_UTIL.
  const somaPesos = relatorio.colunas.reduce((s, c) => s + c.largura, 0) || 1;
  const larguras = relatorio.colunas.map((c) => (c.largura / somaPesos) * LARGURA_UTIL);

  let stream = '';
  let y = ALTURA_A4 - MARGEM;

  const iniciarPagina = (primeira: boolean) => {
    stream = '';
    y = ALTURA_A4 - MARGEM;

    // Barra superior de identidade
    stream += retanguloCmd(MARGEM, y - 3, LARGURA_UTIL, 3, COR_CIANO);
    y -= 20;
    stream += textoCmd(MARGEM, y, 'AIP | Bonanza', 13, 'F2', COR_PRETO);
    const rotuloDir = `Emitido em ${agora}`;
    const wDir = larguraTexto(rotuloDir, 8.5);
    stream += textoCmd(MARGEM + LARGURA_UTIL - wDir, y + 1, rotuloDir, 8.5, 'F1', COR_CINZA);
    y -= 13;
    stream += textoCmd(MARGEM, y, 'Painel de monitoramento inteligente · Loja Caruaru', 8.5, 'F1', COR_CINZA);
    y -= 10;
    stream += linhaCmd(MARGEM, y, MARGEM + LARGURA_UTIL, y, COR_BORDA, 0.7);
    y -= 18;

    if (primeira) {
      stream += textoCmd(MARGEM, y, truncar(relatorio.titulo, LARGURA_UTIL, 16, true), 16, 'F2', COR_PRETO);
      y -= 14;
      if (relatorio.subtitulo) {
        stream += textoCmd(MARGEM, y, truncar(relatorio.subtitulo, LARGURA_UTIL, 9.5), 9.5, 'F1', COR_CINZA);
        y -= 16;
      }

      if (relatorio.resumo.length > 0) {
        const qtd = relatorio.resumo.length;
        const gap = 8;
        const wCard = (LARGURA_UTIL - gap * (qtd - 1)) / qtd;
        const hCard = 46;
        const yCard = y - hCard;
        relatorio.resumo.forEach((c, idx) => {
          const xCard = MARGEM + idx * (wCard + gap);
          stream += retanguloCmd(xCard, yCard, wCard, hCard, COR_FUNDO_SUAVE, COR_BORDA, 0.6);
          stream += textoCmd(xCard + 8, yCard + hCard - 13, truncar(c.rotulo.toUpperCase(), wCard - 16, 7, true), 7, 'F2', COR_CINZA);
          stream += textoCmd(xCard + 8, yCard + 17, truncar(c.valor, wCard - 16, 13, true), 13, 'F2', COR_PRETO);
          if (c.detalhe) {
            stream += textoCmd(xCard + 8, yCard + 6, truncar(c.detalhe, wCard - 16, 7.2), 7.2, 'F1', COR_CINZA);
          }
        });
        y = yCard - 16;
      }
    }

    // Cabecalho da tabela
    const hCab = 20;
    const yCab = y - hCab;
    stream += retanguloCmd(MARGEM, yCab, LARGURA_UTIL, hCab, COR_CAB_TABELA);
    let x = MARGEM;
    relatorio.colunas.forEach((col, i) => {
      const w = larguras[i];
      const txt = truncar(col.titulo.toUpperCase(), w - 10, 7.2, true);
      const tx = col.alinhar === 'right' ? x + w - 5 - larguraTexto(txt, 7.2, true) : x + 5;
      stream += textoCmd(tx, yCab + 7, txt, 7.2, 'F2', COR_BRANCO);
      x += w;
    });
    y = yCab;
  };

  iniciarPagina(true);

  const hLinha = 18;
  const limiteRodape = MARGEM + 24;

  relatorio.linhas.forEach((linha, idx) => {
    if (y - hLinha < limiteRodape) {
      paginas.push(stream);
      iniciarPagina(false);
    }
    const yLinha = y - hLinha;
    if (idx % 2 === 1) {
      stream += retanguloCmd(MARGEM, yLinha, LARGURA_UTIL, hLinha, COR_FUNDO_SUAVE);
    }
    stream += linhaCmd(MARGEM, yLinha, MARGEM + LARGURA_UTIL, yLinha, COR_BORDA, 0.4);
    let x = MARGEM;
    relatorio.colunas.forEach((col, i) => {
      const w = larguras[i];
      const val = truncar(linha[i] ?? '', w - 10, 8);
      const tx = col.alinhar === 'right' ? x + w - 5 - larguraTexto(val, 8) : x + 5;
      stream += textoCmd(tx, yLinha + 6, val, 8, 'F1', COR_PRETO);
      x += w;
    });
    y = yLinha;
  });

  paginas.push(stream);

  // Adiciona rodape com numeracao em todas as paginas.
  const totalPaginas = paginas.length;
  const streamsFinais = paginas.map((conteudo, idx) => {
    const numPag = `Pagina ${idx + 1} de ${totalPaginas}`;
    const wNum = larguraTexto(numPag, 8);
    let rodape = linhaCmd(MARGEM, MARGEM + 14, MARGEM + LARGURA_UTIL, MARGEM + 14, COR_BORDA, 0.5);
    rodape += textoCmd(MARGEM, MARGEM + 4, 'AIP | Bonanza · Painel de monitoramento inteligente', 8, 'F1', COR_CINZA);
    rodape += textoCmd(MARGEM + LARGURA_UTIL - wNum, MARGEM + 4, numPag, 8, 'F1', COR_CINZA);
    return conteudo + rodape;
  });

  // Monta objetos PDF (1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, depois pares Page/Content).
  const objetos: string[] = [];
  const idsPaginas: number[] = [];

  // Placeholder para 1..4
  objetos.push('');
  objetos.push('');
  objetos.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  objetos.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  streamsFinais.forEach((st) => {
    const idConteudo = objetos.length + 1;
    objetos.push(`<< /Length ${st.length} >>\nstream\n${st}endstream`);
    const idPagina = objetos.length + 1;
    idsPaginas.push(idPagina);
    objetos.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f2(LARGURA_A4)} ${f2(ALTURA_A4)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idConteudo} 0 R >>`,
    );
  });

  objetos[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objetos[1] = `<< /Type /Pages /Kids [${idsPaginas.map((id) => `${id} 0 R`).join(' ')}] /Count ${idsPaginas.length} >>`;

  // Serializa com offsets exatos em bytes (ASCII puro ja que streams usam escapes octais).
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objetos.forEach((obj, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objetos.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return bytes;
}

export function baixarRelatorioPdf(relatorio: RelatorioPdf): void {
  const bytes = montarPdfBytes(relatorio);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = relatorio.arquivo.endsWith('.pdf') ? relatorio.arquivo : `${relatorio.arquivo}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
