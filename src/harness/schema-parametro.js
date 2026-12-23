/**
 * Subconjunto fechado de JSON Schema 2020-12 aceito para parâmetros `objeto` e `lista`.
 * Palavra-chave fora do subconjunto invalida a declaração; nada é ignorado.
 */
const CHAVES = {
  object: ["type", "properties", "required", "additionalProperties"],
  array: ["type", "items", "minItems", "uniqueItems"],
  string: ["type", "enum", "pattern"],
  number: ["type", "enum", "minimum", "maximum"],
  integer: ["type", "enum", "minimum", "maximum"],
  boolean: ["type", "enum"],
};
const TIPO_RAIZ = { objeto: "object", lista: "array" };

export function objetoPlano(valor) {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

/** Somente dados JSON próprios: sem accessors, ciclos, buracos, símbolos ou números não finitos. */
export function jsonSeguro(valor, vistos = new Set()) {
  if (valor === null || typeof valor === "string" || typeof valor === "boolean") return true;
  if (typeof valor === "number") return Number.isFinite(valor);
  if (typeof valor !== "object" || vistos.has(valor)) return false;
  vistos.add(valor);
  try {
    const chaves = Reflect.ownKeys(valor);
    if (Array.isArray(valor)) {
      if (chaves.some((chave) => chave !== "length" && (typeof chave !== "string" || !/^(0|[1-9]\d*)$/.test(chave)))) return false;
      for (let indice = 0; indice < valor.length; indice += 1) {
        const descritor = Object.getOwnPropertyDescriptor(valor, String(indice));
        if (!descritor || !Object.hasOwn(descritor, "value") || !jsonSeguro(descritor.value, vistos)) return false;
      }
      return chaves.length === valor.length + 1;
    }
    if (!objetoPlano(valor) || chaves.some((chave) => typeof chave !== "string")) return false;
    return chaves.every((chave) => {
      const descritor = Object.getOwnPropertyDescriptor(valor, chave);
      return descritor && Object.hasOwn(descritor, "value") && jsonSeguro(descritor.value, vistos);
    });
  } finally {
    vistos.delete(valor);
  }
}

function tipoJsonCorresponde(valor, tipo) {
  switch (tipo) {
    case "object": return objetoPlano(valor);
    case "array": return Array.isArray(valor);
    case "string": return typeof valor === "string";
    case "number": return typeof valor === "number" && Number.isFinite(valor);
    case "integer": return Number.isInteger(valor);
    case "boolean": return typeof valor === "boolean";
    default: return false;
  }
}

function regexValida(padrao) {
  try {
    return typeof padrao === "string" && Boolean(new RegExp(padrao));
  } catch {
    return false;
  }
}

function declaracaoValida(schema) {
  if (!objetoPlano(schema) || !Object.hasOwn(schema, "type") || !Object.hasOwn(CHAVES, schema.type)) return false;
  const { type } = schema;
  const chaves = Object.keys(schema);
  if (chaves.some((chave) => !CHAVES[type].includes(chave))) return false;
  const tem = (chave) => Object.hasOwn(schema, chave);

  if (type === "object") {
    const { properties, required, additionalProperties } = schema;
    return tem("properties") && objetoPlano(properties) && tem("required") && Array.isArray(required)
      && additionalProperties === false && new Set(required).size === required.length
      && required.every((nome) => typeof nome === "string" && Object.hasOwn(properties, nome))
      && Object.values(properties).every(declaracaoValida);
  }
  if (type === "array") {
    return tem("items") && declaracaoValida(schema.items)
      && (!tem("minItems") || (Number.isInteger(schema.minItems) && schema.minItems >= 0))
      && (!tem("uniqueItems") || typeof schema.uniqueItems === "boolean");
  }
  if (tem("enum") && !(Array.isArray(schema.enum) && schema.enum.length > 0
    && schema.enum.every((opcao) => tipoJsonCorresponde(opcao, type)))) return false;
  if (tem("pattern") && !regexValida(schema.pattern)) return false;
  if (["minimum", "maximum"].some((chave) => tem(chave) && !Number.isFinite(schema[chave]))) return false;
  return !(tem("minimum") && tem("maximum") && schema.minimum > schema.maximum);
}

/** Confere a declaração do schema de um parâmetro composto. Retorna o código do erro ou `null`. */
export function erroDeclaracaoSchema(parametro) {
  const restricoes = parametro.restricoes;
  if (!objetoPlano(restricoes) || !Object.hasOwn(restricoes, "schema")) return "schema_obrigatorio";
  const { schema } = restricoes;
  return jsonSeguro(schema) && declaracaoValida(schema) && schema.type === TIPO_RAIZ[parametro.tipo]
    ? null : "schema_invalido";
}

export const MAXIMO_OPCOES_FECHADAS = 254;

function opcoesFechadasValidas({ tipo, restricoes }) {
  const { enum: opcoes, minimo, maximo } = restricoes;
  if (tipo === "booleano") return true;
  if (opcoes === undefined) {
    return tipo === "inteiro" && Number.isInteger(minimo) && Number.isInteger(maximo)
      && maximo >= minimo && maximo - minimo < MAXIMO_OPCOES_FECHADAS;
  }
  if (!["enum", "texto", "inteiro"].includes(tipo) || !Array.isArray(opcoes)
    || !opcoes.length || opcoes.length > MAXIMO_OPCOES_FECHADAS || new Set(opcoes).size !== opcoes.length) return false;
  return opcoes.every((opcao) => {
    if (tipo === "inteiro") {
      return Number.isInteger(opcao) && !(opcao < minimo) && !(opcao > maximo);
    }
    return typeof opcao === "string" && opcao.trim() !== "";
  });
}

/** Confere se a origem de um parâmetro projetado combina com o tipo. Retorna o código do erro ou `null`. */
export function erroDeclaracaoOrigem(parametro) {
  const { tipo, restricoes } = parametro;
  const coerente = {
    referencia: () => tipo === "referencia",
    trecho: () => tipo === "texto" && restricoes.enum === undefined,
    fechado: () => opcoesFechadasValidas(parametro),
  };
  return Object.hasOwn(coerente, restricoes.origem) && coerente[restricoes.origem]() ? null : "origem_invalida";
}

function canonico(valor) {
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(",")}]`;
  if (!objetoPlano(valor)) return JSON.stringify(valor);
  return `{${Object.keys(valor).sort().map((chave) => `${JSON.stringify(chave)}:${canonico(valor[chave])}`).join(",")}}`;
}

function recusa(erro, caminho) {
  return { erro, ...(caminho ? { caminho } : {}) };
}

function violacao(valor, schema, caminho) {
  if (!tipoJsonCorresponde(valor, schema.type)) return recusa("tipo_parametro_invalido", caminho);

  if (schema.type === "object") {
    const dentro = (nome) => (caminho ? `${caminho}.${nome}` : nome);
    for (const nome of Object.keys(valor)) {
      if (!Object.hasOwn(schema.properties, nome)) return recusa("campo_desconhecido", dentro(nome));
    }
    for (const nome of schema.required) {
      if (!Object.hasOwn(valor, nome)) return recusa("campo_obrigatorio_ausente", dentro(nome));
    }
    for (const nome of Object.keys(valor)) {
      const erro = violacao(valor[nome], schema.properties[nome], dentro(nome));
      if (erro) return erro;
    }
    return null;
  }
  if (schema.type === "array") {
    if (valor.length < (schema.minItems ?? 0)) return recusa("itens_insuficientes", caminho);
    for (let indice = 0; indice < valor.length; indice += 1) {
      const erro = violacao(valor[indice], schema.items, `${caminho}[${indice}]`);
      if (erro) return erro;
    }
    if (schema.uniqueItems && new Set(valor.map(canonico)).size !== valor.length) {
      return recusa("itens_repetidos", caminho);
    }
    return null;
  }
  if (Object.hasOwn(schema, "enum") && !schema.enum.some((opcao) => Object.is(opcao, valor))) {
    return recusa("valor_fora_enum", caminho);
  }
  if (Object.hasOwn(schema, "pattern") && !new RegExp(schema.pattern).test(valor)) {
    return recusa("formato_invalido", caminho);
  }
  if (Object.hasOwn(schema, "minimum") && valor < schema.minimum) return recusa("valor_abaixo_minimo", caminho);
  if (Object.hasOwn(schema, "maximum") && valor > schema.maximum) return recusa("valor_acima_maximo", caminho);
  return null;
}

/**
 * Confere o valor de um parâmetro composto contra um schema já aceito por `erroDeclaracaoSchema`.
 * Retorna `{ erro, caminho? }` na primeira violação, ou `null`.
 */
export function violacaoSchema(valor, schema) {
  if (!jsonSeguro(valor)) return recusa("tipo_parametro_invalido");
  return violacao(valor, schema, "");
}
