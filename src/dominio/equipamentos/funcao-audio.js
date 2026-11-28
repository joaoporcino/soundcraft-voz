const FUNCOES_AUDIO = new Set(['entrada', 'saida', 'ambas']);

/** Valida a função de áudio declarada para uma porta, sem inferir fluxo físico. */
export function validarFuncaoAudio(valor) {
  if (typeof valor !== 'string') {
    throw new TypeError('funcaoAudio deve ser texto');
  }
  if (!FUNCOES_AUDIO.has(valor)) {
    throw new RangeError('funcaoAudio deve ser entrada, saida ou ambas');
  }
  return valor;
}
