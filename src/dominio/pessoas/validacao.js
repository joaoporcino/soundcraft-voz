export function validarObjeto(valor, nome) {
  if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) {
    throw new TypeError(`${nome} deve ser objeto`);
  }
  return valor;
}

export function validarTextoNaoVazio(valor, nome) {
  if (typeof valor !== 'string' || valor.trim().length === 0) {
    throw new TypeError(`${nome} deve ser texto não vazio`);
  }
  return valor;
}

export function validarIds(ids, nome) {
  if (!Array.isArray(ids)) throw new TypeError(`${nome} deve ser lista`);
  const vistos = new Set();
  const resultado = ids.map((id, indice) => {
    const idValidado = validarTextoNaoVazio(id, `${nome}[${indice}]`);
    if (vistos.has(idValidado)) throw new RangeError(`${nome} contém ID repetido`);
    vistos.add(idValidado);
    return idValidado;
  });
  return resultado;
}

export function listaOpcional(objeto, chave) {
  return objeto[chave] === undefined ? [] : objeto[chave];
}
