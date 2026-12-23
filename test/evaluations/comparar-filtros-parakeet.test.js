import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { compararPerfisParakeet } from "../../scripts/comparar-filtros-parakeet.js";

test("compara os mesmos áudios nos quatro perfis sem publicar as frases", async () => {
  const amostras = [
    { audio: Buffer.from([1]), frase: "FRASE PRIVADA" },
    { audio: Buffer.from([2]), frase: null },
    { audio: Buffer.from([3]) },
  ];
  const chamadas = [];
  let tempo = 0;
  const saida = await compararPerfisParakeet(amostras, { modelo: "local" }, {
    agora: () => tempo,
    criarSessao({ modelo, perfilAudio }) {
      assert.equal(modelo, "local");
      chamadas.push([perfilAudio, "abriu"]);
      return {
        iniciar: async () => ({ estado: "pronto" }),
        encerrar: async () => { chamadas.push([perfilAudio, "fechou"]); },
        async motor({ audio }) {
          chamadas.push([perfilAudio, audio]);
          tempo += 4;
          if (audio[0] === 2) return { estado: "sem_fala" };
          if (audio[0] === 3) return { estado: "falha", motivo: "audio_invalido" };
          return { estado: "transcrito", texto: perfilAudio === "original" ? "Frase errada" : "Frase, privada!" };
        },
      };
    },
  });
  assert.deepEqual(chamadas, ["original", "ganho", "ganho-compressao", "adaptativo"].flatMap((perfil) => [
    [perfil, "abriu"], ...amostras.map(({ audio }) => [perfil, audio]), [perfil, "fechou"],
  ]));
  assert.deepEqual(saida.perfis.map(({ p50_ms, p95_ms, com_referencia, acertos, falhas }) =>
    [p50_ms, p95_ms, com_referencia, acertos, falhas]), [
    [4, 4, 2, 1, 1], [4, 4, 2, 2, 1], [4, 4, 2, 2, 1], [4, 4, 2, 2, 1],
  ]);
  assert.deepEqual(saida.perfis[1].tentativas.map(({ transcricao_diferente }) => transcricao_diferente), [true, false, false]);
  assert.doesNotMatch(JSON.stringify(saida), /frase|privada/i);
});

test("fecha o worker quando a carga do motor falha", async () => {
  let encerrou = 0;
  await assert.rejects(compararPerfisParakeet([{ audio: Buffer.from([1]) }], {}, {
    criarSessao: () => ({
      iniciar: async () => ({ estado: "falha", motivo: "modelo_ausente" }),
      encerrar: async () => { encerrou += 1; },
    }),
  }), /sessao_indisponivel:original:modelo_ausente/);
  assert.equal(encerrou, 1);
});

test("CLI lê manifesto UTF-8 com BOM e omite o caminho de uma gravação ausente", async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-filtros-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const manifesto = join(pasta, "amostras.json");
  await writeFile(manifesto, "\uFEFF" + JSON.stringify({ amostras: [{ wav: "arquivo-privado.wav" }] }));
  const script = fileURLToPath(new URL("../../scripts/comparar-filtros-parakeet.js", import.meta.url));
  const resultado = spawnSync(process.execPath, [script, "--amostras", manifesto, "--python", "sem-uso", "--modelo", "sem-uso"], {
    encoding: "utf8", windowsHide: true,
  });
  assert.equal(resultado.status, 1);
  assert.equal(resultado.stdout, "");
  assert.equal(resultado.stderr.trim(), "wav_indisponivel:1");
});
