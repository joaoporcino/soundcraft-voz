import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { getEventListeners } from "node:events";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { criarBackendSounddevice } from "../../../src/integracoes/adapters/captura-continua-sounddevice.js";
import { criarCapturadorAudio } from "../../../src/integracoes/captura-porta.js";

const script = fileURLToPath(new URL("../../fixtures/fonte_captura_simulada.py", import.meta.url));
const python = process.env.SOUNDCRAFT_PYTHON ?? (process.platform === "win32" ? "python" : "python3");
const pedido = {
  entrada: "0|Simulada|USB simulada", canais: [4, 2],
  formato: { taxa: 48000, representacao: "int16", quadrosPorBloco: 4 },
};
const amostras = (dados) => Array.from({ length: dados.length / 2 }, (_, indice) => dados.readInt16LE(indice * 2));

// Sob carga, o Python leva segundos para abrir e sair: aqui o prazo só evita travamento.
// O cenário que prova o prazo de encerramento informa o próprio.
const SEM_PRAZO = { prazoListagemMs: 600_000, prazoEncerramentoMs: 600_000 };

function cenario(t, nome, opcoes = {}) {
  const processos = [];
  const backend = criarBackendSounddevice({
    python, script, ambiente: { ...process.env, CENARIO_CAPTURA: nome }, ...SEM_PRAZO, ...opcoes,
    spawn: (...args) => {
      const processo = spawn(...args);
      processos.push({ processo, saiu: new Promise((resolver) => processo.once("close", resolver)) });
      return processo;
    },
  });
  t.after(() => processos.forEach(({ processo }) => processo.kill("SIGKILL")));
  return { backend, processos, capturador: criarCapturadorAudio({ backend }) };
}

async function ateFim(capturador, opcoes = {}, formato = pedido.formato) {
  const blocos = [];
  let avisar;
  const fim = new Promise((resolver) => { avisar = resolver; });
  const inicio = await capturador.iniciarCaptura({ ...pedido, formato }, {
    aoBloco: (bloco) => blocos.push(bloco), aoEncerrar: avisar, ...opcoes,
  });
  assert.equal(inicio.estado, "capturando");
  return { inicio, blocos, fim: await fim };
}

test("processo real entrega as vias pedidas separadas e encerra pelo fim da entrada", async (t) => {
  const { capturador, processos } = cenario(t, "normal");
  assert.deepEqual(await capturador.listarEntradas(), { estado: "ok", entradas: [{
    identificador: pedido.entrada, nome: "USB simulada", api: "Simulada", canais: 4, taxas: null,
  }] });
  const blocos = [];
  let recebeu;
  const doisBlocos = new Promise((resolver) => { recebeu = resolver; });
  const inicio = await capturador.iniciarCaptura(pedido, {
    aoBloco: (bloco) => { blocos.push(bloco); if (blocos.length === 4) recebeu(); },
  });
  assert.equal(inicio.estado, "capturando");
  await doisBlocos;
  assert.deepEqual(await capturador.encerrarCaptura(inicio.execucao), { estado: "encerrada" });
  assert.deepEqual(blocos.slice(0, 4).map(({ sequencia, canal, dados }) => [sequencia, canal, amostras(dados)]), [
    [1, 4, [400, 401, 402, 403]], [1, 2, [200, 201, 202, 203]],
    [2, 4, [400, 401, 402, 403]], [2, 2, [200, 201, 202, 203]],
  ]);
  const { processo } = processos.at(-1);
  assert.equal(processo.exitCode, 0);
  assert.equal(processo.signalCode, null);
});

test("perda, bloco incompleto, saída do processo, quadro truncado e falha de leitura interrompem sem entregar o resto", async (t) => {
  for (const [nome, motivo] of [
    ["perda", "descontinuidade_de_captura"],
    ["curto", "bloco_de_captura_incompleto"],
    ["saida", "captura_interrompida"],
    ["truncado", "captura_interrompida"],
    ["leitura_falha", "falha_dispositivo_audio"],
  ]) {
    const { capturador, processos } = cenario(t, nome);
    const { inicio, blocos, fim } = await ateFim(capturador);
    assert.deepEqual(fim, { execucao: inicio.execucao, estado: "interrompida", motivo }, nome);
    assert.deepEqual(blocos.map(({ sequencia }) => sequencia), [1, 1], nome);
    assert.deepEqual(await capturador.encerrarCaptura(inicio.execucao), { estado: "encerrada" }, nome);
    await processos.at(-1).saiu;
  }
});

test("CAPTURA-TEMPO-REAL: áudio muito acima do tempo decorrido encerra com motivo próprio", async (t) => {
  // Relógio parado: só a margem separa a rajada aceita do excesso.
  const { capturador, processos } = cenario(t, "normal", { relogio: () => 0 });
  const { inicio, blocos, fim } = await ateFim(capturador, {}, { ...pedido.formato, quadrosPorBloco: 4800 });
  assert.deepEqual(fim, { execucao: inicio.execucao, estado: "interrompida", motivo: "audio_acima_do_tempo_real" });
  // Blocos de 100 ms em duas vias: a margem de 10 s são 100 blocos de cada.
  assert.equal(blocos.length, 200);
  await processos.at(-1).saiu;
});

test("processo que não atende ao encerramento é morto no prazo", async (t) => {
  const { capturador, processos } = cenario(t, "sem_retorno", { prazoEncerramentoMs: 100 });
  const inicio = await capturador.iniciarCaptura(pedido, { aoBloco: () => assert.fail("não há bloco") });
  assert.equal(inicio.estado, "capturando");
  assert.deepEqual(await capturador.encerrarCaptura(inicio.execucao), { estado: "encerrada" });
  const { processo } = processos.at(-1);
  assert.ok(processo.exitCode !== null || processo.signalCode !== null);
});

test("cancelar durante a abertura ou a captura mata o processo e não deixa ouvinte", async (t) => {
  const lento = cenario(t, "abertura_lenta");
  const abertura = new AbortController();
  const inicio = lento.capturador.iniciarCaptura(pedido, {
    aoBloco: () => assert.fail("não há bloco"), sinal: abertura.signal,
  });
  while (lento.processos.length < 2) await new Promise((resolver) => setImmediate(resolver));
  abertura.abort();
  assert.deepEqual(await inicio, { estado: "cancelado" });
  await lento.processos[1].saiu;
  assert.equal(getEventListeners(abertura.signal, "abort").length, 0);

  const normal = cenario(t, "normal");
  const captura = new AbortController();
  const { fim } = await ateFim(normal.capturador, { sinal: captura.signal, aoBloco: () => captura.abort() });
  assert.equal(fim.motivo, "cancelada");
  await normal.processos.at(-1).saiu;
  assert.equal(getEventListeners(captura.signal, "abort").length, 0);
});

test("entrada ausente, formato recusado e Python inexistente não abrem captura", async (t) => {
  const { backend, processos } = cenario(t, "normal");
  const eventos = { aoQuadros: () => assert.fail("sem dados"), aoFalha: () => assert.fail("sem aviso") };
  await assert.rejects(backend.abrir({ ...pedido, entrada: "0|Simulada|Outra" }, eventos), { motivo: "dispositivo_ausente" });
  await assert.rejects(backend.abrir({ ...pedido, canais: [5] }, eventos), { motivo: "formato_invalido" });
  await Promise.all(processos.map(({ saiu }) => saiu));

  const sem = criarCapturadorAudio({ backend: criarBackendSounddevice({ python: "python-inexistente-soundcraft" }) });
  assert.deepEqual(await sem.listarEntradas(), { estado: "falha", motivo: "backend_indisponivel" });
  assert.throws(() => criarBackendSounddevice(), TypeError);
});
