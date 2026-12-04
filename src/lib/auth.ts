// Autenticacao e autorizacao no servidor (Node.js). Nunca importar em Client Components.

import { scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { NextRequest, NextResponse } from 'next/server';
import {
  assinarTokenSessao,
  COOKIE_SESSAO,
  DURACAO_SESSAO_SEG,
  verificarTokenSessao,
  type Perfil,
  type UsuarioSessao,
} from '@/lib/auth-token';

type RegistroUsuario = UsuarioSessao & { hash: string };

const HASH_DUMMY = `scrypt:${'00'.repeat(16)}:${'00'.repeat(64)}`;

function lerUsuarios(): RegistroUsuario[] {
  const bruto = process.env.BONANZA_USUARIOS;
  if (!bruto) return [];
  try {
    const lista = JSON.parse(bruto) as unknown;
    if (!Array.isArray(lista)) return [];
    const validos: RegistroUsuario[] = [];
    for (const item of lista) {
      if (!item || typeof item !== 'object') continue;
      const u = item as Record<string, unknown>;
      if (
        typeof u.login === 'string' &&
        typeof u.nome === 'string' &&
        (u.perfil === 'central' || u.perfil === 'fiscal') &&
        typeof u.hash === 'string' &&
        (u.hash.startsWith('scrypt:') || u.hash.startsWith('scrypt$'))
      ) {
        validos.push({
          login: u.login.trim().toLowerCase(),
          nome: u.nome.trim(),
          perfil: u.perfil,
          hash: u.hash.trim(),
        });
      }
    }
    return validos;
  } catch {
    return [];
  }
}

function conferirHash(senha: string, hashArmazenado: string): boolean {
  const sep = hashArmazenado.startsWith('scrypt:') ? ':' : '$';
  const partes = hashArmazenado.split(sep);
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  const [, sal, esperadoHex] = partes;
  if (!sal || !esperadoHex || esperadoHex.length !== 128) return false;
  try {
    const derivado = scryptSync(senha, sal, 64);
    const esperado = Buffer.from(esperadoHex, 'hex');
    if (derivado.length !== esperado.length) return false;
    return timingSafeEqual(derivado, esperado);
  } catch {
    return false;
  }
}

/** Verifica login e senha em tempo constante. Retorna apenas dados seguros (sem hash). */
export function verificarCredenciais(loginBruto: string, senha: string): UsuarioSessao | null {
  const login = loginBruto.trim().toLowerCase();
  if (!login || !senha || login.length > 80 || senha.length > 200) {
    conferirHash(senha || 'x', HASH_DUMMY);
    return null;
  }
  const usuarios = lerUsuarios();
  const encontrado = usuarios.find((u) => u.login === login);
  const ok = conferirHash(senha, encontrado ? encontrado.hash : HASH_DUMMY);
  if (!encontrado || !ok) return null;
  return { login: encontrado.login, nome: encontrado.nome, perfil: encontrado.perfil };
}

/** Le e valida o cookie de sessao no servidor, confirmando que o usuario segue ativo na env. */
export async function obterSessao(): Promise<UsuarioSessao | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_SESSAO)?.value;
  const payload = await verificarTokenSessao(token);
  if (!payload) return null;
  const ativo = lerUsuarios().find((u) => u.login === payload.login && u.perfil === payload.perfil);
  if (!ativo) return null;
  return { login: ativo.login, nome: ativo.nome, perfil: ativo.perfil };
}

/** Exige usuario autenticado (e opcionalmente perfil especifico) em Server Components e layouts. */
export async function exigirSessao(perfis?: Perfil[]): Promise<UsuarioSessao> {
  const sessao = await obterSessao();
  if (!sessao) redirect('/entrar');
  if (perfis && !perfis.includes(sessao.perfil)) {
    redirect(sessao.perfil === 'fiscal' ? '/fiscal' : '/');
  }
  return sessao;
}

export async function gravarCookieSessao(res: NextResponse, usuario: UsuarioSessao): Promise<void> {
  const token = await assinarTokenSessao(usuario);
  res.cookies.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACAO_SESSAO_SEG,
  });
}

export function apagarCookieSessao(res: NextResponse): void {
  res.cookies.set(COOKIE_SESSAO, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/** Confere Origin contra Host em route handlers que mudam estado com cookie (regra §5). */
export function origemValida(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
