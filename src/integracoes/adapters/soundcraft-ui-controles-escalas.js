// Peças comuns do mapeamento dos controles: identificadores, escalas e recusa. Puro: não escreve.
import { DBToFaderValue, faderValueToDB } from "soundcraft-ui-fork";

export const ENTRADAS = 24;
export const AUXILIARES = 10;

const indiceDe = (prefixo, maximo) => valor => {
  const numero = Number(new RegExp(`^${prefixo}-([1-9]\\d?)$`).exec(valor ?? "")?.[1]);
  return numero <= maximo ? numero : null;
};
export const numeroDoCanal = indiceDe("canal", ENTRADAS);
export const numeroDoAux = indiceDe("aux", AUXILIARES);
export const numeroDoEfeito = indiceDe("fx", 4);
export const numeroDoSubgrupo = indiceDe("sub", 6);

export const arredondar = (valor, casas) => Number(valor.toFixed(casas)) + 0;
export const tresCasas = valor => Math.round((valor + 2 ** -52) * 1000) / 1000;

// Cada escala diz como o valor físico vira o número enviado e como o número lido volta.
export const CHAVE = Object.freeze({
  limite: { tipo: "booleano" },
  ler: bruto => bruto === 0 ? false : bruto === 1 ? true : undefined,
  bruto: Number,
});
export const PAN = Object.freeze({
  limite: { tipo: "numero", unidade: "posição", minimo: -100, maximo: 100, passo: 0.2 },
  ler: bruto => bruto >= 0 && bruto <= 1 ? arredondar(tresCasas(bruto) * 200 - 100, 1) : undefined,
  // O fork arredonda o pan a três casas antes de enviar.
  bruto: valor => tresCasas((valor + 100) / 200),
});
export const NIVEL = Object.freeze({
  limite: { tipo: "numero", unidade: "dB", minimo: -90, maximo: 10, passo: 0.1, silencio: true },
  ler: bruto => {
    if (!(bruto >= 0 && bruto <= 1)) return undefined;
    const db = faderValueToDB(bruto);
    return db === -Infinity ? "-infinito" : db;
  },
  bruto: valor => valor === "-infinito" ? 0 : DBToFaderValue(valor),
});

export const campo = (escala, locais, emissor, contexto) => ({
  ...escala, limite: { ...escala.limite }, locais, emissor, contexto,
});
export const recusa = motivo => ({ motivo });
