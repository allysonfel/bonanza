import { NextResponse, type NextRequest } from 'next/server';
import { gravarCookieSessao, origemValida, verificarLogin } from '@/lib/auth';
import { gravarSenha, problemaNaSenha } from '@/lib/senhas';
import type { Perfil } from '@/lib/auth-token';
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
  // Primeiro acesso: a senha nova vem junto com a senha inicial (que é conferida de novo).
  const novaSenha = typeof dados.novaSenha === 'string' ? dados.novaSenha : '';
  const perfil: Perfil | null = dados.perfil === 'central' || dados.perfil === 'fiscal' ? dados.perfil : null;

  if (!perfil) {
    return NextResponse.json({ erro: 'Dados invalidos.' }, { status: 400 });
  }

  if (!login || !senha) {
    return NextResponse.json({ erro: 'Informe usuário e senha.' }, { status: 400 });
  }

  const ip = ipDe(request.headers);
  const chaveIpLogin = `login:${perfil}:${ip}:${login}`;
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

  const resultado = verificarLogin(login, senha, perfil);
  if (!resultado) {
    registrarFalha(chaveIpLogin, JANELA_MS);
    registrarFalha(chaveIp, JANELA_MS);
    return NextResponse.json({ erro: 'Usuário ou senha incorretos.' }, { status: 401 });
  }

  limparChave(chaveIpLogin);
  const { usuario, trocar } = resultado;

  if (trocar) {
    // Sem sessão até a pessoa criar a própria senha.
    if (!novaSenha) {
      return NextResponse.json({ ok: false, trocar: true });
    }
    const problema = problemaNaSenha(novaSenha, senha, usuario.login);
    if (problema) {
      return NextResponse.json({ ok: false, trocar: true, erro: problema }, { status: 400 });
    }
    try {
      gravarSenha(usuario.perfil, usuario.login, novaSenha);
    } catch {
      console.error('[auth] não foi possível gravar a senha nova');
      return NextResponse.json({ ok: false, trocar: true, erro: 'Não foi possível salvar a senha nova agora. Tente de novo em instantes.' }, { status: 500 });
    }
  }

  const destino = perfil === 'fiscal' ? '/fiscal' : '/';
  const res = NextResponse.json({ ok: true, destino });
  await gravarCookieSessao(res, usuario);
  return res;
}
