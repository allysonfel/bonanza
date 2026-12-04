// Freio de volume em memória (uma instância no Coolify): conta requisições por
// chave numa janela deslizante. Mesmo padrão da cooperativa-atendimento.
const contagens = new Map<string, number[]>();
let ultimaLimpeza = 0;

export function dentroDoLimite(chave: string, max: number, janelaMs = 60_000): { ok: boolean; esperarSeg: number; restam: number } {
  const agora = Date.now();
  // Limpeza oportunista: tira chaves sem uso há mais de 10 min.
  if (agora - ultimaLimpeza > 60_000) {
    ultimaLimpeza = agora;
    for (const [k, l] of contagens) if (!l.length || agora - l[l.length - 1] > 10 * 60_000) contagens.delete(k);
  }
  const l = (contagens.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  if (l.length >= max) {
    contagens.set(chave, l);
    return { ok: false, esperarSeg: Math.max(1, Math.ceil((l[0] + janelaMs - agora) / 1000)), restam: 0 };
  }
  l.push(agora);
  contagens.set(chave, l);
  return { ok: true, esperarSeg: 0, restam: max - l.length };
}

export function verificarBloqueio(chave: string, max: number, janelaMs: number): { bloqueado: boolean; esperarSeg: number } {
  const agora = Date.now();
  const l = (contagens.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  if (l.length >= max) {
    contagens.set(chave, l);
    return { bloqueado: true, esperarSeg: Math.max(1, Math.ceil((l[0] + janelaMs - agora) / 1000)) };
  }
  return { bloqueado: false, esperarSeg: 0 };
}

export function registrarFalha(chave: string, janelaMs: number): void {
  const agora = Date.now();
  const l = (contagens.get(chave) ?? []).filter((t) => agora - t < janelaMs);
  l.push(agora);
  contagens.set(chave, l);
}

export function limparChave(chave: string): void {
  contagens.delete(chave);
}

// IP do cliente: o Traefik do Coolify grava o IP real em x-real-ip e ACRESCENTA
// no fim do x-forwarded-for. O primeiro item do x-forwarded-for vem do cliente
// e pode ser inventado (driblaria o limite de login), então nunca usar.
// É dica para o freio, nunca identidade.
export function ipDe(headers: Headers): string {
  const real = headers.get('x-real-ip')?.trim();
  const fwd = headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  return (real || fwd || 'desconhecido').slice(0, 64);
}
