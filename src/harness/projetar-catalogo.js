/**
 * Projeta registros do catálogo comum da aplicação no catálogo `harness.v1`.
 * A declaração do registro é a única fonte autorada dos parâmetros; aqui nada é completado à mão.
 */
import { erroDeclaracaoOrigem, objetoPlano } from "./schema-parametro.js";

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

/** Confere a declaração de origens. Só o escopo `cadastro` as tem; devolve `null` nos demais. */
function origensDeCadastro(id, parametros, harness) {
  const { escopo, efeito, capacidade, confirmacao, referencias = {}, origens, valores = {}, cria, referenciaOpcional } = harness;
  if (escopo !== "cadastro") {
    if (origens !== undefined || harness.valores !== undefined || cria !== undefined || referenciaOpcional !== undefined) falha(id);
    return null;
  }
  const nomes = new Set(parametros.map(({ nome }) => nome));
  if (efeito !== "cadastro" || capacidade !== id || confirmacao !== "politica_local"
    || (cria !== undefined && !(typeof cria === "string" && cria.trim() !== ""))
    || (referenciaOpcional !== undefined && (typeof referenciaOpcional !== "string"
      || !Object.hasOwn(referencias, referenciaOpcional)))
    || !objetoPlano(origens) || !objetoPlano(valores) || Object.keys(origens).length !== nomes.size
    || [...nomes].some((nome) => !Object.hasOwn(origens, nome))
    || Object.keys(referencias).some((nome) => origens[nome] !== "referencia")
    || Object.keys(valores).some((nome) => !nomes.has(nome) || origens[nome] !== "fechado")) falha(id);
  return origens;
}

function projetarComOrigem(definicao, origem, referencia, valores) {
  const { nome, tipo, formato } = definicao;
  if ((origem === "referencia") !== (referencia !== undefined)
    || (origem === "trecho" && formato !== undefined)
    || (valores !== undefined && !["texto", "inteiro"].includes(tipo))) falha(nome);
  const projetado = projetarParametro(definicao, referencia);
  projetado.restricoes = {
    ...projetado.restricoes, ...(valores === undefined ? {} : { enum: structuredClone(valores) }), origem,
  };
  if (erroDeclaracaoOrigem(projetado)) falha(nome);
  return projetado;
}

/**
 * Recebe registros já filtrados pela exposição `harness` e não altera nenhum deles.
 * Parâmetro de origem `local` é preenchido pela aplicação e não entra na projeção.
 */
export function projetarOperacoesHarness(registros) {
  return registros.map(({ id, descricao, parametros, exposicao }) => {
    const { referencias = {}, valores = {}, efeito, capacidade, confirmacao, revisao_exigida, cria } = exposicao.harness;
    const origens = origensDeCadastro(id, parametros, exposicao.harness);
    const proprio = (objeto, nome) => (Object.hasOwn(objeto, nome) ? objeto[nome] : undefined);
    return {
      id, descricao, efeito, capacidade, confirmacao, revisao_exigida, ...(cria === undefined ? {} : { cria }),
      parametros: parametros.filter(({ nome }) => origens?.[nome] !== "local").map((parametro) => {
        const referencia = proprio(referencias, parametro.nome);
        const definicao = parametro.nome === exposicao.harness.referenciaOpcional
          ? { ...parametro, obrigatorio: false } : parametro;
        return origens
          ? projetarComOrigem(definicao, origens[parametro.nome], referencia, proprio(valores, parametro.nome))
          : projetarParametro(parametro, referencia);
      }),
    };
  });
}
