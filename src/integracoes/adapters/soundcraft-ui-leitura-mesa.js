import { criarRegistroGeracoes } from "../registro-geracoes.js";
import { criarProjecaoObservacoesMesa } from "../projecao-observacoes-mesa.js";
import { criarFonteObservacoesCanalSoundcraft } from "./soundcraft-ui-observacoes.js";
import { criarFonteObservacoesEnvioSoundcraft } from "./soundcraft-ui-observacoes-envio.js";

function dependenciasValidas(dependencias) {
  return dependencias !== null && typeof dependencias === "object" && !Array.isArray(dependencias)
    && dependencias.conn !== null && typeof dependencias.conn === "object"
    && typeof dependencias.mesa === "string" && dependencias.mesa.trim() !== ""
    && Number.isSafeInteger(dependencias.indiceCanal) && dependencias.indiceCanal >= 0
    && dependencias.indiceCanal <= 23
    && (dependencias.indiceAux === undefined
      || (Number.isSafeInteger(dependencias.indiceAux) && dependencias.indiceAux >= 0 && dependencias.indiceAux <= 9))
    && typeof dependencias.gerarGeracao === "function"
    && typeof dependencias.agora === "function";
}

/** Compõe apenas leitura inbound de mute/fader para um índice de canal explícito. */
export function criarComposicaoLeituraMesa(dependencias) {
  if (!dependenciasValidas(dependencias)) throw new TypeError("dependencias_invalidas");

  const { conn, mesa, indiceCanal, indiceAux, gerarGeracao, agora, prefixoGeracoes } = dependencias;
  const alvo = Object.freeze({ mesa, canal: `indice-${indiceCanal}` });
  const projecao = criarProjecaoObservacoesMesa(prefixoGeracoes);
  const registrarGeracao = criarRegistroGeracoes(prefixoGeracoes);
  let geracaoCompartilhada = null;
  const fonte = criarFonteObservacoesCanalSoundcraft({
    conn,
    projecao,
    alvosPorIndice: { [indiceCanal]: alvo },
    gerarGeracao() {
      const geracao = gerarGeracao();
      if (typeof geracao !== "string" || geracao.trim() === "" || !registrarGeracao(geracao)) {
        throw new Error("geracao_invalida_ou_reutilizada");
      }
      geracaoCompartilhada = geracao;
      return geracao;
    },
    agora,
  });

  const envioAlvo = indiceAux === undefined
    ? null
    : Object.freeze({ mesa, canal: `indice-${indiceCanal}`, saida: `indice-${indiceAux}` });
  const fonteEnvio = envioAlvo && criarFonteObservacoesEnvioSoundcraft({
    conn,
    alvo: envioAlvo,
    indiceCanal,
    indiceAux,
    gerarGeracao: () => geracaoCompartilhada,
    prefixoGeracoes,
    agora,
  });

  return Object.freeze({
    iniciar() {
      const canalIniciado = fonte.iniciar();
      const envioIniciado = fonteEnvio ? fonteEnvio.iniciar() : true;
      if (!canalIniciado || !envioIniciado) {
        fonte.parar();
        fonteEnvio?.parar();
        return false;
      }
      return true;
    },
    consultarMute: () => projecao.consultar(alvo, "mute"),
    consultarFader: () => projecao.consultar(alvo, "fader"),
    consultarMuteEnvio: () => {
      if (!envioAlvo) throw new Error("indice_aux_nao_configurado");
      return fonteEnvio.consultar("mute");
    },
    consultarNivelEnvio: () => {
      if (!envioAlvo) throw new Error("indice_aux_nao_configurado");
      return fonteEnvio.consultar("nivel");
    },
    parar() {
      const canalParado = fonte.parar();
      const envioParado = fonteEnvio?.parar() ?? false;
      return canalParado || envioParado;
    },
  });
}
