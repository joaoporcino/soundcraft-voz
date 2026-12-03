import { criarProjecaoObservacoesMesa } from "../integracoes/projecao-observacoes-mesa.js";
import { criarFonteObservacoesCanalSoundcraft } from "../integracoes/adapters/soundcraft-ui-observacoes.js";

function dependenciasValidas(dependencias) {
  return dependencias !== null && typeof dependencias === "object" && !Array.isArray(dependencias)
    && dependencias.conn !== null && typeof dependencias.conn === "object"
    && typeof dependencias.mesa === "string" && dependencias.mesa.trim() !== ""
    && Number.isSafeInteger(dependencias.indiceCanal) && dependencias.indiceCanal >= 0
    && dependencias.indiceCanal <= 23
    && typeof dependencias.gerarGeracao === "function"
    && typeof dependencias.agora === "function";
}

/** Compõe apenas leitura inbound de mute/fader para um índice de canal explícito. */
export function criarComposicaoLeituraMesa(dependencias) {
  if (!dependenciasValidas(dependencias)) throw new TypeError("dependencias_invalidas");

  const { conn, mesa, indiceCanal, gerarGeracao, agora } = dependencias;
  const alvo = Object.freeze({ mesa, canal: `indice-${indiceCanal}` });
  const projecao = criarProjecaoObservacoesMesa();
  const geracoesUsadas = new Set();
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn,
    projecao,
    alvosPorIndice: { [indiceCanal]: alvo },
    gerarGeracao() {
      const geracao = gerarGeracao();
      if (typeof geracao !== "string" || geracao.trim() === "" || geracoesUsadas.has(geracao)) {
        throw new Error("geracao_invalida_ou_reutilizada");
      }
      geracoesUsadas.add(geracao);
      return geracao;
    },
    agora,
  });

  return Object.freeze({
    iniciar: () => fonte.iniciar(),
    consultarMute: () => projecao.consultar(alvo, "mute"),
    consultarFader: () => projecao.consultar(alvo, "fader"),
    parar: () => fonte.parar(),
  });
}
