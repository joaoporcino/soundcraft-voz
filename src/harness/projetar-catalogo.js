/**
 * Projeta registros do catálogo comum da aplicação no catálogo `harness.v1`.
 * A declaração do registro é a única fonte autorada dos parâmetros; aqui nada é completado à mão.
 */
const PADRAO_TEXTO = "\\S";

function falha(nome) {
  throw new TypeError(`Parâmetro sem projeção para o harness: ${nome}`);
}

function limites({ minimo, maximo }, chaveMinimo, chaveMaximo) {
  return {
    ...(minimo === undefined ? {} : { [chaveMinimo]: minimo }),
    ...(maximo === undefined ? {} : { [chaveMaximo]: maximo }),
  };
}

function schemaDe(definicao, nome) {
  const { tipo, formato, valores, itens, propriedades } = definicao;
  switch (tipo) {
    case "texto":
      // `formato` de texto exigiria combinar padrões; recusar em vez de enfraquecer o contrato.
      if (formato !== undefined) return falha(nome);
      return { type: "string", pattern: PADRAO_TEXTO };
    case "numero": return { type: "number", ...limites(definicao, "minimum", "maximum") };
    case "inteiro": return { type: "integer", ...limites(definicao, "minimum", "maximum") };
    case "booleano": return { type: "boolean" };
    case "enum": return { type: "string", enum: [...valores] };
    case "lista":
      // Contrato da lista no catálogo: não vazia e sem repetição; item é texto quando omitido.
      return {
        type: "array", items: schemaDe(itens ?? { tipo: "texto" }, nome), minItems: 1, uniqueItems: true,
      };
    case "objeto": {
      if (!Array.isArray(propriedades) || !propriedades.length
        || new Set(propriedades.map((campo) => campo.nome)).size !== propriedades.length) return falha(nome);
      return {
        type: "object",
        properties: Object.fromEntries(propriedades.map((campo) => [campo.nome, schemaDe(campo, `${nome}.${campo.nome}`)])),
        required: propriedades.filter((campo) => campo.obrigatorio === true).map((campo) => campo.nome),
        additionalProperties: false,
      };
    }
    default: return falha(nome);
  }
}

function projetarParametro(definicao, referencia) {
  const { nome, tipo, obrigatorio, formato, valores } = definicao;
  if (referencia !== undefined) return { nome, tipo: "referencia", obrigatorio, restricoes: { tipo: referencia } };
  let restricoes;
  switch (tipo) {
    case "texto":
      if (formato !== undefined) falha(nome);
      restricoes = {};
      break;
    case "booleano": restricoes = {}; break;
    case "numero":
    case "inteiro": restricoes = limites(definicao, "minimo", "maximo"); break;
    case "enum": restricoes = { enum: [...valores] }; break;
    case "lista":
    case "objeto": restricoes = { schema: schemaDe(definicao, nome) }; break;
    default: falha(nome);
  }
  return { nome, tipo, obrigatorio, restricoes };
}

/** Recebe registros já filtrados pela exposição `harness` e não altera nenhum deles. */
export function projetarOperacoesHarness(registros) {
  return registros.map(({ id, descricao, parametros, exposicao }) => {
    const { referencias = {}, efeito, capacidade, confirmacao, revisao_exigida } = exposicao.harness;
    return {
      id, descricao, efeito, capacidade, confirmacao, revisao_exigida,
      parametros: parametros.map((parametro) => projetarParametro(
        parametro, Object.hasOwn(referencias, parametro.nome) ? referencias[parametro.nome] : undefined,
      )),
    };
  });
}
