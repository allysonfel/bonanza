// Token de sessao assinado com HMAC-SHA256 via Web Crypto (roda no proxy e no servidor Node).

export type Perfil = 'central' | 'fiscal';

export type UsuarioSessao = {
  login: string;
  nome: string;
  perfil: Perfil;
};

export type PayloadSessao = UsuarioSessao & {
  exp: number; // timestamp em ms
};

export const COOKIE_CENTRAL = 'bonanza_central';
export const COOKIE_FISCAL = 'bonanza_fiscal';
export const DURACAO_SESSAO_SEG = 12 * 60 * 60; // 12 horas

export function nomeCookiePerfil(perfil: Perfil): string {
  return perfil === 'fiscal' ? COOKIE_FISCAL : COOKIE_CENTRAL;
}

function lerSegredo(): string {
  const segredo = process.env.SESSAO_SEGREDO ?? '';
  if (segredo.length < 32) {
    throw new Error('Configuracao invalida: SESSAO_SEGREDO precisa ter pelo menos 32 caracteres.');
  }
  return segredo;
}

function paraBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto: string): Uint8Array | null {
  try {
    const pad = texto.length % 4 === 0 ? '' : '='.repeat(4 - (texto.length % 4));
    const bin = atob(texto.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function chaveHmac(uso: 'sign' | 'verify'): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey('raw', enc.encode(lerSegredo()), { name: 'HMAC', hash: 'SHA-256' }, false, [uso]);
}

export async function assinarTokenSessao(usuario: UsuarioSessao): Promise<string> {
  const payload: PayloadSessao = {
    login: usuario.login,
    nome: usuario.nome,
    perfil: usuario.perfil,
    exp: Date.now() + DURACAO_SESSAO_SEG * 1000,
  };
  const corpoB64 = paraBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const chave = await chaveHmac('sign');
  const sig = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(corpoB64));
  return `${corpoB64}.${paraBase64Url(new Uint8Array(sig))}`;
}

export async function verificarTokenSessao(token: string | undefined): Promise<PayloadSessao | null> {
  if (!token || token.length > 2048) return null;
  const partes = token.split('.');
  if (partes.length !== 2) return null;
  const [corpoB64, sigB64] = partes;
  const sigBytes = deBase64Url(sigB64);
  if (!sigBytes || sigBytes.length !== 32) return null;

  try {
    const chave = await chaveHmac('verify');
    const valido = await crypto.subtle.verify(
      'HMAC',
      chave,
      sigBytes.buffer as ArrayBuffer,
      new TextEncoder().encode(corpoB64),
    );
    if (!valido) return null;
    const corpoBytes = deBase64Url(corpoB64);
    if (!corpoBytes) return null;
    const dados = JSON.parse(new TextDecoder().decode(corpoBytes)) as Partial<PayloadSessao>;
    if (
      typeof dados.login !== 'string' ||
      typeof dados.nome !== 'string' ||
      (dados.perfil !== 'central' && dados.perfil !== 'fiscal') ||
      typeof dados.exp !== 'number'
    ) {
      return null;
    }
    if (Date.now() >= dados.exp) return null;
    return { login: dados.login, nome: dados.nome, perfil: dados.perfil, exp: dados.exp };
  } catch {
    return null;
  }
}
