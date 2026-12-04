// Helpers puros de exibicao do usuario logado (seguro para Client Components).

import type { Perfil, UsuarioSessao } from '@/lib/auth-token';

export type { Perfil, UsuarioSessao };

export function primeiroNome(nome: string): string {
  const limpo = nome.trim();
  if (!limpo) return 'Bonanza';
  return limpo.split(/\s+/)[0];
}

export function iniciaisDe(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return 'US';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export function rotuloPerfil(perfil: Perfil): string {
  return perfil === 'central' ? 'Central' : 'Fiscal';
}

export function saudacaoHorario(nome: string, agora = new Date()): { titulo: string; dia: string } {
  const hora = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Recife' }).format(agora));
  const dia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Recife' }).format(agora);
  const periodo = hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite';
  return {
    titulo: `${periodo}, ${primeiroNome(nome)}`,
    dia: dia.charAt(0).toUpperCase() + dia.slice(1),
  };
}
