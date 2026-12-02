// Freio de volume por IP (janela de 1 min), regra §6 da seguranca-logos.
// O protótipo não tem login nem banco: o proxy só segura rajada de requisições.
// Arquivos estáticos (vídeos, imagens, _next) ficam fora pelo matcher.
import { NextResponse, type NextRequest } from 'next/server';
import { dentroDoLimite, ipDe } from '@/lib/limiteRequisicoes';

// 300/min: o Next pré-carrega cada link do menu a cada tela (~15 pedidos por
// página); com 120 a navegação rápida de uma demonstração era bloqueada (2026-12-01).
const LIMITE_GERAL = 300;

export function proxy(request: NextRequest) {
  const r = dentroDoLimite(`g:${ipDe(request.headers)}`, LIMITE_GERAL);
  if (!r.ok) return new NextResponse('Muitas requisições. Aguarde um pouco e tente de novo.', { status: 429, headers: { 'Retry-After': String(r.esperarSeg), 'RateLimit-Limit': String(LIMITE_GERAL), 'RateLimit-Remaining': '0' } });
  // Cabeçalhos padrão de limite (também mostram, em produção, que o freio está ativo)
  const res = NextResponse.next();
  res.headers.set('RateLimit-Limit', String(LIMITE_GERAL));
  res.headers.set('RateLimit-Remaining', String(r.restam));
  return res;
}

export const config = {
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
