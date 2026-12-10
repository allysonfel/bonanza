// EPI no açougue e nos setores de manipulação: a câmera vê cada pessoa na área
// e avisa quem está sem touca (rede de cabelo ou gorro de cozinha). Os dados vêm
// do motor de visão real (visao-ia/processar_epi.py): public/epi/<camera>/.

import { readFile } from 'node:fs/promises';
import path from 'node:path';


// Os dados.json do motor guardam caminhos de quando o painel ficava em aipbrasil.com/bonanza
// ("/bonanza/autoatendimento/..."). Aqui o app roda na raiz do domínio: tira o prefixo.
function semPrefixoAntigo(_chave: string, valor: unknown) {
  return typeof valor === 'string' && valor.startsWith('/bonanza/') ? valor.slice('/bonanza'.length) : valor;
}
import type { CameraEpi } from './epi-tipos';

export * from './epi-tipos';

export const CAMERAS_EPI = ['epi-sala-cortes', 'epi-acougue', 'epi-frios', 'epi-cozinha'];

export async function lerCameraEpi(id: string): Promise<CameraEpi | null> {
  if (!CAMERAS_EPI.includes(id)) return null;
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'public', 'epi', id, 'dados.json'), 'utf8'), semPrefixoAntigo) as CameraEpi;
  } catch {
    return null;
  }
}

export async function todasCamerasEpi(): Promise<CameraEpi[]> {
  return (await Promise.all(CAMERAS_EPI.map(lerCameraEpi))).filter((c): c is CameraEpi => c !== null);
}
