// Validacao de segredos obrigatorios ao subir o servidor em producao.
export async function register() {
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  if (process.env.NODE_ENV === 'production') {
    const segredo = process.env.SESSAO_SEGREDO ?? '';
    if (segredo.length < 32) {
      throw new Error('Configuracao invalida: SESSAO_SEGREDO deve estar definida com pelo menos 32 caracteres em producao.');
    }
  }
}
