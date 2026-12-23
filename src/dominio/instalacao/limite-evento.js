/** Limite por inatividade do evento sem data (PU-40), parâmetro de cada instalação. */
export const LIMITE_PADRAO_HORAS = 3;

export const limiteValido = (horas) => Number.isSafeInteger(horas) && horas >= 1;
