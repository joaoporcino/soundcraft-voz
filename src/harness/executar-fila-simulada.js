import { criarPlanoAcoes } from "./criar-plano-acoes.js";

function ehObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function cancelada(signal) {
  return signal?.aborted === true;
}

function resultadoParcial(estado, resultados, posicao, etapa, erro) {
  return {
    estado,
    resultados,
    parou_em: { posicao, etapa, ...(erro === undefined ? {} : { erro }) },
  };
}

const ESTADOS_TERMINAIS_HANDLER = new Set([
  "negado", "indisponivel", "resultado_desconhecido", "falha", "cancelado",
]);

function retornoHandlerValido(resposta) {
  if (!ehObjeto(resposta) || typeof resposta.estado !== "string") return false;
  const chaves = Object.keys(resposta).sort();
  if (resposta.estado === "concluido") {
    return chaves.length === 2
      && chaves[0] === "estado"
      && chaves[1] === "retorno"
      && Object.hasOwn(resposta, "retorno")
      && resposta.retorno !== undefined;
  }
  return ESTADOS_TERMINAIS_HANDLER.has(resposta.estado)
    && chaves.length === 1
    && chaves[0] === "estado";
}

/** Coordena handlers injetados em sequência para testes locais; não é executor de produção. */
export async function executarFilaSimulada(planoRecebido, dependencias) {
  const resultados = [];
  if (!ehObjeto(planoRecebido) || planoRecebido.valido !== true || !ehObjeto(planoRecebido.plano)) {
    return { estado: "invalido", resultados, erro: "plano_invalido" };
  }
  if (!ehObjeto(dependencias)) return { estado: "invalido", resultados, erro: "dependencias_invalidas" };

  const { despachantes, autorizarAcao, signal, continuarNegados = false } = dependencias;
  if (typeof continuarNegados !== "boolean") return { estado: "invalido", resultados, erro: "dependencias_invalidas" };
  if (typeof autorizarAcao !== "function") {
    return { estado: "invalido", resultados, erro: "autorizador_ausente" };
  }
  if (!ehObjeto(despachantes)) return { estado: "invalido", resultados, erro: "despachantes_invalidos" };
  if (signal !== undefined && (!ehObjeto(signal) || typeof signal.aborted !== "boolean")) {
    return { estado: "invalido", resultados, erro: "sinal_cancelamento_invalido" };
  }

  const planoValidado = criarPlanoAcoes(planoRecebido.plano.acoes);
  if (!planoValidado.valido) {
    return { estado: "invalido", resultados, erro: "plano_invalido", detalhe: planoValidado.erro };
  }
  const acoes = planoValidado.plano.acoes;
  const concluidas = new Set();
  const pendentes = [];
  let primeiraNegacao;
  const dependenciasDe = (acao) => Object.values(acao.parametros).flatMap((valor) => (
    valor && typeof valor === "object" && Number.isInteger(valor.acao) ? [valor.acao] : []
  ));
  const pendente = (acao, motivo) => ({ posicao: acao.posicao, operacao_id: acao.operacao_id, ...(motivo && { motivo }) });
  const parar = (estado, indice, etapa, erro, tentada = false) => {
    const resultado = resultadoParcial(estado, resultados, acoes[indice].posicao, etapa, erro);
    if (!continuarNegados) return resultado;
    const restantes = [...pendentes, ...acoes.slice(indice + (tentada ? 1 : 0)).map((acao) => pendente(acao))];
    return restantes.length ? { ...resultado, pendentes: restantes } : resultado;
  };

  // Captura um snapshot de dados próprios para não reler um mapa mutável após awaits.
  const handlersCapturados = new Map();
  for (let indice = 0; indice < acoes.length; indice += 1) {
    const id = acoes[indice].operacao_id;
    if (handlersCapturados.has(id)) continue;

    let descriptor;
    try {
      descriptor = Object.getOwnPropertyDescriptor(despachantes, id);
    } catch {
      return { estado: "invalido", resultados, erro: "despachante_invalido", posicao: indice + 1 };
    }
    if (descriptor === undefined) {
      return { estado: "invalido", resultados, erro: "despachante_ausente", posicao: indice + 1 };
    }
    if (!Object.hasOwn(descriptor, "value") || typeof descriptor.value !== "function") {
      return { estado: "invalido", resultados, erro: "despachante_invalido", posicao: indice + 1 };
    }
    handlersCapturados.set(id, descriptor.value);
  }

  if (cancelada(signal)) return { estado: "cancelado", resultados };

  for (const [indice, acao] of acoes.entries()) {
    if (cancelada(signal)) return parar("cancelado", indice, "antes_da_autorizacao");
    if (continuarNegados && dependenciasDe(acao).some((posicao) => !concluidas.has(posicao))) {
      pendentes.push(pendente(acao, "dependencia_nao_concluida"));
      continue;
    }

    let autorizada;
    try {
      autorizada = await autorizarAcao(structuredClone(acao), signal);
    } catch {
      if (cancelada(signal)) return parar("cancelado", indice, "autorizacao");
      return parar("falha", indice, "autorizacao", "autorizacao_lancou");
    }
    if (cancelada(signal)) return parar("cancelado", indice, "apos_autorizacao");
    if (autorizada !== true) return parar("recusado", indice, "autorizacao");

    let retorno;
    try {
      retorno = await handlersCapturados.get(acao.operacao_id)(structuredClone(acao), signal);
    } catch {
      const estado = cancelada(signal) ? "cancelado" : "falha";
      const erro = estado === "cancelado" ? "retorno_desconhecido_ao_cancelar" : "despachante_lancou";
      return parar(estado, indice, "despacho", erro, true);
    }

    let retornoCopiado;
    try {
      retornoCopiado = structuredClone(retorno);
    } catch {
      return parar("falha", indice, "registro_retorno", "retorno_nao_copiavel", true);
    }
    resultados.push({ posicao: acao.posicao, operacao_id: acao.operacao_id, resposta: retornoCopiado });
    if (!retornoHandlerValido(retornoCopiado)) {
      return parar("falha", indice, "despacho", "resposta_despachante_invalida", true);
    }
    if (retornoCopiado.estado !== "concluido") {
      if (continuarNegados && retornoCopiado.estado === "negado" && !cancelada(signal)) {
        primeiraNegacao ??= { posicao: acao.posicao, etapa: "despacho", erro: "negado" };
        continue;
      }
      const estado = retornoCopiado.estado === "negado"
        ? "recusado"
        : retornoCopiado.estado === "cancelado" ? "cancelado" : "falha";
      return parar(estado, indice, "despacho", retornoCopiado.estado, true);
    }
    concluidas.add(acao.posicao);
    if (cancelada(signal)) return parar("cancelado", indice, "apos_despacho", undefined, true);
  }

  if (primeiraNegacao) return { estado: "recusado", resultados, parou_em: primeiraNegacao, ...(pendentes.length && { pendentes }) };
  return { estado: "concluido", resultados, ...(pendentes.length && { pendentes }) };
}
