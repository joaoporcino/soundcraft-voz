export function validarObjeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

export function validarId(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser ID textual não vazio`);
  }
  return valor;
}

export function validarIds(valor, nome) {
  if (!Array.isArray(valor)) throw new TypeError(`${nome} deve ser lista`);
  const vistos = new Set();
  return valor.map((id, indice) => {
    const valido = validarId(id, `${nome}[${indice}]`);
    if (vistos.has(valido)) throw new RangeError(`${nome} contém ID repetido`);
    vistos.add(valido);
    return valido;
  });
}

export function idsOpcionais(objeto, nome) {
  return objeto[nome] === undefined ? [] : objeto[nome];
}
