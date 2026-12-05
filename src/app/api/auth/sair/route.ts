import { NextResponse, type NextRequest } from 'next/server';
import { apagarCookieSessao, origemValida } from '@/lib/auth';
import type { Perfil } from '@/lib/auth-token';

export async function POST(request: NextRequest) {
  if (!origemValida(request)) {
    return NextResponse.json({ erro: 'Origem nao autorizada.' }, { status: 403 });
  }
  let perfil: Perfil | null = null;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (body?.perfil === 'central' || body?.perfil === 'fiscal') perfil = body.perfil;
  } catch {
    perfil = null;
  }
  if (!perfil) {
    return NextResponse.json({ erro: 'Perfil invalido.' }, { status: 400 });
  }
  const res = NextResponse.json({ ok: true });
  apagarCookieSessao(res, perfil);
  return res;
}
