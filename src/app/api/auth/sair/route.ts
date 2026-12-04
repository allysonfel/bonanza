import { NextResponse, type NextRequest } from 'next/server';
import { apagarCookieSessao, origemValida } from '@/lib/auth';

export async function POST(request: NextRequest) {
  if (!origemValida(request)) {
    return NextResponse.json({ erro: 'Origem nao autorizada.' }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  apagarCookieSessao(res);
  return res;
}
