// Freio de volume por IP (regra §6) + redirecionamento otimista de sessao/perfil.
// A autorizacao real tambem e conferida no servidor (layouts, paginas e route handlers).
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_SESSAO, verificarTokenSessao } from '@/lib/auth-token';
import { dentroDoLimite, ipDe } from '@/lib/limiteRequisicoes';

const LIMITE_GERAL = 300;
const ROTAS_PUBLICAS = ['/entrar', '/api/auth/entrar', '/api/auth/sair'];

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
  const token = request.cookies.get(COOKIE_SESSAO)?.value;
  const sessao = await verificarTokenSessao(token);

  if (pathname === '/entrar') {
    if (sessao) {
      const destino = sessao.perfil === 'fiscal' ? '/fiscal' : '/';
      return comCabecalhosLimite(NextResponse.redirect(new URL(destino, request.url)), r.restam);
    }
    return comCabecalhosLimite(NextResponse.next(), r.restam);
  }

  if (ROTAS_PUBLICAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`))) {
    return comCabecalhosLimite(NextResponse.next(), r.restam);
  }

  if (!sessao) {
    if (pathname.startsWith('/api/')) {
      return comCabecalhosLimite(NextResponse.json({ erro: 'Nao autenticado.' }, { status: 401 }), r.restam);
    }
    return comCabecalhosLimite(NextResponse.redirect(new URL('/entrar', request.url)), r.restam);
  }

  // Perfil fiscal acessa apenas /fiscal.
  if (sessao.perfil === 'fiscal' && pathname !== '/fiscal' && !pathname.startsWith('/fiscal/')) {
    if (pathname.startsWith('/api/')) {
      return comCabecalhosLimite(NextResponse.json({ erro: 'Acesso negado.' }, { status: 403 }), r.restam);
    }
    return comCabecalhosLimite(NextResponse.redirect(new URL('/fiscal', request.url)), r.restam);
  }

  return comCabecalhosLimite(NextResponse.next(), r.restam);
}

export const config = {
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
