import { randomUUID } from "node:crypto";
import { SoundcraftUI } from "soundcraft-ui-fork";
import { criarComposicaoLeituraMesa } from "./soundcraft-ui-leitura-mesa.js";

/** Contrato da porta: docs/especificacoes/aplicacao/piloto-voz-retorno.md#composição-inicial-de-leitura. */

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
    && (d.indiceAux === undefined || (Number.isSafeInteger(d.indiceAux) && d.indiceAux >= 0 && d.indiceAux <= 9))
    && (d.SoundcraftUIConstructor === undefined || typeof d.SoundcraftUIConstructor === "function")
    && (d.webSocketCtor === undefined || typeof d.webSocketCtor === "function")
    && (d.gerarGeracao === undefined || typeof d.gerarGeracao === "function")
    && (d.agora === undefined || typeof d.agora === "function");
}

const CONSULTAS = Object.freeze({
  mute: "consultarMute",
  fader: "consultarFader",
  muteEnvio: "consultarMuteEnvio",
  nivelEnvio: "consultarNivelEnvio",
});

/**
 * Cria a sessão de leitura da mesa sobre o fork fixado. Só lê mensagens recebidas; não oferece escrita.
 * O chamador conduz abertura, prazos e encerramento pela porta.
 */
export function criarSessaoLeituraSoundcraft(dependencias) {
  if (!dependenciasValidas(dependencias)) throw new TypeError("dependencias_invalidas");

  const {
    endereco, mesa, indiceCanal, indiceAux,
    SoundcraftUIConstructor = SoundcraftUI, webSocketCtor,
    gerarGeracao, agora = Date.now,
  } = dependencias;
  const opcoes = { targetIP: endereco };
  if (webSocketCtor !== undefined) opcoes.webSocketCtor = webSocketCtor;
  const { conn } = new SoundcraftUIConstructor(opcoes);
  const prefixoGeracoes = gerarGeracao === undefined ? randomUUID() + ":" : undefined;
  let sequencia = 0n;
  const leitura = criarComposicaoLeituraMesa({
    conn, mesa, indiceCanal, indiceAux, agora, prefixoGeracoes,
    gerarGeracao: gerarGeracao ?? (() => prefixoGeracoes + (++sequencia).toString()),
  });
  const campos = Object.freeze(indiceAux === undefined ? ["mute", "fader"] : Object.keys(CONSULTAS));

  return Object.freeze({
    campos,
    acompanharEstado({ aoEstado, aoFalhar, aoEncerrar }) {
      const assinatura = conn.status$.subscribe({
        next: (evento) => aoEstado(evento?.type ?? "STATUS_INVALIDO"),
        error: (erro) => aoFalhar(erro ?? new Error("status_stream_erro")),
        complete: () => aoEncerrar(),
      });
      if (!assinatura || typeof assinatura.unsubscribe !== "function") throw new Error("status_indisponivel");
      return () => assinatura.unsubscribe();
    },
    iniciarLeitura: () => leitura.iniciar(),
    conectar: () => conn.connect(),
    desconectar: () => conn.disconnect(),
    consultar(campo) {
      if (!campos.includes(campo)) throw new Error("campo_nao_configurado");
      return leitura[CONSULTAS[campo]]();
    },
    pararLeitura: () => { leitura.parar(); },
  });
}
