import { consultarLeituraSoundcraft } from "../aplicacao/composicao-consulta-leitura.js";

let executado = false;

function parametrosValidos(valor) {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return false;
  const chaves = ["endereco", "indiceCanal", "indiceAux", "prazoObservacaoMs", "prazoDesconexaoMs", "mesa"];
  return Object.keys(valor).length === chaves.length
    && chaves.every((chave) => Object.hasOwn(valor, chave))
    && typeof valor.endereco === "string"
    && typeof valor.mesa === "string" && valor.mesa.trim() !== "" && valor.mesa.length <= 64
    && Number.isSafeInteger(valor.indiceCanal) && valor.indiceCanal >= 0 && valor.indiceCanal <= 23
    && Number.isSafeInteger(valor.indiceAux) && valor.indiceAux >= 0 && valor.indiceAux <= 9
    && Number.isSafeInteger(valor.prazoObservacaoMs) && valor.prazoObservacaoMs >= 250
    && valor.prazoObservacaoMs <= 60_000
    && valor.prazoDesconexaoMs === 500;
}

function responder(resultado, codigo) {
  if (executado) process.exit(1);
  executado = true;
  try {
    process.send(resultado, () => process.exit(codigo));
  } catch {
    process.exit(1);
  }
}

process.on("message", async (params) => {
  if (executado || !parametrosValidos(params)) {
    responder({ observacoes: null, status: null, encerramento: "incerto", motivo: "solicitacao_invalida" }, 1);
    return;
  }
  executado = true;
  try {
    const resultado = await consultarLeituraSoundcraft(params);
    process.send({
      observacoes: resultado.observacoes,
      status: resultado.conexao,
      encerramento: resultado.encerramento,
      ...(resultado.motivo ? { motivo: resultado.motivo } : {}),
    }, () => process.exit(0));
  } catch {
    process.send({
      observacoes: null,
      status: null,
      encerramento: "incerto",
      motivo: "falha_consulta",
    }, () => process.exit(1));
  }
});

process.on("disconnect", () => process.exit(1));
process.send?.({ tipo: "pronto" }, (erro) => { if (erro) process.exit(1); });
