import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { capturarMesaUi, capturarTracoMesaUi } from "../../scripts/capturar-mesa-ui.js";
import { escopoTraco, projetarMensagem } from "../../scripts/traco-mesa-ui.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";

async function preparar(t, opcoes) {
  const dir = await mkdtemp(join(tmpdir(), "captura-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const mesa = criarMesaUiSimulada({ sobrescritas: { "i.0.name": "Maria Silva", "i.3.aux.2.value": 0.5 }, ...opcoes });
  const porta = await mesa.listen();
  t.after(() => mesa.close());
  return { mesa, porta, saida: join(dir, "captura.jsonl") };
}

const lerLinhas = async (saida) => (await readFile(saida, "utf8")).trim().split("\n").map((l) => JSON.parse(l));

test("captura somente leitura grava o dump, mascara nomes e não escreve na mesa", async (t) => {
  const { mesa, porta, saida } = await preparar(t);
  const resumo = await capturarMesaUi({ endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 600, aliveMs: 100 });
  assert.ok(resumo.chaves > 6000);
  assert.equal(resumo.escrita, null);
  assert.deepEqual(mesa.comandos, []);
  const linhas = await lerLinhas(saida);
  const texto = linhas.map((l) => l.frame).join("\n");
  assert.match(texto, /SETS\^i\.0\.name\^nome-\d+/);
  assert.ok(!texto.includes("Maria Silva"));
  assert.ok(linhas.some((l) => l.direcao === "saida" && l.frame === "3:::ALIVE"));
});

test("modo bruto preserva os nomes", async (t) => {
  const { porta, saida } = await preparar(t);
  await capturarMesaUi({ endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 300, bruto: true });
  assert.ok((await readFile(saida, "utf8")).includes("Maria Silva"));
});

for (const eco of [false, true]) {
  test(`escrita reversível detecta eco ao emissor = ${eco} e restaura o valor`, async (t) => {
    const { mesa, porta, saida } = await preparar(t, { eco });
    const resumo = await capturarMesaUi({
      endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 300, janelaMs: 300,
      escrever: "SETD^i.3.aux.2.value^0.3",
    });
    assert.equal(resumo.escrita.ecoAoEmissor, eco);
    assert.equal(resumo.escrita.repasseAoObservador, true);
    assert.equal(resumo.escrita.restauracaoObservada, true);
    assert.equal(mesa.ler("i.3.aux.2.value"), 0.5);
    assert.deepEqual(mesa.comandos, ["3:::SETD^i.3.aux.2.value^0.3", "3:::SETD^i.3.aux.2.value^0.5"]);
  });
}

test("recusa escrita em caminho desconhecido sem enviar nada", async (t) => {
  const { mesa, porta, saida } = await preparar(t);
  await assert.rejects(capturarMesaUi({
    endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 300, escrever: "SETD^i.99.aux.99.value^0.3",
  }), /valor_inicial_desconhecido/);
  assert.deepEqual(mesa.comandos, []);
});

test("recusa frame de escrita malformado", async () => {
  await assert.rejects(capturarMesaUi({ endereco: "127.0.0.1:1", escrever: "GET^x" }), /escrita_invalida/);
});

test("captura sanitizada conserva quadros e mudanças permitidas e os reproduz sem escrita", { timeout: 8000 }, async (t) => {
  const estado = {
    "i.19.mix": 0.25,
    "i.19.name": "Nome fictício",
    "sys.auth.token": "segredo-ficticio",
    "i.19.aux.9.mute": 2,
    "i.19.aux.9.value": 0,
    "i.18.mix": 0.131,
    "a.9.matrix": 0,
  };
  const { mesa, porta, saida } = await preparar(t, { estado, sobrescritas: {} });
  const atualizacao = mesa.ativo.then(() => mesa.alterar("i.19.aux.9.value", 0.75));
  await Promise.all([
    atualizacao,
    capturarTracoMesaUi({ endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 1000, aliveMs: 100 }),
  ]);

  const cru = await readFile(saida, "utf8");
  assert.doesNotMatch(cru, /Nome fictício|segredo-ficticio|sys\.auth\.token|i\.19\.name|i\.18\.mix|127\.0\.0\.1/);
  const [cabecalho, ...eventos] = await lerLinhas(saida);
  assert.equal(cabecalho.formato, "soundcraft.mesa-ui-traco.v1");
  assert.equal(cabecalho.origem, "simulada");
  assert.deepEqual([cabecalho.canal, cabecalho.aux], [20, 10]);
  assert.equal(eventos[0].evento, "abertura");
  const fim = eventos.findIndex(({ evento }) => evento === "fim");
  assert.ok(fim > 0);
  assert.ok(eventos.slice(fim + 1).every(({ evento }) => evento === "fechamento"));
  assert.ok(eventos.every(({ ms }, indice) => Number.isFinite(ms) && ms >= (eventos[indice - 1]?.ms ?? 0)));

  const entradas = eventos.filter(({ direcao }) => direcao === "entrada");
  const inicial = [
    "SETD^i.19.mix^0.25",
    "SETD^i.19.aux.9.value^0",
    "SETD^a.9.matrix^0",
  ];
  const mudanca = ["SETD^i.19.aux.9.value^0.75"];
  assert.deepEqual(entradas.map(({ linhasRetidas }) => linhasRetidas), [inicial, mudanca]);
  assert.ok(entradas[1].ms > entradas[0].ms);
  assert.deepEqual(entradas[0].contagens, { setd: 5, sets: 2, alive: 0, vu2: 0, outras: 0 });
  const dumpOriginal = Object.entries(estado).map(([chave, valor]) =>
    `${typeof valor === "number" ? "SETD" : "SETS"}^${chave}^${valor}`);
  assert.equal(entradas[0].bytes, Buffer.byteLength(`3:::${dumpOriginal.join("\n")}`));
  assert.ok(mesa.ws.mensagensCliente.length > 0);
  assert.ok(mesa.ws.mensagensCliente.every((mensagem) => mensagem === "3:::ALIVE"));
  assert.deepEqual(mesa.comandos, []);

  const replay = criarMesaUiSimulada({ traco: saida });
  const portaReplay = await replay.listen();
  t.after(() => replay.close());
  const conexao = new WebSocket(`ws://127.0.0.1:${portaReplay}`);
  t.after(() => conexao.close());
  const esperados = [inicial, mudanca].map((linhas) => `3:::${linhas.join("\n")}`);
  const recebidos = [];
  const completos = Promise.withResolvers();
  conexao.addEventListener("message", ({ data }) => {
    recebidos.push(data);
    if (recebidos.length === esperados.length) completos.resolve();
  });
  await once(conexao, "open", { signal: t.signal });
  conexao.send("3:::SETD^i.19.aux.9.value^0.5");
  await Promise.race([completos.promise, once(conexao, "close", { signal: t.signal })]);
  assert.deepEqual(recebidos, esperados);
  assert.ok(replay.ws.mensagensCliente.includes("3:::SETD^i.19.aux.9.value^0.5"));
  assert.deepEqual(replay.comandos, []);

  entradas[0].linhasRetidas.push("SETS^sys.auth.token^segredo-ficticio");
  const adulterado = join(dirname(saida), "adulterado.jsonl");
  await writeFile(adulterado, [cabecalho, ...eventos].map((linha) => JSON.stringify(linha)).join("\n"));
  assert.throws(() => criarMesaUiSimulada({ traco: adulterado }));
});

test("captura sanitizada recusa saída existente antes de abrir a conexão", async (t) => {
  const { mesa, porta, saida } = await preparar(t);
  await writeFile(saida, "captura anterior");
  await assert.rejects(capturarTracoMesaUi({ endereco: `127.0.0.1:${porta}`, saida, duracaoMs: 100 }), { code: "EEXIST" });
  assert.equal(await readFile(saida, "utf8"), "captura anterior");
  assert.equal(mesa.ws.upgradeCount, 0);
});

test("captura sanitizada limita medidores e binários a metadados", () => {
  const permitir = escopoTraco(20, 10);
  const mensagem = "3:::VU2^amostra-ficticia\nALIVE";
  assert.deepEqual(projetarMensagem(mensagem, permitir), {
    tipo: "texto", bytes: Buffer.byteLength(mensagem),
    contagens: { setd: 0, sets: 0, alive: 1, vu2: 1, outras: 0 },
    linhasRetidas: ["ALIVE"],
  });
  const bytes = new Uint8Array([8, 97, 255]);
  assert.deepEqual(projetarMensagem(bytes.buffer, permitir), { tipo: "binario", bytes: 3 });
});
