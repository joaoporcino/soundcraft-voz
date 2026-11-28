const CAMPOS_CAPACIDADE = [
  "mesa", "recurso", "operacao", "contextoAvaliacao",
  "suporteMesa", "suporteAdapter", "restricoes", "evidencia",
];
const ESTADOS_RESOLUCAO = new Set(["invalida", "ausente", "ambigua", "encontrada"]);
const ESTADOS_SUPORTE = new Set(["suportado", "nao_suportado", "desconhecido"]);
const CAMPOS_EVIDENCIA = ["origem", "metodo", "afirmacao", "escopo"];
const CAMPOS_OPCIONAIS_EVIDENCIA = ["versoes", "data"];

function textoNaoVazio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function objetoPlano(valor) {
  if (valor === null || typeof valor !== "object" || Array.isArray(valor)) return false;
  const prototipo = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function chavesExatas(valor, chaves) {
  if (!objetoPlano(valor)) return false;
  const proprias = Reflect.ownKeys(valor);
  return proprias.length === chaves.length
    && proprias.every((chave) => typeof chave === "string" && chaves.includes(chave));
}

function valorProprio(valor, nome) {
  const descritor = Object.getOwnPropertyDescriptor(valor, nome);
  return descritor && Object.hasOwn(descritor, "value") ? descritor.value : undefined;
}

function jsonPlano(valor, vistos = new Set()) {
  if (valor === null || typeof valor === "string" || typeof valor === "boolean") return true;
  if (typeof valor === "number") return Number.isFinite(valor);
  if (typeof valor !== "object" || vistos.has(valor)) return false;
  vistos.add(valor);
  try {
    const proprias = Reflect.ownKeys(valor);
    if (Array.isArray(valor)) {
      if (proprias.some((chave) => chave !== "length" && (typeof chave !== "string" || !/^(0|[1-9]\d*)$/.test(chave)))) return false;
      for (let i = 0; i < valor.length; i += 1) {
        const item = Object.getOwnPropertyDescriptor(valor, String(i));
        if (!item || !Object.hasOwn(item, "value") || !jsonPlano(item.value, vistos)) return false;
      }
      return proprias.length === valor.length + 1;
    }
    if (!objetoPlano(valor) || proprias.some((chave) => typeof chave !== "string")) return false;
    return proprias.every((chave) => {
      const propriedade = Object.getOwnPropertyDescriptor(valor, chave);
      return propriedade && Object.hasOwn(propriedade, "value") && jsonPlano(propriedade.value, vistos);
    });
  } finally {
    vistos.delete(valor);
  }
}

function evidenciasValidas(evidencias) {
  if (!Array.isArray(evidencias) || evidencias.length === 0 || !jsonPlano(evidencias)) return false;
  return evidencias.every((evidencia) => {
    if (!objetoPlano(evidencia)) return false;
    const chaves = Reflect.ownKeys(evidencia);
    if (chaves.some((chave) => typeof chave !== "string")) return false;
    if (CAMPOS_EVIDENCIA.some((campo) => !Object.hasOwn(evidencia, campo))) return false;
    if (chaves.some((chave) => !CAMPOS_EVIDENCIA.includes(chave) && !CAMPOS_OPCIONAIS_EVIDENCIA.includes(chave))) return false;
    const origem = valorProprio(evidencia, "origem");
    const metodo = valorProprio(evidencia, "metodo");
    const afirmacao = valorProprio(evidencia, "afirmacao");
    const escopo = valorProprio(evidencia, "escopo");
    if (!textoNaoVazio(origem) || !textoNaoVazio(metodo) || !textoNaoVazio(afirmacao)
      || !objetoPlano(escopo) || !jsonPlano(escopo)) return false;
    if (Object.hasOwn(evidencia, "versoes")) {
      const versoes = valorProprio(evidencia, "versoes");
      if (!objetoPlano(versoes) || !jsonPlano(versoes)) return false;
    }
    if (Object.hasOwn(evidencia, "data") && !textoNaoVazio(valorProprio(evidencia, "data"))) return false;
    return true;
  });
}

function capacidadeValida(capacidade) {
  return chavesExatas(capacidade, CAMPOS_CAPACIDADE)
    && jsonPlano(capacidade)
    && objetoPlano(valorProprio(capacidade, "mesa"))
    && textoNaoVazio(valorProprio(capacidade, "recurso"))
    && objetoPlano(valorProprio(capacidade, "operacao"))
    && objetoPlano(valorProprio(capacidade, "contextoAvaliacao"))
    && ESTADOS_SUPORTE.has(valorProprio(capacidade, "suporteMesa"))
    && ESTADOS_SUPORTE.has(valorProprio(capacidade, "suporteAdapter"))
    && objetoPlano(valorProprio(capacidade, "restricoes"))
    && jsonPlano(valorProprio(capacidade, "restricoes"))
    && Array.isArray(valorProprio(capacidade, "evidencia"));
}

function resposta(estado, motivo) {
  return { estado, ...(motivo === undefined ? {} : { motivo }) };
}

/** Classifica uma declaração resolvida; nunca autoriza nem confirma suporte físico. */
export function avaliarCapacidadeMesa(resolucao, { verificarEvidencias } = {}) {
  try {
    if (!objetoPlano(resolucao) || !Object.hasOwn(resolucao, "estado")) return resposta("invalida");
    const estadoResolucao = valorProprio(resolucao, "estado");
    if (!ESTADOS_RESOLUCAO.has(estadoResolucao)) return resposta("invalida");
    if (estadoResolucao !== "encontrada") return resposta("bloqueada", estadoResolucao);
    if (!chavesExatas(resolucao, ["estado", "capacidade"])) return resposta("invalida");

    const capacidade = valorProprio(resolucao, "capacidade");
    if (!capacidadeValida(capacidade)) return resposta("invalida");
    const suporteMesa = valorProprio(capacidade, "suporteMesa");
    const suporteAdapter = valorProprio(capacidade, "suporteAdapter");
    const motivosNegacao = [];
    if (suporteMesa === "nao_suportado") motivosNegacao.push("mesa_nao_suportada");
    if (suporteAdapter === "nao_suportado") motivosNegacao.push("adapter_nao_suportado");
    if (motivosNegacao.length > 0) return { estado: "negada", motivos: motivosNegacao };

    if (suporteMesa === "desconhecido" || suporteAdapter === "desconhecido") {
      return resposta("desconhecida", "suporte_desconhecido");
    }
    const evidencias = valorProprio(capacidade, "evidencia");
    if (evidencias.length === 0) return resposta("desconhecida", "evidencia_ausente");
    if (!evidenciasValidas(evidencias)) return resposta("invalida", "evidencia_invalida");
    if (typeof verificarEvidencias !== "function") return resposta("desconhecida", "verificador_evidencia_ausente");

    let verificadas;
    try {
      verificadas = verificarEvidencias(structuredClone(evidencias), structuredClone(capacidade));
    } catch {
      return resposta("desconhecida", "falha_no_verificador_evidencia");
    }
    if (verificadas !== true) return resposta("desconhecida", "evidencia_nao_verificada");
    return resposta("candidata");
  } catch {
    return resposta("desconhecida", "falha_na_avaliacao");
  }
}
