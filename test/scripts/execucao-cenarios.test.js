import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { executarEmFaixas, lerConcorrencia } from "../../scripts/execucao-cenarios.js";
import { verificar } from "../../scripts/verificar-aderencia.js";

const SCRIPT = fileURLToPath(new URL("../../scripts/verificar-aderencia.js", import.meta.url));
const LIMITE_TRAVAMENTO_MS = 60_000;
const IMPORTS = [
  'import test from "node:test";', 'import assert from "node:assert/strict";',
  'import { existsSync, rmSync, writeFileSync } from "node:fs";',
  'import { spawn } from "node:child_process";',
  'import { setTimeout as esperar } from "node:timers/promises";', "",
].join("\n");

/** Repositório temporário com um critério por referência [arquivo, cenário], na ordem recebida. */
function fixture(t, arquivos, referencias) {
  const raiz = mkdtempSync(join(tmpdir(), "soundcraft-faixas-"));
  // No Node 22 do Windows, rmSync não repete quando a pasta é o diretório de um processo que ainda está saindo.
  t.after(() => rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  const escrever = (nome, conteudo) => {
    mkdirSync(dirname(join(raiz, nome)), { recursive: true });
    writeFileSync(join(raiz, nome), conteudo);
  };
  const git = (...args) => execFileSync("git", [
    "-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture",
    "-c", "core.hooksPath=.git/hooks-inativos", ...args,
  ], { cwd: raiz, stdio: "pipe" });
  git("init", "-q");
  escrever("package.json", '{"type":"module"}');
  escrever("src/prova.js", "export const prova = true;\n");
  escrever("docs/contrato.md", "# Critério\nEnsaio local.\n");
  for (const [nome, corpo] of Object.entries(arquivos)) escrever("test/" + nome, IMPORTS + corpo);
  escrever("docs/estado/estado.json", JSON.stringify({ entregas: [{
    id: "PROVA", spec: ["docs/contrato.md"], codigo: ["src/prova.js"],
    testes: [...new Set([...Object.keys(arquivos), ...referencias.map(([nome]) => nome)])].map((nome) => "test/" + nome),
    rastreabilidade: referencias.map(([nome, cenario], i) => ({
      id: "CR-" + (i + 1), secao: "docs/contrato.md#critério", codigo: ["src/prova.js"],
      testes: [{ arquivo: "test/" + nome, cenario }],
    })),
  }] }));
  git("add", ".");
  git("commit", "-qm", "registra provas");
  return { raiz, rodar: (opcoes) => verificar({ raiz, todos: true, ...opcoes }) };
}

function ambiente(extras) {
  const env = { ...process.env, ...extras };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

async function ate(condicao, descricao) {
  const limite = Date.now() + 30_000;
  while (!condicao()) {
    assert.ok(Date.now() < limite, "prazo esgotado: " + descricao);
    await esperar(25);
  }
}

function vivo(pid) {
  try { process.kill(pid, 0); return true; } catch (erro) { return erro.code === "EPERM"; }
}

// O cenário abre um descendente que só termina se for encerrado, publica o PID e não conclui.
const PRESO = `test("preso", async () => {
  const filho = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
  writeFileSync(".git/pid.tmp", String(filho.pid));
  (await import("node:fs")).renameSync(".git/pid.tmp", ".git/pid");
  await new Promise(() => {});
});`;

function descendente(t, raiz) {
  const arquivo = join(raiz, ".git/pid");
  const ler = () => Number(readFileSync(arquivo, "utf8"));
  t.after(() => { if (existsSync(arquivo) && vivo(ler())) process.kill(ler(), "SIGKILL"); });
  return {
    publicado: () => ate(() => existsSync(arquivo), "descendente iniciado"),
    encerrado: () => ate(() => !vivo(ler()), "descendente encerrado"),
  };
}

function semTempos({ criterios }) {
  return criterios.map((criterio) => ({ ...criterio, testes: criterio.testes.map((teste) => {
    const resultado = { ...teste };
    delete resultado.duracao_ms;
    return resultado;
  }) }));
}

test("concorrência da aderência usa 4 por padrão e recusa valor fora de 1 a 8", (t) => {
  assert.equal(lerConcorrencia("1"), 1);
  assert.equal(lerConcorrencia("8"), 8);
  for (const valor of ["", "0", "9", "-1", "1.5", "04", "quatro", "4\n"]) {
    assert.throws(() => lerConcorrencia(valor), /inteiro de 1 a 8/, JSON.stringify(valor));
  }
  const f = fixture(t, { "a.test.js": 'test("a", () => writeFileSync(".git/executou", ""));' }, [["a.test.js", "a"]]);
  const rodar = (valor) => {
    const env = ambiente();
    delete env.SOUNDCRAFT_ADERENCIA_CONCORRENCIA;
    if (valor) env.SOUNDCRAFT_ADERENCIA_CONCORRENCIA = valor;
    return spawnSync(process.execPath, [SCRIPT, "--todos", "--json"], { cwd: f.raiz, encoding: "utf8", env });
  };
  const recusa = rodar("9");
  assert.equal(recusa.status, 2);
  assert.equal(recusa.stdout, "");
  assert.match(recusa.stderr, /inteiro de 1 a 8/);
  assert.equal(existsSync(join(f.raiz, ".git/executou")), false);
  const padrao = rodar();
  assert.equal(padrao.status, 0, padrao.stderr);
  assert.equal(JSON.parse(padrao.stdout).medicao.concorrencia, 4);
  assert.equal(JSON.parse(rodar("2").stdout).medicao.concorrencia, 2);
});

test("faixas respeitam o limite, a ordem interna e a ordem dos resultados", async () => {
  const itens = ["a1", "b1", "a2", "c1", "b2", "d1", "a3"];
  const ativas = new Set();
  const inicio = [];
  let maximo = 0;
  const resultados = await executarEmFaixas(itens, {
    concorrencia: 3, faixa: (item) => item[0],
    executar: async (item) => {
      assert.ok(!ativas.has(item[0]), "a mesma faixa rodou duas vezes ao mesmo tempo");
      ativas.add(item[0]);
      maximo = Math.max(maximo, ativas.size);
      inicio.push(item);
      await esperar(5);
      ativas.delete(item[0]);
      return item.toUpperCase();
    },
  });
  assert.equal(maximo, 3);
  assert.deepEqual(resultados, itens.map((item) => item.toUpperCase()));
  assert.deepEqual(inicio.filter((item) => item[0] === "a"), ["a1", "a2", "a3"]);
  assert.deepEqual(inicio.filter((item) => item[0] === "b"), ["b1", "b2"]);
  assert.deepEqual(await executarEmFaixas([], { concorrencia: 4, faixa: String, executar: assert.fail }), []);
});

test("erro em uma faixa encerra os processos das outras e não inicia novos itens", { timeout: LIMITE_TRAVAMENTO_MS }, async () => {
  const antes = process.listenerCount("SIGINT");
  const iniciados = [];
  let encerrado;
  await assert.rejects(executarEmFaixas(["a1", "a2", "b1"], {
    concorrencia: 2, faixa: (item) => item[0],
    executar: async (item, iniciar) => {
      iniciados.push(item);
      if (item === "b1") throw new Error("falha do verificador");
      encerrado = await iniciar(["-e", "setInterval(() => {}, 1000)"], { prazoMs: 45_000, maxBuffer: 1024 });
    },
  }), /falha do verificador/);
  assert.deepEqual(iniciados, ["a1", "b1"]);
  assert.equal(encerrado.sinal, "SIGKILL");
  assert.equal(encerrado.causa, undefined);
  assert.equal(process.listenerCount("SIGINT"), antes);
});

test("processo do executor informa saída, código, excesso de volume e falha de lançamento", { timeout: LIMITE_TRAVAMENTO_MS }, async () => {
  const provas = [
    { args: ["-e", 'process.stdout.write("é"); process.exitCode = 3']},
    { args: ["-e", 'process.stdout.write("x".repeat(5000)); setInterval(() => {}, 1000)'] },
    { args: ["-e", ""], cwd: join(tmpdir(), "soundcraft-pasta-inexistente") },
  ];
  const [normal, volume, lancamento] = await executarEmFaixas(provas, {
    concorrencia: 3, faixa: (item) => item,
    executar: ({ args, cwd }, iniciar) => iniciar(args, { cwd, prazoMs: 45_000, maxBuffer: 1024 }),
  });
  assert.deepEqual(normal, { iniciado: true, causa: undefined, status: 3, sinal: null, stdout: "é" });
  assert.equal(volume.causa, "volume");
  assert.equal(lancamento.causa, "lancamento");
  assert.equal(lancamento.iniciado, false);
});

test("execução paralela classifica cada falha como a execução em série e mantém a ordem", async (t) => {
  const f = fixture(t, {
    "a.test.js": [
      'let preparado = false;',
      'test("vizinho", () => { preparado = true; });',
      'test("só acompanhado", () => assert.ok(preparado));',
      'test("asserção", () => assert.equal(1, 2));',
      'test("duplicado", () => {});', 'test("duplicado", () => {});',
    ].join("\n"),
    "b.test.js": [
      'test.skip("pulado", () => {});', 'test.todo("pendente", () => {});',
      'test("prazo", { timeout: 10 }, () => esperar(200));',
      'test("cancelado", { signal: AbortSignal.abort(new Error("fictício")) }, () => {});',
      'test("erro", () => { throw new Error("fictício"); });',
    ].join("\n"),
    "c.test.js": "process.exit(7);",
    "d.test.js": 'test("passa", () => {});',
  }, [
    ["a.test.js", "só acompanhado"], ["b.test.js", "pulado"], ["c.test.js", "saída"], ["d.test.js", "passa"],
    ["a.test.js", "duplicado"], ["b.test.js", "pendente"], ["a.test.js", "asserção"], ["b.test.js", "prazo"],
    ["d.test.js", "inexistente"], ["b.test.js", "cancelado"], ["a.test.js", "vizinho"], ["b.test.js", "erro"],
    ["d.test.js", "passa"], ["e.test.js", "sem arquivo"],
  ]);
  const serie = await f.rodar({ concorrencia: 1 });
  const paralela = await f.rodar({ concorrencia: 4 });
  assert.deepEqual(paralela.criterios.map(({ testes: [{ cenario, estado, primeira_falha }] }) =>
    [cenario, estado, primeira_falha?.tipo]), [
    ["só acompanhado", "falhou", "assercao"], ["pulado", "ausente", "pulado"], ["saída", "falhou", "falha_processo"],
    ["passa", "passou", undefined], ["duplicado", "falhou", "duplicado"], ["pendente", "ausente", "pendente"],
    ["asserção", "falhou", "assercao"], ["prazo", "falhou", "prazo_excedido"], ["inexistente", "ausente", "ausente"],
    ["cancelado", "falhou", "cancelado"], ["vizinho", "passou", undefined], ["erro", "falhou", "erro_cenario"],
    ["passa", "passou", undefined], ["sem arquivo", "ausente", "ausente"],
  ]);
  assert.deepEqual(semTempos(paralela), semTempos(serie));
  assert.deepEqual(paralela.inventario, serie.inventario);
  assert.equal(paralela.estado, "pendencias");
  assert.equal(paralela.erro_operacional, undefined);
  assert.equal(paralela.medicao.processos_iniciados, 13);
  assert.equal(serie.medicao.processos_iniciados, 13);
});

test("cenários do mesmo arquivo não se sobrepõem e arquivos diferentes rodam juntos", async (t) => {
  // Cada arquivo segura uma trava própria. O primeiro cenário de cada um só termina após ver o outro arquivo.
  const corpo = (meu, outro) => [1, 2, 3].map((n) => `test("${meu}${n}", async () => {
  writeFileSync(".git/trava-${meu}", "", { flag: "wx" });
  try {
    writeFileSync(".git/visto-${meu}", "");
    for (let i = 0; i < 800 && !existsSync(".git/visto-${outro}"); i += 1) await esperar(25);
    assert.ok(existsSync(".git/visto-${outro}"), "o outro arquivo não rodou ao mesmo tempo");
    await esperar(50);
  } finally { rmSync(".git/trava-${meu}"); }
});`).join("\n");
  const f = fixture(t, { "a.test.js": corpo("a", "b"), "b.test.js": corpo("b", "a") },
    [["a.test.js", "a1"], ["a.test.js", "a2"], ["b.test.js", "b1"], ["a.test.js", "a3"], ["b.test.js", "b2"], ["b.test.js", "b3"]]);
  const relatorio = await f.rodar({ concorrencia: 8 });
  assert.equal(relatorio.estado, "ok", JSON.stringify(relatorio.criterios));
  assert.deepEqual(relatorio.criterios.map(({ testes }) => testes[0].cenario), ["a1", "a2", "b1", "a3", "b2", "b3"]);
});

test("limpeza da fixture espera o processo que ainda ocupa a pasta", async (t) => {
  const { raiz } = fixture(t, {}, []);
  const processo = spawn(process.execPath, ["-e", "process.stdout.write('x'); setTimeout(() => {}, 700)"], {
    cwd: raiz, stdio: ["ignore", "pipe", "ignore"],
  });
  await new Promise((resolve) => processo.stdout.once("data", resolve));
});

test("prazo do executor vira prazo_excedido e encerra os descendentes", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const f = fixture(t, { "a.test.js": PRESO }, [["a.test.js", "preso"]]);
  const processo = descendente(t, f.raiz);
  const relatorio = await f.rodar({ prazoCenarioMs: 8_000 });
  await processo.publicado();
  await processo.encerrado();
  assert.equal(relatorio.criterios[0].testes[0].estado, "falhou");
  assert.deepEqual(relatorio.criterios[0].testes[0].primeira_falha, { tipo: "prazo_excedido" });
  assert.equal(relatorio.erro_operacional, undefined);
});

test("falha do executor em paralelo retorna 2, mantém os outros resultados e não deixa órfãos", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const f = fixture(t, { "a.test.js": PRESO, "b.test.js": 'test("passa", () => {});' },
    [["a.test.js", "preso"], ["b.test.js", "passa"]]);
  const processo = descendente(t, f.raiz);
  writeFileSync(join(f.raiz, ".git/falha.cjs"), [
    'const { existsSync } = require("node:fs");',
    'if (process.argv.includes("--executar-cenario") && process.argv.includes("preso")) {',
    '  setInterval(() => { if (existsSync(".git/pid")) process.exit(9); }, 25);',
    "}",
  ].join("\n"));
  const r = spawnSync(process.execPath, [SCRIPT, "--todos", "--json"], {
    cwd: f.raiz, encoding: "utf8", timeout: 45_000,
    env: ambiente({ NODE_OPTIONS: "--require ./.git/falha.cjs", SOUNDCRAFT_ADERENCIA_CONCORRENCIA: "4" }),
  });
  assert.equal(r.status, 2, r.stderr);
  const { criterios, erro_operacional } = JSON.parse(r.stdout);
  assert.equal(erro_operacional, true);
  assert.equal(criterios[0].testes[0].erro_operacional, true);
  assert.equal(criterios[1].testes[0].estado, "passou");
  await processo.encerrado();
});

test("interrupção do verificador encerra os cenários e seus descendentes", { timeout: LIMITE_TRAVAMENTO_MS * 2 }, async (t) => {
  // No Windows, kill encerra o verificador sem tratar o sinal. A cascata de encerramento ainda precisa valer.
  for (const [sinal, codigo] of process.platform === "win32" ? [["SIGINT"]] : [["SIGINT", 130], ["SIGTERM", 143]]) {
    const f = fixture(t, { "a.test.js": PRESO }, [["a.test.js", "preso"]]);
    const processo = descendente(t, f.raiz);
    const verificador = spawn(process.execPath, [SCRIPT, "--todos"], { cwd: f.raiz, env: ambiente(), stdio: "ignore" });
    t.after(() => verificador.kill("SIGKILL"));
    const saida = new Promise((resolve) => verificador.once("exit", resolve));
    await processo.publicado();
    verificador.kill(sinal);
    const obtido = await saida;
    if (codigo) assert.equal(obtido, codigo, sinal);
    await processo.encerrado();
  }
});
