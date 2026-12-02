// EPI no açougue e nos setores de manipulação: a câmera vê cada pessoa na área
// e avisa quem está sem touca (rede de cabelo ou gorro de cozinha). Os dados vêm
// do motor de visão real (visao-ia/processar_epi.py): public/epi/<camera>/.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { CameraEpi } from './epi-tipos';

export * from './epi-tipos';

export const CAMERAS_EPI = ['epi-sala-cortes', 'epi-acougue', 'epi-frios', 'epi-cozinha'];

export async function lerCameraEpi(id: string): Promise<CameraEpi | null> {
  if (!CAMERAS_EPI.includes(id)) return null;
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'public', 'epi', id, 'dados.json'), 'utf8')) as CameraEpi;
  } catch {
    return null;
  }
}

export async function todasCamerasEpi(): Promise<CameraEpi[]> {
  return (await Promise.all(CAMERAS_EPI.map(lerCameraEpi))).filter((c): c is CameraEpi => c !== null);
}
