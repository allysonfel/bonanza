'use client';

import { TelaEntrar } from '@/components/tema/TelaEntrar';
import { MARCA } from '@/tema/marca';

// Login do painel da loja, no padrão da central FUNDAC.
export function FormEntrar() {
  return (
    <TelaEntrar
      perfil="central"
      titulo="Central de monitoramento"
      subtitulo={`${MARCA.cliente} · ${MARCA.unidade}`}
      nota="Acesso restrito à equipe autorizada"
      destino="/"
    />
  );
}
