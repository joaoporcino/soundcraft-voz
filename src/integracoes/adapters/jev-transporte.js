import { validarRespostaJevChoice } from "./jev-choice-validacao.js";

const ERRO = "jev_transport_error";

function objeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function jsonValido(valor) {
  const vistos = new Set();
  function conferir(item) {
    if (item === null || typeof item === "string" || typeof item === "boolean") return;
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw new Error(ERRO);
      return;
    }
    if (typeof item !== "object" || vistos.has(item)) throw new Error(ERRO);
    vistos.add(item);
    if (Array.isArray(item)) {
      for (let indice = 0; indice < item.length; indice += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(item, String(indice));
        if (!descriptor || !("value" in descriptor)) throw new Error(ERRO);
        conferir(descriptor.value);
      }
    } else {
      if (Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) throw new Error(ERRO);
      for (const chave of Reflect.ownKeys(item)) {
        if (typeof chave !== "string") throw new Error(ERRO);
        const descriptor = Object.getOwnPropertyDescriptor(item, chave);
        if (!descriptor?.enumerable || !("value" in descriptor)) throw new Error(ERRO);
        conferir(descriptor.value);
      }
    }
    vistos.delete(item);
  }
  conferir(valor);
  const serializado = JSON.stringify(valor);
  if (serializado === undefined) throw new Error(ERRO);
  return serializado;
}

function bytes(texto) {
  return new TextEncoder().encode(texto).byteLength;
}

async function lerCorpoLimitado(body, maxBytes, signal) {
  if (!body || typeof body.getReader !== "function") throw new Error(ERRO);
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let total = 0;
  let texto = "";
  let encerrado = false;
  let resolverAbort;
  const marcadorAbort = Symbol('abortado');
  const abortado = signal ? new Promise(resolve => { resolverAbort = resolve; }) : null;
  const cancelar = () => {
    try {
      const cancelamento = reader.cancel();
      if (cancelamento && typeof cancelamento.catch === "function") cancelamento.catch(() => {});
    } catch { /* cancelamento é best effort */ }
  };
  const abortar = () => { cancelar(); resolverAbort(marcadorAbort); };
  let listenerRegistrado = false;
  try {
    if (signal) {
      signal.addEventListener("abort", abortar, { once: true });
      listenerRegistrado = true;
    }
    while (true) {
      if (signal?.aborted) throw new Error(ERRO);
      const leitura = reader.read();
      const resultado = abortado ? await Promise.race([leitura, abortado]) : await leitura;
      if (resultado === marcadorAbort) throw new Error(ERRO);
      const { done, value } = resultado;
      if (signal?.aborted) throw new Error(ERRO);
      if (done) break;
      if (!(value instanceof Uint8Array)) throw new Error(ERRO);
      total += value.byteLength;
      if (total > maxBytes) throw new Error(ERRO);
      texto += decoder.decode(value, { stream: true });
    }
    texto += decoder.decode();
    encerrado = true;
    return texto;
  } finally {
    if (!encerrado) cancelar();
    if (listenerRegistrado) signal.removeEventListener("abort", abortar);
    try { reader.releaseLock(); } catch { /* leitura pendente mantém o lock */ }
  }
}

function validarEndpoint(endpoint, local) {
  if (typeof endpoint !== "string" || endpoint.trim() === "") throw new Error(ERRO);
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error(ERRO);
  }
  const destinoValido = local
    ? url.protocol === "http:" && url.hostname === "127.0.0.1"
    : url.protocol === "https:" && Boolean(url.hostname);
  if (!destinoValido || url.username || url.password || url.hash) {
    throw new Error(ERRO);
  }
  return url.href;
}

function validarExpectativas(expectativas) {
  const resultado = validarRespostaJevChoice({
    perguntas: expectativas,
    resposta: { answers: Object.fromEntries((Array.isArray(expectativas) ? expectativas : []).map(({ id, tipo, opcoes }) => [
      id,
      tipo === "noul" ? { type: "noul", noul: 0 } : { type: "choice", choice: Array.isArray(opcoes) ? opcoes[0] : undefined },
    ])) },
  });
  if (!resultado.valido) throw new Error(ERRO);
}

function validarPerguntas(questions, expectativas) {
  if (!objeto(questions) || Object.keys(questions).length !== expectativas.length) throw new Error(ERRO);
  for (const { id, tipo, opcoes } of expectativas) {
    const pergunta = questions[id];
    if (tipo === 'noul') {
      if (!Object.hasOwn(questions, id) || !objeto(pergunta) || pergunta.type !== 'noul'
          || typeof pergunta.instructions !== 'string' || pergunta.instructions.trim() === '') throw new Error(ERRO);
      continue;
    }
    if (!Object.hasOwn(questions, id) || !objeto(pergunta) || pergunta.type !== 'choice'
        || !objeto(pergunta.criteria) || opcoes.length > 255) throw new Error(ERRO);
    const criterios = Object.keys(pergunta.criteria);
    if (criterios.length !== opcoes.length || criterios.some(chave => !opcoes.includes(chave)
        || typeof pergunta.criteria[chave] !== 'string' || pergunta.criteria[chave].trim() === '')) throw new Error(ERRO);
  }
}

export function criarTransporteJev({ fetchImpl, endpoint, obterCredencial, model, maxBytes, local = false } = {}) {
  const url = validarEndpoint(endpoint, local);
  if (typeof fetchImpl !== "function" || (!local && typeof obterCredencial !== "function")
    || typeof model !== "string" || model.trim() === ""
    || !Number.isSafeInteger(maxBytes) || maxBytes <= 0) throw new Error(ERRO);

  return async function transportar({ state, questions, expectativas } = {}, { signal } = {}) {
    try {
      const copia = JSON.parse(jsonValido({ state, questions, expectativas }));
      validarExpectativas(copia.expectativas);
      validarPerguntas(copia.questions, copia.expectativas);
      const corpo = jsonValido({ model, state: copia.state, questions: copia.questions });
      if (bytes(corpo) > maxBytes) throw new Error(ERRO);
      if (signal?.aborted) throw new Error(ERRO);
      const headers = { "Content-Type": "application/json" };
      if (!local) {
        const credencial = await obterCredencial();
        if (typeof credencial !== "string" || credencial.trim() === "") throw new Error(ERRO);
        headers.Authorization = `Bearer ${credencial}`;
      }
      if (signal?.aborted) throw new Error(ERRO);

      const respostaHttp = await fetchImpl(url, {
        method: "POST",
        redirect: "error",
        headers,
        body: corpo,
        ...(signal === undefined ? {} : { signal }),
      });
      if (!respostaHttp || !respostaHttp.ok || respostaHttp.status < 200 || respostaHttp.status >= 300) {
        try { Promise.resolve(respostaHttp?.body?.cancel()).catch(() => {}); } catch { /* melhor esforço */ }
        throw new Error(ERRO);
      }

      const texto = await lerCorpoLimitado(respostaHttp.body, maxBytes, signal);
      let resposta;
      try {
        resposta = JSON.parse(texto);
      } catch {
        throw new Error(ERRO);
      }
      const validacao = validarRespostaJevChoice({ perguntas: copia.expectativas, resposta });
      if (!validacao.valido) throw new Error(ERRO);
      return resposta;
    } catch {
      throw new Error(ERRO);
    }
  };
}
