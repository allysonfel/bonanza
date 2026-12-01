// Freio de volume por IP (janela de 1 min), regra §6 da seguranca-logos.
// O protótipo não tem login nem banco: o proxy só segura rajada de requisições.
// Arquivos estáticos (vídeos, imagens, _next) ficam fora pelo matcher.
import { NextResponse, type NextRequest } from 'next/server';
import { dentroDoLimite, ipDe } from '@/lib/limiteRequisicoes';

const LIMITE_GERAL = 120;

export function proxy(request: NextRequest) {
  const r = dentroDoLimite(`g:${ipDe(request.headers)}`, LIMITE_GERAL);
  if (!r.ok) return new NextResponse('Muitas requisições. Aguarde um pouco e tente de novo.', { status: 429, headers: { 'Retry-After': String(r.esperarSeg) } });
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/|.*\\.[a-zA-Z0-9]+$).*)'],
};
