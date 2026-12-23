import { writeFileSync } from "node:fs";
import { setTimeout as esperar } from "node:timers/promises";
import { testarVozPiloto } from "../../src/aplicacao/composicao-teste-voz-piloto.js";

/** Respostas do transporte Jev falso, uma por rodada do laço. */
export const resposta = (escolhas) => ({
  model: "jev-fixture", usage: { input_tokens: 10, output_tokens: 2 },
  answers: Object.fromEntries(Object.entries(escolhas).map(([id, choice]) => [id, { type: "choice", choice }])),
});
export const operacao = (id) => resposta({ operacao: id });
export const ajuste = (extra) => resposta({ destino: "d1", canal: "c1", direcao: "aumentar", quantidade: "5", ...extra });

/**
 * Teste de voz pelo laço, com captura, transcrição e Jev falsos. `roteiro` é a resposta de cada chamada ao
 * Jev; uma função permite intervir durante a chamada, e `intervir` envolve o laço entre as etapas.
 */
export function criarFala({ arquivo, laco, config }) {
  return async function falar(roteiro, {
    pessoa = "bia", autorizarJev = true, frase = "aumenta cinco no violão", configuracao = config,
    intervir = (original) => original,
  } = {}) {
    writeFileSync(arquivo, JSON.stringify(configuracao));
    const corpos = [];
    const resultado = await testarVozPiloto({
      arquivo, pessoa, dispositivo: "Driver USB", api: "ASIO", duracao: 1000, taxa: 48000, prazoMs: 5000,
      python: "python-modelo", pythonCaptura: "python-captura", modelo: "modelo-local",
      autorizarLocal: true, autorizarJev,
    }, {
      laco: intervir(laco),
      obterCredencial: () => "credencial-falsa",
      criarSessao: () => ({
        iniciar: async () => ({ estado: "pronto" }),
        motor: async () => ({ estado: "transcrito", texto: frase }),
        encerrar: async () => {},
      }),
      capturarAudio: async ({ canal }) => {
        const wav = Buffer.alloc(44 + 96000);
        wav.write("RIFF", 0);
        wav.writeUInt32LE(36 + 96000, 4);
        wav.write("WAVEfmt ", 8);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(48000, 24);
        wav.writeUInt32LE(96000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(96000, 40);
        return {
          resultado: "ok", dispositivo: { indice: 2, nome: "Driver USB", api: "ASIO" },
          canal, taxa_hz: 48000, quadros: 48000, captura_ms: 1000, wav_base64: wav.toString("base64"),
        };
      },
      async fetchImpl(_url, { body }) {
        corpos.push(JSON.parse(body));
        const proxima = roteiro[corpos.length - 1];
        if (proxima === undefined) throw new Error("chamada além do roteiro");
        return new Response(JSON.stringify(typeof proxima === "function" ? proxima() : proxima));
      },
    });
    // Um comando ainda em trânsito apareceria aqui antes da conferência.
    await esperar(50);
    return { resultado, corpos };
  };
}
