/** Conferências comuns às linhas do histórico: nada entra sem passar por uma delas. */
export const texto = (valor) => typeof valor === "string" && valor.length <= 200 && valor.trim() !== "" && !/\p{Cc}/u.test(valor);
export const codigo = (valor) => typeof valor === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(valor);
/** Nome técnico, como o do modelo: sem espaço nem acento, não carrega uma frase. */
export const identificadorTecnico = (valor) => typeof valor === "string" && /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,79}$/.test(valor);
export const inteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;
export const contagem = (valor) => Number.isSafeInteger(valor) && valor >= 0;
export const medida = (valor) => Number.isFinite(valor) && valor >= 0;

export function instanteUtc(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(valor)) return NaN;
  const instante = Date.parse(valor);
  return Number.isFinite(instante) && new Date(instante).toISOString() === (valor.length === 20 ? valor.slice(0, -1) + ".000Z" : valor)
    ? instante : NaN;
}

export function exigir(condicao) {
  if (!condicao) throw new TypeError("registro_invalido");
}

/** Só os campos com validador passam; valor presente e inválido recusa a linha. */
export function projetar(dados, validadores) {
  const campos = {};
  for (const [campo, validar] of Object.entries(validadores)) {
    if (dados[campo] === undefined) continue;
    exigir(validar(dados[campo]));
    campos[campo] = dados[campo];
  }
  return campos;
}
