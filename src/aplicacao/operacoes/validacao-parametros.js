/** Validação de forma de um parâmetro pelo contrato do catálogo, comum ao parser da CLI e à fachada. */

const texto = (valor) => typeof valor === "string" && valor.trim() !== "";

export function valorValido(valor, parametro) {
  const formato = parametro.formato ? new RegExp(parametro.formato) : null;
  switch (parametro.tipo) {
    case "texto": return texto(valor) && (!formato || formato.test(valor));
    case "lista": return Array.isArray(valor) && valor.length > 0 && [...valor].every(texto)
      && new Set(valor).size === valor.length;
    case "enum": return parametro.valores.includes(valor);
    case "booleano": return typeof valor === "boolean";
    case "inteiro":
      if (!Number.isSafeInteger(valor)) return false;
      break;
    case "numero":
      if (!Number.isFinite(valor)) return false;
      break;
    default: return false;
  }
  return valor >= (parametro.minimo ?? -Infinity) && valor <= (parametro.maximo ?? Infinity);
}

/** Erros por campo (`obrigatorio`, `invalido`, `desconhecido`), sem interpretar texto de exceção. */
export function errosDeParametros(definicoes, valores) {
  const nomes = new Set(definicoes.map(({ nome }) => nome));
  return [
    ...definicoes.flatMap((definicao) => {
      if (!Object.hasOwn(valores, definicao.nome)) {
        return definicao.obrigatorio ? [{ campo: definicao.nome, codigo: "obrigatorio" }] : [];
      }
      return valorValido(valores[definicao.nome], definicao) ? [] : [{ campo: definicao.nome, codigo: "invalido" }];
    }),
    ...Object.keys(valores).filter((nome) => !nomes.has(nome)).map((campo) => ({ campo, codigo: "desconhecido" })),
  ];
}
