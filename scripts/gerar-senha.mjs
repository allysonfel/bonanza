#!/usr/bin/env node
// Gera hash scrypt com sal para usar na variavel BONANZA_USUARIOS.
// Uso: node scripts/gerar-senha.mjs "sua-senha-forte"

import { randomBytes, scryptSync } from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

async function main() {
  let senha = process.argv[2];
  if (!senha) {
    const rl = readline.createInterface({ input, output });
    senha = await rl.question('Digite a senha: ');
    rl.close();
  }
  if (!senha || senha.length < 8) {
    console.error('Erro: informe uma senha com pelo menos 8 caracteres (recomendado 10+).');
    process.exit(1);
  }
  const sal = randomBytes(16).toString('hex');
  const derivado = scryptSync(senha, sal, 64).toString('hex');
  console.log(`scrypt:${sal}:${derivado}`);
}

main();
