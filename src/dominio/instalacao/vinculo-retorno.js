/**
 * Vínculo de um equipamento de retorno com o AUX da mesa que o alimenta: item de `retornosNoMixer`
 * (docs/especificacoes/dominio/instalacao/vinculo-retorno.md). Funções puras: não gravam nem comandam a mesa.
 */
export const AUXILIAR_MAXIMO = 10;

export const auxiliarValido = (valor) => Number.isSafeInteger(valor) && valor >= 1 && valor <= AUXILIAR_MAXIMO;

/** Um AUX, ou dois no retorno estéreo, sem repetição e em ordem crescente. */
export const auxiliaresValidos = (lista) => Array.isArray(lista) && lista.length >= 1 && lista.length <= 2
  && [...lista].every(auxiliarValido) && (lista.length === 1 || lista[0] < lista[1]);

/** Recebe áudio quem tem porta de entrada ou `ambas`, ou porta sem função cadastrada. */
export const equipamentoRecebeAudio = (equipamento) => (equipamento.portas ?? [])
  .some(({ funcaoAudio }) => funcaoAudio === undefined || ["entrada", "ambas"].includes(funcaoAudio));

/** Campos do contrato de um item, sem os descritivos que o levantamento possa ter. */
export const camposVinculoRetorno = ({ equipamento, auxiliares }) => ({ equipamento, auxiliares: [...auxiliares] });

/**
 * Define os auxiliares do equipamento, que substituem os anteriores. A ordem informada não importa.
 * Devolve `recusa`, `inalterado` ou a nova lista em `retornos`, sem alterar a recebida.
 */
export function definirVinculoRetorno(retornos, { equipamento, auxiliares }) {
  const ordenados = Array.isArray(auxiliares) ? [...auxiliares].sort((a, b) => a - b) : auxiliares;
  if (!auxiliaresValidos(ordenados)) return { recusa: { motivo: "alteracao_invalida" } };
  const anterior = retornos.find((item) => item.equipamento === equipamento);
  const item = { ...anterior, equipamento, auxiliares: ordenados };
  const vinculo = camposVinculoRetorno(item);
  if (anterior && JSON.stringify(anterior.auxiliares) === JSON.stringify(ordenados)) return { inalterado: true, vinculo };
  return {
    retornos: anterior ? retornos.map((atual) => atual === anterior ? item : atual) : [...retornos, item], vinculo,
  };
}

/** Devolve `undefined` quando o equipamento não tem vínculo. */
export function removerVinculoRetorno(retornos, { equipamento }) {
  const restantes = retornos.filter((item) => item.equipamento !== equipamento);
  return restantes.length === retornos.length ? undefined : { retornos: restantes };
}
