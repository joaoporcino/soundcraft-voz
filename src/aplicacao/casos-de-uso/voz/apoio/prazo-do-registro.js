/**
 * Prazo de cada passo do histórico: disco preso não esconde o pedido já executado nem impede encerrar a escuta.
 * A gravação que passou do prazo não é cancelada, só deixa de ser esperada.
 */
export const PRAZO_REGISTRO_MS = 5000;

async function noPrazo(trabalho, prazoMs) {
  const { promise, reject } = Promise.withResolvers();
  const temporizador = setTimeout(() => reject(new Error("registro_demorou")), prazoMs);
  try { return await Promise.race([trabalho(), promise]); } finally { clearTimeout(temporizador); }
}

/** A mesma porta do histórico, com prazo para abrir e para gravar cada linha. */
export function comPrazoDoRegistro(abrir, prazoMs = PRAZO_REGISTRO_MS) {
  return async () => {
    const gravar = await noPrazo(async () => abrir(), prazoMs);
    return typeof gravar === "function" ? (dados) => noPrazo(async () => gravar(dados), prazoMs) : gravar;
  };
}
