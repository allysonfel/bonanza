import { NextResponse, type NextRequest } from 'next/server';
import { gravarCookieSessao, origemValida, verificarCredenciais } from '@/lib/auth';
import { ipDe, limparChave, registrarFalha, verificarBloqueio } from '@/lib/limiteRequisicoes';

const JANELA_MS = 15 * 60 * 1000; // 15 minutos
const MAX_TENTATIVAS_LOGIN = 5;
const MAX_TENTATIVAS_IP = 30;

export async function POST(request: NextRequest) {
  if (!origemValida(request)) {
    return NextResponse.json({ erro: 'Origem nao autorizada.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ erro: 'Dados invalidos.' }, { status: 400 });
  }

  const dados = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const login = typeof dados.login === 'string' ? dados.login.trim().toLowerCase() : '';
  const senha = typeof dados.senha === 'string' ? dados.senha : '';

  if (!login || !senha) {
    return NextResponse.json({ erro: 'Informe usuario e senha.' }, { status: 400 });
  }

  const ip = ipDe(request.headers);
  const chaveIpLogin = `login:${ip}:${login}`;
  const chaveIp = `login-ip:${ip}`;

  const bloqLogin = verificarBloqueio(chaveIpLogin, MAX_TENTATIVAS_LOGIN, JANELA_MS);
  const bloqIp = verificarBloqueio(chaveIp, MAX_TENTATIVAS_IP, JANELA_MS);
  if (bloqLogin.bloqueado || bloqIp.bloqueado) {
    const esperar = Math.max(bloqLogin.esperarSeg, bloqIp.esperarSeg);
    return NextResponse.json(
      { erro: 'Muitas tentativas sem sucesso. Aguarde alguns minutos e tente novamente.' },
      { status: 429, headers: { 'Retry-After': String(esperar) } },
    );
  }

  const usuario = verificarCredenciais(login, senha);
  if (!usuario) {
    registrarFalha(chaveIpLogin, JANELA_MS);
    registrarFalha(chaveIp, JANELA_MS);
    return NextResponse.json({ erro: 'Usuário ou senha incorretos.' }, { status: 401 });
  }

  limparChave(chaveIpLogin);
  const destino = usuario.perfil === 'fiscal' ? '/fiscal' : '/';
  const res = NextResponse.json({ ok: true, destino });
  await gravarCookieSessao(res, usuario);
  return res;
}
