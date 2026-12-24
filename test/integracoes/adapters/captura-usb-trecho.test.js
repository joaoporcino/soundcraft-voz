import assert from "node:assert/strict";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { capturarTrechoUsb, indiceDaDescoberta } from "../../../src/integracoes/adapters/captura-usb-trecho.js";

const configuracao = {
  pythonCaptura: join("ambiente de captura", "python.exe"),
  python: join("ambiente da transcrição", "python.exe"),
  dispositivo: "USB & microfone",
  api: "ASIO",
  canal: 3,
  taxa: 16000,
  duracao: 250,
};

function wavSintetico(taxa, quadros) {
  const bytes = quadros * 2;
  const audio = Buffer.alloc(44 + bytes);
  audio.write("RIFF", 0);
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(taxa, 24);
  audio.writeUInt32LE(taxa * 2, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(bytes, 40);
  return audio;
}

test("captura USB usa o Python configurado com worker fixo e argumentos separados", async () => {
  const { pythonCaptura, dispositivo, api, canal, taxa, duracao } = configuracao;
  const quadros = taxa * duracao / 1000;
  const audio = wavSintetico(taxa, quadros);
  const sinal = new AbortController().signal;
  const chamadas = [];
  let avisos = 0;

  const resultado = await capturarTrechoUsb(configuracao, {
    sinal,
    avisarInicio() { avisos++; },
    executarProcesso(executavel, args, { shell, signal, env }) {
      chamadas.push({ executavel, args, shell, signal, habilitaAsio: env.SD_ENABLE_ASIO });
      const stderr = new PassThrough();
      const execucao = Promise.resolve({ stdout: JSON.stringify({
        resultado: "ok", dispositivo: { indice: 0, nome: dispositivo, api }, canal,
        taxa_hz: taxa, quadros, captura_ms: duracao, wav_base64: audio.toString("base64"),
      }) });
      execucao.child = { stderr };
      queueMicrotask(() => stderr.end("captura_t2_aberta\n"));
      return execucao;
    },
  });

  assert.deepEqual(chamadas, [{
    executavel: pythonCaptura,
    args: [
      fileURLToPath(new URL("../../../scripts/diagnostico-usb.py", import.meta.url)), "--wav-para-transcricao",
      "--dispositivo", dispositivo, "--api", api, "--canal", "3", "--amostragem", "16000", "--duracao-ms", "250",
    ],
    shell: false, signal: sinal, habilitaAsio: "1",
  }]);
  assert.equal(avisos, 1);
  assert.deepEqual(resultado, {
    estado: "capturado", audio, origem: { indice: 0, nome: dispositivo, api, via_usb: canal },
    taxa, quadros, capturaMs: duracao,
  });
});

test("captura USB encerra após ENOENT do Python de captura sem tentar outro executável", async () => {
  const chamadas = [];
  let avisos = 0;

  const resultado = await capturarTrechoUsb(configuracao, {
    avisarInicio() { avisos++; },
    executarProcesso(executavel) {
      chamadas.push(executavel);
      const stderr = new PassThrough();
      const execucao = Promise.reject(Object.assign(new Error("Executável ausente"), { code: "ENOENT" }));
      execucao.child = { stderr };
      stderr.end();
      return execucao;
    },
  });

  assert.deepEqual(chamadas, [configuracao.pythonCaptura]);
  assert.equal(avisos, 0);
  assert.deepEqual(resultado, { estado: "falha", motivo: "falha_captura" });
});

test("captura pelo índice da descoberta habilita ASIO como na descoberta", async () => {
  const ambientes = [];
  await capturarTrechoUsb({ ...configuracao, dispositivo: indiceDaDescoberta("7|Windows WASAPI|Mic"),
    api: "Windows WASAPI", habilitarAsio: true }, {
    executarProcesso(_executavel, args, { env }) {
      ambientes.push([args[args.indexOf("--dispositivo") + 1], env.SD_ENABLE_ASIO]);
      const execucao = Promise.resolve({ stdout: "{}" });
      execucao.child = { stderr: new PassThrough() };
      return execucao;
    },
  });
  assert.deepEqual(ambientes, [["7", "1"]]);
  assert.equal(indiceDaDescoberta("sem-indice"), undefined);
});
