// Senhas trocadas pelos próprios usuários (primeiro acesso). Só roda no servidor (Node.js).
//
// Os usuários continuam definidos na variável BONANZA_USUARIOS (login, nome, perfil, hash
// da senha inicial e, opcionalmente, "trocar": true). Quando alguém cria a própria senha,
// o hash novo fica num arquivo JSON fora do Git, e passa a valer no lugar do hash inicial.
// Caminho: BONANZA_SENHAS_ARQUIVO (em produção, apontar para um volume persistente);
// sem a variável, usa .dados/senhas.json na pasta do app.
// O arquivo guarda só hash scrypt com sal, nunca a senha.

import { randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

type Registro = { hash: string; em: string };

function arquivo(): string {
  return process.env.BONANZA_SENHAS_ARQUIVO || path.join(/*turbopackIgnore: true*/ process.cwd(), '.dados', 'senhas.json');
}

function ler(): Record<string, Registro> {
  try {
    const dados = JSON.parse(readFileSync(/*turbopackIgnore: true*/ arquivo(), 'utf8')) as unknown;
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return {};
    const saida: Record<string, Registro> = {};
    for (const [k, v] of Object.entries(dados as Record<string, unknown>)) {
      const r = v as Partial<Registro> | null;
      if (r && typeof r.hash === 'string' && r.hash.startsWith('scrypt:')) saida[k] = { hash: r.hash, em: String(r.em ?? '') };
    }
    return saida;
  } catch {
    return {};
  }
}

/** Hash da senha criada pelo usuário, se houver. A chave é perfil:login. */
export function senhaTrocada(perfil: string, login: string): string | null {
  return ler()[`${perfil}:${login}`]?.hash ?? null;
}

export function gerarHash(senha: string): string {
  const sal = randomBytes(16).toString('hex');
  return `scrypt:${sal}:${scryptSync(senha, sal, 64).toString('hex')}`;
}

/** Grava a senha nova (escrita atômica, arquivo só legível pelo dono). Lança erro se não conseguir. */
export function gravarSenha(perfil: string, login: string, senha: string): void {
  const caminho = arquivo();
  mkdirSync(/*turbopackIgnore: true*/ path.dirname(caminho), { recursive: true, mode: 0o700 });
  const dados = ler();
  dados[`${perfil}:${login}`] = { hash: gerarHash(senha), em: new Date().toISOString() };
  const tmp = `${caminho}.${process.pid}.tmp`;
  writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify(dados, null, 1), { mode: 0o600 });
  renameSync(/*turbopackIgnore: true*/ tmp, caminho);
}

/** Regras da senha nova. Devolve a mensagem de erro, ou null se estiver boa. */
export function problemaNaSenha(nova: string, atual: string, login: string): string | null {
  if (nova.length < 10) return 'A senha nova precisa ter pelo menos 10 caracteres.';
  if (nova.length > 200) return 'A senha nova é longa demais.';
  if (!/[a-zA-Z]/.test(nova) || !/\d/.test(nova)) return 'Use letras e números na senha nova.';
  if (nova === atual) return 'A senha nova precisa ser diferente da senha atual.';
  if (nova.toLowerCase().includes(login.toLowerCase())) return 'A senha nova não pode conter o seu usuário.';
  return null;
}
