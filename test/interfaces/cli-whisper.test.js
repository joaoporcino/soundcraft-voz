import assert from "node:assert/strict";
import { mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Writable } from "node:stream";
import test from "node:test";
import { executarCli } from "../../src/interfaces/cli-leitura.js";

async function rodar(args, whisper, sinalAbortar) {
  let stdout = "";
  let stderr = "";
  const codigo = await executarCli(["audio", "transcrever", ...args], {
    whisper, sinalAbortar,
    stdout: { write: (texto) => { stdout += texto; } },
    stderr: { write: (texto) => { stderr += texto; } },
  });
  assert.equal(stderr, "");
  return { codigo, stdout };
}

function simularProcesso(resultado, erro = null, antesDeResponder) {
  const chamadas = [];
  return {
    chamadas,
    whisper: {
      python: "python-fixture",
      executar(comando, argumentos, opcoes, callback) {
        const chamada = { comando, argumentos, opcoes, audio: [] };
        chamadas.push(chamada);
        const stdin = new Writable({
          write(chunk, _encoding, done) {
            chamada.audio.push(chunk);
            done();
          },
          final(done) {
            antesDeResponder?.();
            callback(erro, resultado, "diagnóstico do processo não deve aparecer");
            done();
          },
        });
        return { stdin };
      },
    },
  };
}

async function prepararAudio(t) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-whisper-"));
  const arquivo = join(pasta, "trecho.wav");
  t.after(async () => {
    await rm(arquivo, { force: true });
    await rmdir(pasta);
  });
  const amostras = 160;
  const audio = Buffer.alloc(44 + 2 * amostras);
  audio.write("RIFF", 0);
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(16_000, 24);
  audio.writeUInt32LE(32_000, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(2 * amostras, 40);
  await writeFile(arquivo, audio);
  return { arquivo, audio };
}

test("o comando de áudio passa pela CLI e pela porta antes de encaminhar bytes ao worker", async (t) => {
  const { arquivo, audio } = await prepararAudio(t);
  const fixture = simularProcesso(JSON.stringify({ estado: "transcrito", texto: "Frase fictícia." }));
  const ajuda = await rodar(["--help"], fixture.whisper);
  assert.equal(ajuda.codigo, 0);
  assert.match(ajuda.stdout, /--autorizar-local/);
  assert.equal(fixture.chamadas.length, 0);

  const modelo = resolve("modelo-ficticio");
  const args = ["--arquivo", arquivo, "--modelo", modelo, "--autorizar-local", "true", "--json"];
  const resposta = await rodar(args, fixture.whisper);
  assert.equal(resposta.codigo, 0);
  const { solicitacao, ...resultado } = JSON.parse(resposta.stdout);
  assert.ok(solicitacao);
  assert.deepEqual(resultado, { estado: "transcrito", texto: "Frase fictícia." });

  assert.equal(fixture.chamadas.length, 1);
  const [chamada] = fixture.chamadas;
  assert.equal(chamada.comando, "python-fixture");
  assert.equal(chamada.argumentos[0], "-I");
  assert.match(chamada.argumentos[1], /whisper-worker\.py$/);
  assert.equal(chamada.argumentos[2], modelo);
  assert.equal(chamada.opcoes.env.HF_HUB_OFFLINE, "1");
  assert.equal(chamada.opcoes.timeout, 60_000);
  assert.deepEqual(Buffer.concat(chamada.audio), audio);
});

test("consentimento, silêncio e falhas do processo têm resultados distintos", async (t) => {
  const { arquivo } = await prepararAudio(t);
  const silencio = simularProcesso('{"estado":"sem_fala"}');
  const publicar = (fixture, consentimento = "true") =>
    rodar(["--arquivo", arquivo, "--autorizar-local", consentimento, "--json"], fixture.whisper);
  assert.deepEqual(JSON.parse((await publicar(silencio, "false")).stdout), { estado: "recusado" });
  assert.equal(silencio.chamadas.length, 0);
  const semFala = await publicar(silencio);
  assert.equal(semFala.codigo, 0);
  assert.equal(JSON.parse(semFala.stdout).estado, "sem_fala");

  for (const [fixture, motivo] of [
    [simularProcesso('{"estado":"falha","motivo":"modelo_ausente"}'), "modelo_ausente"],
    [simularProcesso('{"estado":"falha","motivo":"audio_invalido"}'), "audio_invalido"],
    [simularProcesso("", { code: "ENOENT" }), "motor_indisponivel"],
    [simularProcesso("", { killed: true }), "prazo_excedido"],
    [simularProcesso("mensagem inválida"), "falha_execucao"],
  ]) {
    const resposta = await publicar(fixture);
    assert.equal(resposta.codigo, 1);
    const { solicitacao, ...resultado } = JSON.parse(resposta.stdout);
    assert.ok(solicitacao);
    assert.deepEqual(resultado, { estado: "falha", motivo });
  }
});

test("CLI descarta transcrição tardia após cancelar o WAV em processamento", async (t) => {
  const { arquivo } = await prepararAudio(t);
  const controle = new AbortController();
  const fixture = simularProcesso('{"estado":"transcrito","texto":"resposta tardia"}', null, () => controle.abort());
  const resultado = await rodar(
    ["--arquivo", arquivo, "--autorizar-local", "true", "--json"], fixture.whisper, controle.signal,
  );
  assert.equal(resultado.codigo, 1);
  const { solicitacao, ...resposta } = JSON.parse(resultado.stdout);
  assert.ok(solicitacao);
  assert.deepEqual(resposta, { estado: "cancelado" });
  assert.equal(fixture.chamadas.length, 1);
  assert.equal(fixture.chamadas[0].opcoes.signal, controle.signal);
});
