'use client';

import { TelaEntrar } from '@/components/tema/TelaEntrar';
import { MARCA } from '@/tema/marca';

// Login do app do fiscal (celular): mesma tela do painel, com campos e botão maiores.
export function FormEntrarFiscal() {
  return (
    <TelaEntrar
      perfil="fiscal"
      titulo="App do fiscal"
      subtitulo={`Entre no turno para receber os chamados · ${MARCA.unidade}`}
      nota="Acesso exclusivo para fiscais"
      destino="/fiscal"
      movel
    />
  );
}
