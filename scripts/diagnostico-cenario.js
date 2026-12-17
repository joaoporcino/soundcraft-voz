import { run } from "node:test";

export const TIPOS_FALHA = new Set([
  "assercao", "prazo_excedido", "cancelado", "ausente", "duplicado", "pulado", "pendente", "erro_cenario", "falha_processo",
]);

function tipoDeErro(erro) {
  if (erro?.failureType === "testTimeoutFailure") return "prazo_excedido";
  if (["aborted", "testAborted", "cancelledByParent"].includes(erro?.failureType)
    || erro?.name === "AbortError" || erro?.code === "ABORT_ERR" || erro?.message === "This operation was aborted") return "cancelado";
  if (erro?.cause?.code === "ERR_ASSERTION" || erro?.code === "ERR_ASSERTION") return "assercao";
  return "erro_cenario";
}

export async function diagnosticarCenario(arquivo, nome) {
  const literal = nome.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&");
  const eventos = run({ files: [arquivo], testNamePatterns: [new RegExp("^" + literal + "$")] });
  let ocorrencias = 0;
  let primeiraFalha;
  for await (const { type, data } of eventos) {
    if (type !== "test:pass" && type !== "test:fail") continue;
    const selecionado = data.name === nome && data.details?.type !== "suite";
    let tipo;
    if (selecionado) {
      ocorrencias += 1;
      if (data.skip) tipo = "pulado";
      else if (data.todo) tipo = "pendente";
      else if (type === "test:fail") tipo = tipoDeErro(data.details?.error);
    } else if (type === "test:fail" && data.details?.error?.failureType !== "subtestsFailed") {
      tipo = "falha_processo";
    }
    if (tipo) primeiraFalha ??= { tipo, ...(Number.isSafeInteger(data.line) && data.line > 0 ? { linha: data.line } : {}) };
  }
  if (ocorrencias > 1) return { estado: "falhou", primeira_falha: primeiraFalha ?? { tipo: "duplicado" }, ocorrencias };
  primeiraFalha ??= ocorrencias === 0 ? { tipo: "ausente" } : undefined;
  if (!primeiraFalha) return { estado: "passou" };
  const estado = ["ausente", "pulado", "pendente"].includes(primeiraFalha.tipo) ? "ausente" : "falhou";
  return { estado, primeira_falha: primeiraFalha };
}
