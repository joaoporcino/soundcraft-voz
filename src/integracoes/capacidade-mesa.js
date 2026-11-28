const CAMPOS_REFERENCIA = ["tipo", "id", "escopo"];
const CAMPOS_OPERACAO = ["id", "direcao"];
const CAMPOS_REGISTRO = [
  "mesa", "recurso", "operacao", "contextoAvaliacao",
  "suporteMesa", "suporteAdapter", "restricoes", "evidencia",
];
const ESTADOS_SUPORTE = new Set(["suportado", "nao_suportado", "desconhecido"]);
const DIRECOES = new Set(["leitura", "escrita"]);

function ehTextoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function descritorDeDados(objeto, chave) {
  const descritor = Object.getOwnPropertyDescriptor(objeto, chave);
  return descritor && Object.hasOwn(descritor, "value") ? descritor.value : undefined;
}

function objetoPlano(valor) {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function valorJson(valor, vistos = new Set()) {
  if (valor === null || typeof valor === "string" || typeof valor === "boolean") return true;
  if (typeof valor === "number") return Number.isFinite(valor);
  if (typeof valor !== "object" || vistos.has(valor)) return false;
  vistos.add(valor);
  try {
    const chaves = Reflect.ownKeys(valor);
    if (Array.isArray(valor)) {
      if (chaves.some((chave) => chave !== "length" && !/^(0|[1-9]\d*)$/.test(chave))) return false;
      for (let indice = 0; indice < valor.length; indice += 1) {
        const descritor = Object.getOwnPropertyDescriptor(valor, String(indice));
        if (!descritor || !Object.hasOwn(descritor, "value") || !valorJson(descritor.value, vistos)) return false;
      }
      return chaves.length === valor.length + 1;
    }
    if (!objetoPlano(valor) || chaves.some((chave) => typeof chave !== "string")) return false;
    for (const chave of chaves) {
      const descritor = Object.getOwnPropertyDescriptor(valor, chave);
      if (!descritor || !Object.hasOwn(descritor, "value") || !valorJson(descritor.value, vistos)) return false;
    }
    return true;
  } finally {
    vistos.delete(valor);
  }
}

function temChavesExatas(valor, esperadas) {
  if (!objetoPlano(valor)) return false;
  const chaves = Reflect.ownKeys(valor);
  return chaves.length === esperadas.length
    && chaves.every((chave) => typeof chave === "string" && esperadas.includes(chave));
}

function referenciaValida(ref) {
  if (!temChavesExatas(ref, CAMPOS_REFERENCIA)) return false;
  const tipo = descritorDeDados(ref, "tipo");
  const id = descritorDeDados(ref, "id");
  const escopo = descritorDeDados(ref, "escopo");
  return ehTextoNaoVazio(tipo) && ehTextoNaoVazio(id)
    && (escopo === null || ehTextoNaoVazio(escopo));
}

function operacaoValida(operacao) {
  if (!temChavesExatas(operacao, CAMPOS_OPERACAO)) return false;
  return ehTextoNaoVazio(descritorDeDados(operacao, "id"))
    && DIRECOES.has(descritorDeDados(operacao, "direcao"));
}

function consultaValida(consulta) {
  if (!temChavesExatas(consulta, ["capacidades", "mesa", "recurso", "operacao", "contextoAvaliacao"])) return false;
  const capacidades = descritorDeDados(consulta, "capacidades");
  const mesa = descritorDeDados(consulta, "mesa");
  const recurso = descritorDeDados(consulta, "recurso");
  const operacao = descritorDeDados(consulta, "operacao");
  const contexto = descritorDeDados(consulta, "contextoAvaliacao");
  return Array.isArray(capacidades) && valorJson(capacidades)
    && referenciaValida(mesa)
    && ehTextoNaoVazio(recurso)
    && operacaoValida(operacao)
    && objetoPlano(contexto) && valorJson(contexto);
}

function registroValido(registro) {
  if (!temChavesExatas(registro, CAMPOS_REGISTRO)) return false;
  const mesa = descritorDeDados(registro, "mesa");
  const operacao = descritorDeDados(registro, "operacao");
  const contexto = descritorDeDados(registro, "contextoAvaliacao");
  const suporteMesa = descritorDeDados(registro, "suporteMesa");
  const suporteAdapter = descritorDeDados(registro, "suporteAdapter");
  const restricoes = descritorDeDados(registro, "restricoes");
  const evidencia = descritorDeDados(registro, "evidencia");
  return referenciaValida(mesa)
    && ehTextoNaoVazio(descritorDeDados(registro, "recurso"))
    && operacaoValida(operacao)
    && objetoPlano(contexto) && valorJson(contexto)
    && ESTADOS_SUPORTE.has(suporteMesa) && ESTADOS_SUPORTE.has(suporteAdapter)
    && objetoPlano(restricoes) && valorJson(restricoes)
    && Array.isArray(evidencia) && valorJson(evidencia);
}

function igualEstrutural(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length
      && a.every((valor, indice) => igualEstrutural(valor, b[indice]));
  }
  if (objetoPlano(a) && objetoPlano(b)) {
    const chavesA = Object.keys(a).sort();
    const chavesB = Object.keys(b).sort();
    return chavesA.length === chavesB.length
      && chavesA.every((chave, indice) => chave === chavesB[indice] && igualEstrutural(a[chave], b[chave]));
  }
  return false;
}

function mesmaChave(registro, consulta) {
  return igualEstrutural(registro.mesa, consulta.mesa)
    && registro.recurso === consulta.recurso
    && igualEstrutural(registro.operacao, consulta.operacao)
    && igualEstrutural(registro.contextoAvaliacao, consulta.contextoAvaliacao);
}

/** Localiza declaração de capacidade exata; não avalia evidência nem libera operação. */
export function resolverCapacidadeMesa(consulta) {
  try {
    if (!consultaValida(consulta)) return { estado: "invalida" };
    const capacidades = descritorDeDados(consulta, "capacidades");
    for (const capacidade of capacidades) {
      if (!registroValido(capacidade)) return { estado: "invalida" };
    }

    const correspondencias = capacidades.filter((capacidade) => mesmaChave(capacidade, consulta));
    if (correspondencias.length === 0) return { estado: "ausente" };
    if (correspondencias.length > 1) return { estado: "ambigua" };
    return { estado: "encontrada", capacidade: structuredClone(correspondencias[0]) };
  } catch {
    return { estado: "invalida" };
  }
}
