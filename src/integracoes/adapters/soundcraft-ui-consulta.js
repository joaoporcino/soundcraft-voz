import { randomUUID } from "node:crypto";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { criarComposicaoLeituraMesa } from "../../aplicacao/composicao-leitura-mesa.js";
import { consultarMesaLimitada } from "../../aplicacao/consulta-limitada-mesa.js";

function enderecoValido(endereco) {
  return typeof endereco === "string" && endereco.length > 0 && endereco.length <= 253
    && endereco.trim() === endereco && !/[\s/@\\?#]/.test(endereco)
    && !/^[a-z][a-z\d+.-]*:\/\//i.test(endereco);
}

function dependenciasValidas(d) {
  return d !== null && typeof d === "object" && !Array.isArray(d)
    && enderecoValido(d.endereco)
    && typeof d.mesa === "string" && d.mesa.trim() !== ""
    && Number.isSafeInteger(d.indiceCanal) && d.indiceCanal >= 0 && d.indiceCanal <= 23
    && Number.isSafeInteger(d.indiceAux) && d.indiceAux >= 0 && d.indiceAux <= 9
    && Number.isSafeInteger(d.prazoObservacaoMs) && d.prazoObservacaoMs >= 0 && d.prazoObservacaoMs <= 2_147_483_647
    && Number.isSafeInteger(d.prazoDesconexaoMs) && d.prazoDesconexaoMs >= 0 && d.prazoDesconexaoMs <= 2_147_483_647
    && (d.SoundcraftUIConstructor === undefined || typeof d.SoundcraftUIConstructor === "function")
    && (d.webSocketCtor === undefined || typeof d.webSocketCtor === "function")
    && (d.gerarGeracao === undefined || typeof d.gerarGeracao === "function")
    && (d.agora === undefined || typeof d.agora === "function");
}

/** Executa uma consulta limitada de canal e AUX. Não oferece operações de escrita. */
export async function consultarSoundcraftLimitada(dependencias) {
  if (!dependenciasValidas(dependencias)) throw new TypeError("dependencias_invalidas");

  const {
    endereco, mesa, indiceCanal, indiceAux, prazoObservacaoMs, prazoDesconexaoMs,
    SoundcraftUIConstructor = SoundcraftUI, webSocketCtor,
    gerarGeracao = randomUUID, agora = Date.now,
  } = dependencias;
  const opcoes = { targetIP: endereco };
  if (webSocketCtor !== undefined) opcoes.webSocketCtor = webSocketCtor;
  const ui = new SoundcraftUIConstructor(opcoes);
  const composicao = criarComposicaoLeituraMesa({
    conn: ui.conn, mesa, indiceCanal, indiceAux, gerarGeracao, agora,
  });
  return consultarMesaLimitada({
    conn: ui.conn, composicao, prazoObservacaoMs, prazoDesconexaoMs,
  });
}
