/**
 * Limite dos testes que sobem processos do executável. Não é prazo de desempenho: o teste espera o sinal
 * de saída do processo, e este valor apenas interrompe um travamento. É o mesmo limite que a aderência
 * aplica a cada cenário. Passe `t.signal` ao processo filho para que ele termine junto com o teste.
 */
export const LIMITE_TRAVAMENTO_MS = 120_000;
