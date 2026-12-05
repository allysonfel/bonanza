// Freio de volume por IP (regra §6) + redirecionamento otimista de sessao separada (central vs fiscal).
// A autorizacao real tambem e conferida no servidor (layouts, paginas e route handlers).
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_CENTRAL, COOKIE_FISCAL, verificarTokenSessao } from '@/lib/auth-token';
import { dentroDoLimite, ipDe } from '@/lib/limiteRequisicoes';

const LIMITE_GERAL = 300;
const ROTAS_AUTH_API = ['/api/auth/entrar', '/api/auth/sair'];

function comCabecalhosLimite(res: NextResponse, restam: number): NextResponse {
  res.headers.set('RateLimit-Limit', String(LIMITE_GERAL));
  res.headers.set('RateLimit-Remaining', String(restam));
  return res;
}

export async function proxy(request: NextRequest) {
  const r = dentroDoLimite(`g:${ipDe(request.headers)}`, LIMITE_GERAL);
  if (!r.ok) {
    return new NextResponse('Muitas requisições. Aguarde um pouco e tente de novo.', {
      status: 429,
      headers: { 'Retry-After': String(r.esperarSeg), 'RateLimit-Limit': String(LIMITE_GERAL), 'RateLimit-Remaining': '0' },
    });
  }

  const { pathname } = request.nextUrl;

  if (ROTAS_AUTH_API.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`))) {
    return comCabecalhosLimite(NextResponse.next(), r.restam);
  }

  // Area do App do Fiscal (/fiscal e /fiscal/entrar) usa exclusivamente o cookie bonanza_fiscal.
  if (pathname === '/fiscal' || pathname.startsWith('/fiscal/')) {
    const sessaoFiscal = await verificarTokenSessao(request.cookies.get(COOKIE_FISCAL)?.value);
    const autenticadoFiscal = sessaoFiscal?.perfil === 'fiscal';

    if (pathname === '/fiscal/entrar') {
      if (autenticadoFiscal) {
        return comCabecalhosLimite(NextResponse.redirect(new URL('/fiscal', request.url)), r.restam);
      }
      return comCabecalhosLimite(NextResponse.next(), r.restam);
    }

    if (!autenticadoFiscal) {
      return comCabecalhosLimite(NextResponse.redirect(new URL('/fiscal/entrar', request.url)), r.restam);
    }

    return comCabecalhosLimite(NextResponse.next(), r.restam);
  }

  // Area do Painel Central (/, /entrar e demais rotas) usa exclusivamente o cookie bonanza_central.
  const sessaoCentral = await verificarTokenSessao(request.cookies.get(COOKIE_CENTRAL)?.value);
  const autenticadoCentral = sessaoCentral?.perfil === 'central';

  if (pathname === '/entrar') {
    if (autenticadoCentral) {
      return comCabecalhosLimite(NextResponse.redirect(new URL('/', request.url)), r.restam);
    }
    return comCabecalhosLimite(NextResponse.next(), r.restam);
  }

  if (!autenticadoCentral) {
    if (pathname.startsWith('/api/')) {
      return comCabecalhosLimite(NextResponse.json({ erro: 'Nao autenticado.' }, { status: 401 }), r.restam);
    }
    return comCabecalhosLimite(NextResponse.redirect(new URL('/entrar', request.url)), r.restam);
  }

  return comCabecalhosLimite(NextResponse.next(), r.restam);
}

export const config = {
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
