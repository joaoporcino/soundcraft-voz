// Peças comuns do mapeamento dos controles: identificadores, escalas e recusa. Puro: não escreve.
export const ENTRADAS = 24;
export const AUXILIARES = 10;

const indiceDe = (prefixo, maximo) => valor => {
  const numero = Number(new RegExp(`^${prefixo}-([1-9]\\d?)$`).exec(valor ?? "")?.[1]);
  return numero <= maximo ? numero : null;
};
export const numeroDoCanal = indiceDe("canal", ENTRADAS);
export const numeroDoAux = indiceDe("aux", AUXILIARES);
export const numeroDoEfeito = indiceDe("fx", 4);

export const arredondar = (valor, casas) => Number(valor.toFixed(casas)) + 0;
export const tresCasas = valor => Math.round((valor + 2 ** -52) * 1000) / 1000;

// Cada escala diz como o valor físico vira o número enviado e como o número lido volta.
export const CHAVE = Object.freeze({
  limite: { tipo: "booleano" },
  ler: bruto => bruto === 0 ? false : bruto === 1 ? true : undefined,
  bruto: Number,
});

export const campo = (escala, locais, emissor, contexto) => ({
  ...escala, limite: { ...escala.limite }, locais, emissor, contexto,
});
export const recusa = motivo => ({ motivo });
