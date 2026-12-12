import { randomUUID } from "node:crypto";

const LIMITE_WAV = 3 * 1024 * 1024;
const recusado = (motivo) => ({ estado: "recusado", motivo });

/** Fonte injetável de trechos completos, com uma geração válida por captura. */
export function criarFonteCapturaMulticanalSimulada({ evento } = {}) {
  if (typeof evento !== "string" || !evento.trim()) throw new TypeError("evento_de_captura_invalido");
  const trechos = new WeakMap();
  let atual;

  function interromper() {
    const anterior = atual;
    atual = undefined;
    anterior?.controle.abort();
  }

  function iniciar(vinculos) {
    interromper();
    if (!Array.isArray(vinculos) || !vinculos.length) throw new TypeError("vinculos_de_captura_invalidos");
    const vias = new Map();
    for (const { via, pessoa } of vinculos) {
      if (!Number.isSafeInteger(via) || via <= 0 || typeof pessoa !== "string" || !pessoa.trim()) {
        throw new TypeError("vinculo_de_captura_invalido");
      }
      vias.set(via, vias.has(via) ? null : { pessoa, proxima: 1 });
    }

    const geracao = { controle: new AbortController(), vias };
    atual = geracao;

    function publicar({ via, sequencia, audio } = {}) {
      const chave = Object.freeze({});
      function guardar(resultado) {
        trechos.set(chave, resultado);
        return chave;
      }
      if (atual !== geracao) return guardar(recusado("geracao_de_captura_invalida"));
      const vinculo = vias.get(via);
      if (!vinculo) return guardar(recusado("origem_de_audio_incerta"));
      if (sequencia !== vinculo.proxima) {
        interromper();
        return guardar(recusado("descontinuidade_de_captura"));
      }
      if (!(audio instanceof Uint8Array) || !audio.byteLength || audio.byteLength > LIMITE_WAV) {
        interromper();
        return guardar(recusado("audio_de_captura_invalido"));
      }
      vinculo.proxima += 1;
      return guardar({
        estado: "capturado", evento, pessoa: vinculo.pessoa, via, solicitacao: randomUUID(),
        audio: Buffer.from(audio), sinal: geracao.controle.signal,
      });
    }

    return Object.freeze({
      publicar,
      interromper() {
        if (atual === geracao) interromper();
      },
    });
  }

  function consumir(chave) {
    const trecho = trechos.get(chave);
    if (!trecho) return recusado("trecho_desconhecido_ou_consumido");
    trechos.delete(chave);
    if (trecho.sinal?.aborted) return recusado("geracao_de_captura_invalida");
    return trecho;
  }

  return Object.freeze({ iniciar, consumir });
}
