import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const SCRIPT = fileURLToPath(new URL("../../scripts/ensaiar-visita-m1.js", import.meta.url));
const executar = promisify(execFile);
const ETAPAS = [
  "cadastrar_conexao", "leitura_inicial", "leitura_indisponivel", "leitura_restabelecida", "validar_leitura",
  "leitura_sem_escrita", "verificar_eco", "comissionar_envio", "escritas_do_t5", "nivel_final",
];
const CAMPO = "i.19.aux.9.value";

async function ensaiar(t, args) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-teste-ensaio-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const saida = join(pasta, "ensaio");
  const execucao = await executar(process.execPath, [SCRIPT, "--saida", saida, "--prazo-ms", "500", ...args], {
    timeout: 90_000, windowsHide: true, env: { ...process.env, SOUNDCRAFT_REGISTRO: "" },
  }).then((r) => ({ codigo: 0, ...r }), ({ code, stdout, stderr }) => ({ codigo: code, stdout, stderr }));
  const relatorio = JSON.parse(await readFile(join(saida, "relatorio.json"), "utf8"));
  return { ...execucao, relatorio, saida };
}

test("ensaio com eco confere leitura, verificação de eco e T5 comprovado", { timeout: 120_000 }, async (t) => {
  const { codigo, stdout, relatorio, saida } = await ensaiar(t, []);
  assert.equal(codigo, 0, stdout);
  assert.equal(relatorio.formato, "soundcraft.ensaio_visita_m1.v1");
  assert.equal(relatorio.conclusao, "roteiro_conferido");
  assert.equal(relatorio.origem, "simulada");
  assert.deepEqual(relatorio.alvo, { mesa: "mesa-ensaio", canal: 20, aux: 10 });
  assert.deepEqual(relatorio.etapas.map((e) => e.id), ETAPAS);
  assert.ok(relatorio.etapas.every((e) => e.conferida), JSON.stringify(relatorio.etapas));
  assert.match(relatorio.etapas.find((e) => e.id === "verificar_eco").resultado, /^eco_ao_emissor=true repasse=true restaurada=true$/);
  assert.equal(relatorio.etapas.find((e) => e.id === "comissionar_envio").resultado, "comprovado");
  assert.deepEqual(relatorio.escritas_recebidas, [
    `3:::SETD^${CAMPO}^0.01`, `3:::SETD^${CAMPO}^0`, `3:::SETD^${CAMPO}^0.01`, `3:::SETD^${CAMPO}^0`,
  ]);
  assert.equal(relatorio.nivel_final, 0);
  assert.deepEqual(relatorio.achados, []);
  assert.deepEqual((await readdir(saida)).sort(), [
    "comissionamento.json", "leitura-indisponivel.json", "leitura-inicial.json", "leitura-restabelecida.json",
    "relatorio.json", "verificacao-eco.jsonl",
  ]);
  for (const etapa of relatorio.etapas) assert.ok(!JSON.stringify(etapa.comando).includes(saida), "comando sem caminho local");
});

test("ensaio sem eco registra T5 inconclusivo sem reenvio e exige restauração manual", { timeout: 120_000 }, async (t) => {
  const { codigo, relatorio } = await ensaiar(t, ["--sem-eco"]);
  assert.equal(codigo, 0);
  assert.equal(relatorio.eco, false);
  assert.equal(relatorio.conclusao, "roteiro_conferido");
  const etapa = (id) => relatorio.etapas.find((e) => e.id === id);
  assert.equal(etapa("verificar_eco").resultado, "eco_ao_emissor=false repasse=true restaurada=true");
  assert.equal(etapa("comissionar_envio").resultado, "inconclusivo");
  assert.equal(etapa("comissionar_envio").codigo, 1);
  assert.equal(etapa("escritas_do_t5").resultado, JSON.stringify(["0.01"]));
  assert.equal(relatorio.nivel_final, 0.01);
  assert.deepEqual(relatorio.achados, ["restauracao_manual_necessaria", "controlador_sem_eco_nao_confirma_ajuste"]);
});

test("ensaio recusa argumentos inválidos e pasta existente antes de abrir o simulador", { timeout: 30_000 }, async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-teste-ensaio-"));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const rodar = (args) => executar(process.execPath, [SCRIPT, ...args], { timeout: 15_000, windowsHide: true })
    .then((r) => ({ codigo: 0, ...r }), ({ code, stdout, stderr }) => ({ codigo: code, stdout, stderr }));
  for (const args of [[], ["--saida", join(pasta, "a"), "--canal", "25"], ["--saida", join(pasta, "b"), "--endereco", "10.0.0.1"]]) {
    const { codigo, stdout } = await rodar(args);
    assert.equal(codigo, 2, args.join(" "));
    assert.equal(stdout, "");
  }
  const existente = join(pasta, "existente");
  await mkdir(existente);
  const { codigo, stderr } = await rodar(["--saida", existente]);
  assert.equal(codigo, 1);
  assert.match(stderr, /saida_ja_existe/);
  assert.deepEqual(await readdir(existente), []);
  assert.deepEqual((await readdir(pasta)).sort(), ["existente"]);
});
