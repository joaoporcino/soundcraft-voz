/** Rejeita reutilização de gerações arbitrárias ou regressão em uma sequência da sessão. */
export function criarRegistroGeracoes(prefixo) {
  if (prefixo === undefined) {
    const usadas = new Set();
    return (geracao) => {
      if (usadas.has(geracao)) return false;
      usadas.add(geracao);
      return true;
    };
  }
  let ultima = 0n;
  return (geracao) => {
    if (!geracao.startsWith(prefixo)) return false;
    const sufixo = geracao.slice(prefixo.length);
    if (!/^[1-9]\d*$/.test(sufixo)) return false;
    const numero = BigInt(sufixo);
    if (numero <= ultima) return false;
    ultima = numero;
    return true;
  };
}
