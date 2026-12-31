const texto = (valor) => typeof valor === "string" && valor.trim() !== "" && valor === valor.trim();
const camposEntrada = ["tipo", "dispositivo", "api", "via", "microfone", "mesa", "pessoa"];

/** Identidade estrutural; a origem e a ACL continuam sendo verificadas antes dos efeitos. */
export function identidadeEntrada(ator) {
  if (!ator || typeof ator !== "object" || Array.isArray(ator)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(ator))
    || Reflect.ownKeys(ator).some((campo) => typeof campo !== "string" || !camposEntrada.includes(campo))) return undefined;
  for (const campo of Object.keys(ator)) {
    if (!Object.hasOwn(Object.getOwnPropertyDescriptor(ator, campo), "value")) return undefined;
  }
  if (ator.tipo !== "entrada" || !texto(ator.dispositivo) || !texto(ator.api)
    || !Number.isSafeInteger(ator.via) || ator.via < 1
    || ["microfone", "mesa", "pessoa"].some((campo) => Object.hasOwn(ator, campo) && !texto(ator[campo]))) return undefined;
  return JSON.stringify(camposEntrada.map((campo) => ator[campo] ?? null));
}

export function atorDeAcessoValido(ator) {
  try { return (typeof ator === "string" && ator.trim() !== "") || identidadeEntrada(ator) !== undefined; }
  catch { return false; }
}
