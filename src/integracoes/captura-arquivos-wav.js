/**
 * Backend da porta de captura que reproduz arquivos WAV, um por via, sem abrir dispositivo. Serve à simulação
 * do residente de voz.
 */
import { readFile } from "node:fs/promises";

const LIMITE_ARQUIVO = 20 * 1024 * 1024;
/** Silêncio depois do último arquivo, para o detector fechar o trecho e vencer a espera pela continuação. */
const CAUDA_MS = 2000;

/** PCM de um WAV mono de 16 bits na taxa pedida; não converte nem reamostra. */
export async function lerPcmWav(caminho, taxa) {
  const invalido = () => new Error("audio_simulado_invalido");
  let dados;
  try {
    dados = await readFile(caminho);
  } catch {
    throw new Error("audio_simulado_ilegivel");
  }
  if (dados.length > LIMITE_ARQUIVO || dados.toString("latin1", 0, 4) !== "RIFF"
    || dados.toString("latin1", 8, 12) !== "WAVE") throw invalido();
  let formato;
  for (let posicao = 12; posicao + 8 <= dados.length;) {
    const tipo = dados.toString("latin1", posicao, posicao + 4);
    const tamanho = dados.readUInt32LE(posicao + 4);
    const corpo = dados.subarray(posicao + 8, posicao + 8 + tamanho);
    if (tipo === "fmt " && corpo.length >= 16) {
      formato = corpo.readUInt16LE(0) === 1 && corpo.readUInt16LE(2) === 1
        && corpo.readUInt32LE(4) === taxa && corpo.readUInt16LE(14) === 16;
    } else if (tipo === "data") {
      if (!formato || corpo.length !== tamanho || tamanho % 2) throw invalido();
      return Buffer.from(corpo);
    }
    posicao += 8 + tamanho + (tamanho % 2);
  }
  throw invalido();
}

/**
 * `dispositivos`: `[{identificador, nome, api, audios: Map(via -> pcm)}]`; via sem áudio fica em silêncio.
 * `intervaloMs` é a espera entre blocos; sem ele, o tempo real do bloco. `fim` resolve quando todos os fluxos
 * abertos entregaram o áudio ou foram fechados.
 */
export function criarBackendArquivosWav({ dispositivos, intervaloMs }) {
  const emissoes = [];

  return Object.freeze({
    async listar() {
      return dispositivos.map(({ identificador, nome, api, audios }) => ({
        identificador, nome, api, canais: Math.max(...audios.keys()), taxas: null,
      }));
    },

    async abrir({ entrada, canais, formato }, { aoQuadros }) {
      const { audios } = dispositivos.find(({ identificador }) => identificador === entrada);
      const bytes = formato.quadrosPorBloco * 2;
      const duracaoMs = (formato.quadrosPorBloco * 1000) / formato.taxa;
      const maior = Math.max(0, ...canais.map((via) => audios.get(via)?.length ?? 0));
      const total = Math.ceil(maior / bytes) + Math.ceil(CAUDA_MS / duracaoMs);
      let temporizador;
      let terminar;
      emissoes.push(new Promise((resolver) => { terminar = resolver; }));

      function emitir(sequencia) {
        if (sequencia > total) return terminar();
        const inicio = (sequencia - 1) * bytes;
        const dados = Buffer.alloc(bytes * canais.length);
        canais.forEach((via, posicao) => {
          const audio = audios.get(via);
          for (let i = 0; audio && i < bytes && inicio + i + 1 < audio.length; i += 2) {
            dados.writeInt16LE(audio.readInt16LE(inicio + i), i * canais.length + posicao * 2);
          }
        });
        aoQuadros({ sequencia, perda: false, dados });
        temporizador = setTimeout(emitir, intervaloMs ?? duracaoMs, sequencia + 1);
      }

      return {
        formato: { ...formato, canais: canais.length },
        iniciar() { temporizador = setTimeout(emitir, intervaloMs ?? duracaoMs, 1); },
        async fechar() {
          clearTimeout(temporizador);
          terminar();
        },
      };
    },

    fim: () => Promise.all(emissoes),
  });
}
