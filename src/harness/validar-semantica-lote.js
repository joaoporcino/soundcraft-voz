const RESTRICOES_PERMITIDAS = new Set([
  "enum", "minimo", "maximo", "unidade", "tipo", "nulo_permitido", "schema",
]);
const TIPOS_ESCALARES = new Set(["texto", "numero", "inteiro", "booleano", "enum"]);
const TIPOS_PARAMETRO = new Set(["texto", "numero", "inteiro", "booleano", "enum", "referencia", "objeto", "lista"]);

function objeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function objetoPlano(valor) {
  if (!objeto(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function valorProprio(obj, chave) {
  const descritor = Object.getOwnPropertyDescriptor(obj, chave);
  return descritor && Object.hasOwn(descritor, "value") ? descritor.value : undefined;
}

function jsonSeguro(valor, vistos = new Set()) {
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

function tipoEscalarCorresponde(valor, tipo) {
  switch (tipo) {
    case "texto": return typeof valor === "string";
    case "numero": return typeof valor === "number" && Number.isFinite(valor);
    case "inteiro": return Number.isInteger(valor);
    case "booleano": return typeof valor === "boolean";
    case "enum": return typeof valor === "string" || typeof valor === "boolean"
      || (typeof valor === "number" && Number.isFinite(valor));
    default: return false;
  }
}

function validarDeclaracaoRestricoes(parametro) {
  const restricoes = parametro.restricoes;
  if (!objetoPlano(restricoes) || !jsonSeguro(restricoes)) return "restricoes_invalidas";
  const chaves = Reflect.ownKeys(restricoes);
  if (chaves.some((chave) => typeof chave !== "string" || !RESTRICOES_PERMITIDAS.has(chave))) {
    return "restricao_desconhecida";
  }

  const tipo = parametro.tipo;
  if (Object.hasOwn(restricoes, "unidade") && !textoNaoVazio(valorProprio(restricoes, "unidade"))) {
    return "unidade_invalida";
  }
  if (Object.hasOwn(restricoes, "nulo_permitido") && typeof valorProprio(restricoes, "nulo_permitido") !== "boolean") {
    return "nulo_permitido_invalido";
  }
  if (Object.hasOwn(restricoes, "tipo") && (tipo !== "referencia" || !textoNaoVazio(valorProprio(restricoes, "tipo")))) {
    return "tipo_referencia_invalido";
  }
  if (Object.hasOwn(restricoes, "schema")) {
    const schema = valorProprio(restricoes, "schema");
    if (!objetoPlano(schema) || !jsonSeguro(schema) || !["objeto", "lista"].includes(tipo)) return "schema_invalido";
  }

  if (Object.hasOwn(restricoes, "enum")) {
    const valores = valorProprio(restricoes, "enum");
    if (!Array.isArray(valores) || valores.length === 0 || !jsonSeguro(valores)) return "enum_invalido";
    if (TIPOS_ESCALARES.has(tipo) && valores.some((valor) => !tipoEscalarCorresponde(valor, tipo))) return "enum_tipo_invalido";
  }
  if (tipo === "enum" && !Object.hasOwn(restricoes, "enum")) return "enum_obrigatorio";

  const temMinimo = Object.hasOwn(restricoes, "minimo");
  const temMaximo = Object.hasOwn(restricoes, "maximo");
  if (temMinimo || temMaximo) {
    if (tipo !== "numero" && tipo !== "inteiro") return "limite_tipo_invalido";
    const minimo = valorProprio(restricoes, "minimo");
    const maximo = valorProprio(restricoes, "maximo");
    if ((temMinimo && (typeof minimo !== "number" || !Number.isFinite(minimo)))
      || (temMaximo && (typeof maximo !== "number" || !Number.isFinite(maximo)))) return "limite_invalido";
    if (temMinimo && temMaximo && minimo > maximo) return "intervalo_incoerente";
  }
  return null;
}

function compararEnum(valor, opcoes) {
  return opcoes.some((opcao) => Object.is(opcao, valor));
}

function erro(identificador, posicao, parametro) {
  return {
    estado: "invalido",
    erro: identificador,
    ...(posicao === undefined ? {} : { posicao }),
    ...(parametro === undefined ? {} : { parametro }),
  };
}

/** Valida apenas restrições escalares declaradas; não altera preflight nem produz plano. */
export function validarSemanticaLote({ preflight, catalogo } = {}) {
  try {
    if (!objetoPlano(preflight) || !jsonSeguro(preflight) || preflight.valido !== true || !objetoPlano(preflight.plano)
      || !Array.isArray(preflight.plano.acoes)) {
      return { estado: "incompleto", motivo: "preflight_ou_catalogo_indisponivel" };
    }
    if (!objetoPlano(catalogo) || !jsonSeguro(catalogo) || !Array.isArray(catalogo.operacoes)) {
      return erro("catalogo_invalido");
    }

    const operacoes = new Map();
    for (const operacao of catalogo.operacoes) {
      if (!objetoPlano(operacao) || !textoNaoVazio(operacao.id) || !Array.isArray(operacao.parametros) || operacoes.has(operacao.id)) {
        return erro("catalogo_invalido");
      }
      operacoes.set(operacao.id, operacao);
    }

    const incompletos = [];
    for (const acao of preflight.plano.acoes) {
      if (!objetoPlano(acao) || !Number.isInteger(acao.posicao) || !textoNaoVazio(acao.operacao_id) || !objetoPlano(acao.parametros)) {
        return erro("acao_invalida");
      }
      const operacao = operacoes.get(acao.operacao_id);
      if (!operacao) return erro("operacao_catalogo_ausente", acao.posicao);
      const definicoes = new Map();
      for (const parametro of operacao.parametros) {
        if (!objetoPlano(parametro) || !textoNaoVazio(parametro.nome) || !TIPOS_PARAMETRO.has(parametro.tipo)
          || !Object.hasOwn(parametro, "restricoes") || definicoes.has(parametro.nome)) {
          return erro("parametro_catalogo_invalido", acao.posicao);
        }
        definicoes.set(parametro.nome, parametro);
      }

      for (const nome of Object.keys(acao.parametros)) {
        if (!definicoes.has(nome)) return erro("parametro_acao_desconhecido", acao.posicao, nome);
      }
      for (const [nome, parametro] of definicoes) {
        const erroRestricao = validarDeclaracaoRestricoes(parametro);
        if (erroRestricao) return erro(erroRestricao, acao.posicao, nome);
        if (!Object.hasOwn(acao.parametros, nome)) continue;

        const valor = acao.parametros[nome];
        if (valor === null && TIPOS_ESCALARES.has(parametro.tipo)
          && parametro.restricoes.nulo_permitido === true) continue;
        if (parametro.tipo === "objeto" || parametro.tipo === "lista") {
          incompletos.push({ posicao: acao.posicao, parametro: nome, motivo: "schema_nao_avaliado" });
          continue;
        }
        if (parametro.tipo === "referencia") {
          if (Object.hasOwn(parametro.restricoes, "enum")) {
            incompletos.push({ posicao: acao.posicao, parametro: nome, motivo: "enum_para_referencia_nao_avaliado" });
          }
          continue;
        }
        if (!TIPOS_ESCALARES.has(parametro.tipo) || !tipoEscalarCorresponde(valor, parametro.tipo)) {
          return erro("tipo_parametro_invalido", acao.posicao, nome);
        }

        const restricoes = parametro.restricoes;
        if (Object.hasOwn(restricoes, "enum") && !compararEnum(valor, restricoes.enum)) {
          return erro("valor_fora_enum", acao.posicao, nome);
        }
        if (parametro.tipo === "numero" || parametro.tipo === "inteiro") {
          if (Object.hasOwn(restricoes, "minimo") && valor < restricoes.minimo) {
            return erro("valor_abaixo_minimo", acao.posicao, nome);
          }
          if (Object.hasOwn(restricoes, "maximo") && valor > restricoes.maximo) {
            return erro("valor_acima_maximo", acao.posicao, nome);
          }
        }
      }
    }

    return incompletos.length > 0
      ? { estado: "incompleto", pendencias: incompletos }
      : { estado: "valido_no_recorte" };
  } catch {
    return { estado: "incompleto", motivo: "falha_na_validacao_semantica" };
  }
}
