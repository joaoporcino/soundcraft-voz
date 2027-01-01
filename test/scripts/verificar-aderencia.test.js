import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createServer } from "node:http";
import { fileURLToPath, pathToFileURL } from "node:url";
import { avaliarPareceres } from "../../scripts/avaliar-governanca-agentes.js";
import { verificar } from "../../scripts/verificar-aderencia.js";
import { selecionarImpacto } from "../../scripts/selecionar-impacto.js";

const CENARIO = "despacha pela fachada [CLI + Jev]";
const CONTRATO = "# Contrato\n\n## Critério da fachada\nA CLI e o harness compartilham o registro.\n";
const COMPARTILHADO = `export const cli = { id: "nivel_envio" };\nexport const harness = cli;\n`;
const DUPLICADO = `export const cli = { id: "nivel_envio" };\nexport const harness = { id: "nivel_envio" };\n`;
const ESTADO = "docs/estado/estado.json";
const script = fileURLToPath(new URL("../../scripts/verificar-aderencia.js", import.meta.url));

function fixture(t) {
  const raiz = mkdtempSync(join(tmpdir(), "aderencia-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const escrever = (arquivo, conteudo) => {
    const caminho = join(raiz, arquivo);
    mkdirSync(dirname(caminho), { recursive: true });
    writeFileSync(caminho, conteudo);
  };
  const git = (...args) => execFileSync("git", args, { cwd: raiz, stdio: "pipe" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "user.name", "Fixture");
  escrever("package.json", '{"type":"module"}');
  escrever("docs/contrato.md", CONTRATO);
  escrever("src/fachada.js", COMPARTILHADO);
  escrever("src/outro.js", "export const outro = 1;\n");
  escrever("test/fachada.test.js", `
import { test } from "node:test";
import assert from "node:assert/strict";
import { cli, harness } from "../src/fachada.js";
test(${JSON.stringify(CENARIO)}, () => assert.equal(cli, harness));
`);
  const entrega = {
    id: "FACHADA", spec: ["docs/contrato.md"], codigo: ["src/fachada.js", "src/outro.js"], testes: ["test/fachada.test.js"],
    rastreabilidade: [{
      id: "CR-1", secao: "docs/contrato.md#critério-da-fachada", codigo: ["src/fachada.js"],
      testes: [{ arquivo: "test/fachada.test.js", cenario: CENARIO }],
    }],
  };
  escrever(ESTADO, JSON.stringify({ entregas: [entrega] }));
  git("add", ".");
  git("commit", "-qm", "base");
  return { raiz, escrever, git, entrega };
}

async function servidor(t, parecer, evidencia = "trecho_1") {
  const pedidos = [];
  const server = createServer(async (req, res) => {
    const partes = [];
    for await (const parte of req) partes.push(parte);
    pedidos.push({ headers: req.headers, corpo: JSON.parse(Buffer.concat(partes).toString("utf8")) });
    res.writeHead(200, { "content-type": "application/json", connection: "close" });
    res.end(JSON.stringify({ answers: {
      parecer: { type: "choice", choice: typeof parecer === "function" ? parecer() : parecer },
      evidencia: { type: "choice", choice: evidencia },
    } }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { porta: server.address().port, pedidos };
}

test("três cenários da fachada levam evidência e diff ao parecer local", async (t) => {
  const f = fixture(t);
  let resposta;
  const s = await servidor(t, () => resposta);
  const observacoes = [];
  for (const [nome, fonte, esperado, assertiva, respostas] of [
    ["catálogo próprio", DUPLICADO, "divergente", "assert.equal(cli.id, harness.id)",
      [["divergente", "divergente"], ["aderente", "aderente"]]],
    ["registro compartilhado", COMPARTILHADO, "aderente", "assert.equal(cli, harness)",
      [["aderente", "aderente"], ["divergente", "divergente"], ["resposta-invalida", "indisponivel"]]],
    ["sem cenário", COMPARTILHADO, "evidencia_insuficiente", null,
      [["aderente", "evidencia_insuficiente"]]],
  ]) await t.test(nome, async () => {
    f.escrever("src/fachada.js", `${fonte}\n// Mudança em revisão\n`);
    if (!assertiva) {
      f.escrever("test/fachada.test.js", `import { test } from 'node:test'; test('outro cenário', () => {});`);
    } else {
      f.escrever("test/fachada.test.js", `
import { test } from "node:test";
import assert from "node:assert/strict";
import { cli, harness } from "../src/fachada.js";
test(${JSON.stringify(CENARIO)}, () => ${assertiva});
`);
    }
    for (const [simulada, registrada] of respostas) {
      resposta = simulada;
      const anteriores = s.pedidos.length;
      const rel = await verificar({ raiz: f.raiz, porta: s.porta });
      const criterio = rel.criterios[0];
      assert.equal(criterio.revisao_jev, registrada);
      observacoes.push({ esperado, parecer: criterio.revisao_jev, deteccaoLocal: rel.estado === "pendencias" });
      if (!assertiva) {
        assert.equal(criterio.testes[0].estado, "ausente");
        assert.equal(s.pedidos.length, anteriores);
        assert.equal(rel.estado, "pendencias");
        continue;
      }

      assert.equal(criterio.testes[0].estado, "passou");
      assert.equal(rel.estado, "ok");
      assert.equal(s.pedidos.length, anteriores + 1);
      const pedido = s.pedidos.at(-1);
      assert.equal(pedido.headers.authorization, undefined);
      assert.match(pedido.corpo.state.secao, /compartilham/);
      assert.deepEqual(pedido.corpo.state.referencia_criterio, {
        entrega: "FACHADA", id: "CR-1", secao: "docs/contrato.md#critério-da-fachada",
      });
      assert.match(pedido.corpo.state.codigo[0].diff, /\+\/\/ Mudança em revisão/);
      if (registrada === "indisponivel") assert.equal(criterio.evidencia_jev, undefined);
      else assert.deepEqual(criterio.evidencia_jev, { arquivo: "src/fachada.js", tipo: "diff" });
    }
  });
  assert.deepEqual(avaliarPareceres(observacoes), {
    oportunidades: 6, acertos: 3, omissoes: 1, falsos_positivos: 1, indisponiveis: 1, detecoes_adicionais: 1,
  });
});

test("cenário pulado e código sem vínculo geram pendências", async (t) => {
  const f = fixture(t);
  f.escrever("test/fachada.test.js", `import { test } from 'node:test'; test.skip(${JSON.stringify(CENARIO)}, () => {});`);
  f.escrever("src/outro.js", "export const outro = 2;\n");
  const rel = await verificar({ raiz: f.raiz });
  assert.equal(rel.criterios[0].testes[0].estado, "ausente");
  assert.deepEqual(rel.sem_rastro, [{ entrega: "FACHADA", arquivo: "src/outro.js" }]);
  assert.equal(rel.estado, "pendencias");
  assert.deepEqual(rel.inventario.lacunas.filter(({ tipo }) => tipo === "cenario_sem_execucao_valida"), [{
    tipo: "cenario_sem_execucao_valida", arquivo: "test/fachada.test.js", entrega: "FACHADA",
    criterio: "CR-1", cenario: CENARIO, estado: "ausente",
  }]);
});

test("seleção local ignora mudança do estado alheia ao critério e explica a evidência insuficiente", async (t) => {
  const f = fixture(t);
  f.escrever(ESTADO, JSON.stringify({ entregas: [{ ...f.entrega, titulo: "Texto novo" }] }));
  assert.deepEqual((await verificar({ raiz: f.raiz })).criterios, []);

  const criterio = f.entrega.rastreabilidade[0];
  f.escrever(ESTADO, JSON.stringify({ entregas: [{
    ...f.entrega, rastreabilidade: [{ ...criterio, secao: "docs/contrato.md#secao-renomeada" }],
  }] }));
  const rel = await verificar({ raiz: f.raiz });
  assert.equal(rel.criterios[0].estado, "evidencia_insuficiente");
  assert.equal(rel.criterios[0].testes[0].estado, "passou");
  assert.deepEqual(rel.criterios[0].motivos, [
    "seção não encontrada: docs/contrato.md#secao-renomeada. Corrija a âncora em rastreabilidade[].secao",
  ]);
});

test("falha do simulador é consultiva e não altera o resultado local", async (t) => {
  const f = fixture(t);
  f.escrever("src/fachada.js", `${COMPARTILHADO}// ajuste interno\n`);
  const s = await servidor(t, "resposta-invalida");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(rel.estado, "ok");
  assert.equal(rel.criterios[0].revisao_jev, "indisponivel");
});

test("parecer conclusivo precisa apontar para um trecho fornecido ao simulador", async (t) => {
  const f = fixture(t);
  const s = await servidor(t, "divergente", "sem_evidencia");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta, todos: true });
  assert.equal(rel.estado, "ok");
  assert.equal(rel.criterios[0].revisao_jev, "indisponivel");
  assert.equal(rel.criterios[0].evidencia_jev, undefined);
});

test("alteração de contrato usa o código atual e detecta falha no cenário nomeado", async (t) => {
  const f = fixture(t);
  f.escrever("docs/contrato.md", `\`\`\`md\n## Critério da fachada\nTítulo de exemplo.\n\`\`\`\n${CONTRATO}A operação passa pelo mesmo executor.\n`);
  const s = await servidor(t, "aderente");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.deepEqual(rel.arquivos_alterados, ["docs/contrato.md"]);
  assert.deepEqual(rel.criterios.map(({ id, estado }) => ({ id, estado })), [{ id: "CR-1", estado: "verificado" }]);
  assert.deepEqual(rel.inventario.mudancas.criterios, []);
  assert.equal(rel.criterios[0].revisao_jev, "aderente");
  assert.equal(s.pedidos[0].corpo.state.codigo[0].fonte, COMPARTILHADO);
  assert.match(s.pedidos[0].corpo.state.secao, /mesmo executor/);
  assert.doesNotMatch(s.pedidos[0].corpo.state.secao, /Título de exemplo/);

  f.escrever("src/fachada.js", DUPLICADO);
  const comFalha = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(comFalha.estado, "pendencias");
  assert.equal(comFalha.criterios[0].testes[0].estado, "falhou");
  assert.equal(comFalha.criterios[0].revisao_jev, "evidencia_insuficiente");
  assert.equal(s.pedidos.length, 1);
});

test("orçamento de contexto do simulador não muda a checagem local", async (t) => {
  const f = fixture(t);
  f.escrever("src/fachada.js", `${COMPARTILHADO}\n// ${"x".repeat(66_000)}\n`);
  const s = await servidor(t, "aderente");
  const rel = await verificar({ raiz: f.raiz, porta: s.porta });
  assert.equal(rel.estado, "ok");
  assert.equal(rel.criterios[0].revisao_jev, "indisponivel");
  assert.equal(s.pedidos.length, 0);
});

test("CLI inclui arquivos novos e retorna JSON e código de saída utilizáveis", (t) => {
  const f = fixture(t);
  f.escrever("src/outro.js", "export const outro = 2;\n");
  f.git("add", "src/outro.js");
  f.escrever("src/novo.js", "export const novo = 3;\n");
  f.entrega.codigo.push("src/novo.js");
  f.escrever("docs/estado/estado.json", JSON.stringify({ entregas: [f.entrega] }));
  const executar = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: f.raiz, encoding: "utf8" });
  const pendencias = executar("--json");
  assert.equal(pendencias.status, 1, pendencias.stderr);
  assert.deepEqual(JSON.parse(pendencias.stdout).sem_rastro, [
    { entrega: "FACHADA", arquivo: "src/outro.js" }, { entrega: "FACHADA", arquivo: "src/novo.js" },
  ]);
  assert.equal(executar("--jev-local", "65536").status, 2);
});

test("CLI com todos verifica critérios mesmo sem alterações no checkout", (t) => {
  const f = fixture(t);
  const resultado = spawnSync(process.execPath, [script, "--todos", "--json"], { cwd: f.raiz, encoding: "utf8" });
  assert.equal(resultado.status, 0, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.criterios.length, 1);
  assert.equal(rel.criterios[0].testes[0].estado, "passou");
});

test("impacto compara critérios do estado e mede falhas omitidas na rodada completa", async (t) => {
  const f = fixture(t);
  const [original] = f.entrega.rastreabilidade;
  f.entrega.rastreabilidade.push({
    ...original, id: "CR-2", codigo: ["src/outro.js"],
    testes: [{ arquivo: "test/fachada.test.js", cenario: "ausente" }],
  });
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  f.git("commit", "-qam", "segundo critério");
  original.testes.push({ arquivo: "test/fachada.test.js", cenario: "novo nome" });
  f.escrever("CLAUDE.md", "Instrução local");
  f.escrever(".claude/skills/local/SKILL.md", "Instrução local");
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const parcial = await verificar({ raiz: f.raiz, impacto: true });
  assert.deepEqual(parcial.criterios.map(({ id }) => id), ["CR-1"]);
  assert.equal(parcial.estado, "pendencias");
  assert.equal(parcial.medicao.processos_iniciados, 2);
  const completa = await verificar({ raiz: f.raiz, todos: true });
  assert.equal(completa.medicao.processos_iniciados, 3);
  assert.deepEqual(completa.medicao.impacto.falhas_omitidas, [{ entrega: "FACHADA", id: "CR-2" }]);
  assert.equal(completa.estado, "pendencias");
  original.testes.shift();
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const perda = await verificar({ raiz: f.raiz, impacto: true });
  assert.equal(perda.medicao.impacto.motivo, "remoção");
  assert.deepEqual(perda.criterios.map(({ id }) => id), ["CR-1", "CR-2"]);
});

test("impacto alcança consumidores indiretos e amplia a seleção diante de incerteza", async (t) => {
  const f = fixture(t);
  f.escrever("src/ponte.js", 'export { outro } from "./outro.js";');
  f.escrever("src/fachada.js", 'import "./ponte.js";\n' + COMPARTILHADO);
  f.entrega.rastreabilidade.push({
    ...f.entrega.rastreabilidade[0], id: "CR-2", codigo: ["src/outro.js"],
  });
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  f.git("add", ".");
  f.git("commit", "-qm", "consumidor indireto");
  f.escrever("src/outro.js", "export const outro = 2;");
  const parcial = await verificar({ raiz: f.raiz, impacto: true });
  assert.equal(parcial.medicao.impacto.motivo, undefined);
  assert.deepEqual(parcial.criterios.map(({ id }) => id), ["CR-1", "CR-2"]);
  assert.ok(parcial.criterios.every(({ estado }) => estado === "verificado"));
  f.escrever("test/fixtures/comum.js", "export const comum = true;");
  const completa = await verificar({ raiz: f.raiz, impacto: true });
  assert.equal(completa.medicao.impacto.motivo, "infraestrutura ou arquivo desconhecido");
  assert.equal(completa.criterios.length, 2);
});

test("impacto preserva os cenários críticos e recusa combinação com CI", async (t) => {
  const f = fixture(t);
  for (const opcoes of [["--ci"], ["--todos"], ["--reutilizar-cenarios"], ["--jev-local", "123"]]) {
    const recusa = executarCLI(f, ["--impacto", ...opcoes]);
    assert.equal(recusa.status, 2);
    assert.match(recusa.stderr, /--impacto é local/);
  }
  const { entregas } = JSON.parse(readFileSync(new URL("../../docs/estado/estado.json", import.meta.url), "utf8"));
  const arquivo = "src/voz.js";
  f.escrever(arquivo, COMPARTILHADO);
  f.entrega.rastreabilidade[0].codigo = [arquivo];
  const alterados = new Set([arquivo]);
  const inventario = { arquivos: [], mudancas: { arquivos: [], criterios: [] } };
  const { selecionados, motivo } = await selecionarImpacto(f.raiz, [...entregas, f.entrega], alterados, inventario);
  assert.equal(motivo, undefined);
  assert.deepEqual(selecionados, new Set([
    "FACHADA/CR-1",
    "HARNESS-FILA/FILA-REVALIDA-ACL-E-REVISAO", "VOZ-LOOP-HARNESS/E4-PORTA-PELA-ACL",
    "VOZ-LOOP-HARNESS/E5-VOZ-PELO-LACO", "VOZ-LOOP-HARNESS/VOZ-CANDIDATOS-DO-CADASTRO",
    "VOZ-LOOP-HARNESS/LACO-CONTROLES", "VOZ-PALAVRA-DE-AVISO/PALAVRA-CONTINUACAO",
    "SOUNDCRAFT-PORTA-OPERACOES/QUEDA-SEM-REENVIO-NAS-DUAS-PORTAS",
  ]));
});

test("aderência Node delega pytest sem executar Python e preserva falhas Node e referências órfãs", async (t) => {
  const f = fixture(t);
  const arquivo = "test/test_fachada.py";
  const teste = { arquivo, cenario: "test_captura[ASIO]", executor: "pytest" };
  f.escrever(arquivo, 'raise AssertionError("Somente o job Python pode executar este arquivo")\n');
  f.entrega.testes.push(arquivo);
  f.entrega.rastreabilidade[0].testes.push(teste);
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const aprovada = await verificar({ raiz: f.raiz });
  assert.equal(aprovada.estado, "ok");
  assert.equal(aprovada.criterios[0].estado, "delegado_python");
  assert.deepEqual(aprovada.criterios[0].testes[1], { ...teste, estado: "delegado_python" });
  assert.ok(!aprovada.inventario.lacunas.some(({ arquivo: caminho }) => caminho === arquivo));

  f.escrever("src/fachada.js", DUPLICADO);
  const recusada = await verificar({ raiz: f.raiz });
  assert.equal(recusada.estado, "pendencias");
  assert.equal(recusada.criterios[0].estado, "evidencia_insuficiente");
  assert.deepEqual(recusada.criterios[0].testes.map(({ estado }) => estado), ["falhou", "delegado_python"]);

  f.escrever("src/fachada.js", COMPARTILHADO);
  rmSync(join(f.raiz, arquivo));
  const orfa = await verificar({ raiz: f.raiz });
  assert.equal(orfa.estado, "pendencias");
  assert.equal(orfa.criterios[0].estado, "evidencia_insuficiente");
  assert.equal(orfa.criterios[0].testes[1].estado, "ausente");
});

function registrarCommit(f, mensagem) {
  f.git("add", "-A");
  f.git("commit", "-qm", mensagem);
  return f.git("rev-parse", "HEAD").toString().trim();
}

function executarCLI(f, args, env = process.env) {
  return spawnSync(process.execPath, [script, ...args], { cwd: f.raiz, env, encoding: "utf8" });
}

test("diagnóstico Node distingue resultados e preserva metadados da primeira falha sem expor valores", (t) => {
  const f = fixture(t);
  const arquivo = "test/fachada.test.js";
  const sensivel = "valor-de-teste-que-deve-ficar-no-processo";
  const provas = [
    ["asserção", "assercao"], ["prazo", "prazo_excedido"], ["cancelamento", "cancelado"],
    ["ausente", "ausente"], ["duplicado", "duplicado"], ["pulado", "pulado"], ["pendente", "pendente"],
  ];
  f.escrever(arquivo, [
    'import test from "node:test";', 'import assert from "node:assert/strict";',
    `test("asserção", () => { console.error(${JSON.stringify(sensivel)}); assert.equal(${JSON.stringify(sensivel)}, "esperado"); });`,
    'test("prazo", { timeout: 10 }, () => new Promise((resolve) => setTimeout(resolve, 60)));',
    'test("cancelamento", { signal: AbortSignal.abort(new Error("cancelamento fictício")) }, () => {});',
    'test("duplicado", () => {});', 'test("duplicado", () => {});',
    'test.skip("pulado", () => {});', 'test.todo("pendente", () => {});',
  ].join("\n"));
  f.entrega.rastreabilidade[0].testes = provas.map(([cenario]) => ({ arquivo, cenario }));
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const resultado = executarCLI(f, ["--json"]);
  assert.equal(resultado.status, 1, resultado.stderr);
  assert.ok(!(resultado.stdout + resultado.stderr).includes(sensivel));
  assert.match(resultado.stderr, /fachada\.test\.js:3 asserção/);
  const { criterios } = JSON.parse(resultado.stdout);
  assert.deepEqual(criterios[0].testes.map(({ cenario, primeira_falha }) => [cenario, primeira_falha.tipo]), provas);
  for (const prova of criterios[0].testes) {
    assert.ok(Number.isSafeInteger(prova.duracao_ms) && prova.duracao_ms >= 0);
    assert.equal(prova.versao_node, process.version);
  }
  assert.equal(criterios[0].testes[4].ocorrencias, 2);
});

test("diagnóstico distingue saída do processo de teste de erro operacional do executor", (t) => {
  const f = fixture(t);
  f.escrever("test/fachada.test.js", 'process.exit(7);');
  const falha = executarCLI(f, ["--json"]);
  assert.equal(falha.status, 1, falha.stderr);
  assert.equal(JSON.parse(falha.stdout).criterios[0].testes[0].primeira_falha.tipo, "falha_processo");

  f.escrever("fixture-executor.cjs", 'if (process.argv.includes("--executar-cenario")) process.exit(9);');
  const falhaExecutor = executarCLI(f, ["--json"], {
    ...process.env, NODE_OPTIONS: "--require ./fixture-executor.cjs",
  });
  assert.equal(falhaExecutor.status, 2, falhaExecutor.stderr);
  const relatorio = JSON.parse(falhaExecutor.stdout);
  assert.equal(relatorio.estado, "pendencias");
  assert.equal(relatorio.erro_operacional, true);
  assert.equal(relatorio.criterios[0].testes[0].erro_operacional, true);
});

function ambienteEvento(f, tipo, ref, payload, sha) {
  const caminho = join(f.raiz, ".git", "evento GitHub.json");
  writeFileSync(caminho, JSON.stringify(payload));
  return {
    ...process.env, GITHUB_EVENT_NAME: tipo, GITHUB_EVENT_PATH: caminho, GITHUB_REF: ref,
    GITHUB_SHA: sha ?? f.git("rev-parse", "HEAD").toString().trim(),
  };
}

function push(f, antes, depois, extras = {}, ref = "refs/heads/main") {
  return ambienteEvento(f, "push", ref, { ref, before: antes, after: depois, deleted: false, ...extras });
}

const ARQUIVO_FRONTEIRAS = "scripts/regras-fronteiras.js";
const regraFronteira = (naoClassificados, excecoes = []) => [
  'throw new Error("O verificador executou o arquivo de regras");',
  `export const NAO_CLASSIFICADOS = ${JSON.stringify(naoClassificados)};`,
  `export const EXCECOES = ${JSON.stringify(excecoes)};`,
].join("\n");

test("CI recusa trocas de tolerância com total constante em checkout limpo", (t) => {
  const f = fixture(t);
  const arquivo = "aplicacao/modulo.js";
  const anterior = { arquivo, importa: "../integracoes/antiga.js", motivo: "Legado" };
  const nova = { ...anterior, importa: "../integracoes/nova.js" };
  f.escrever(ARQUIVO_FRONTEIRAS, regraFronteira(["aplicacao/velho.js"], [anterior]));
  const base = registrarCommit(f, "listas da base");
  f.escrever(ARQUIVO_FRONTEIRAS, regraFronteira(["aplicacao/novo.js"], [nova]));
  const testada = registrarCommit(f, "substitui tolerâncias sem aumentar o total");

  assert.equal(f.git("status", "--porcelain").length, 0);
  const resultado = executarCLI(f, ["--ci", "--json"], push(f, base, testada));
  assert.equal(resultado.status, 1, resultado.stderr);
  const { tolerancias_fronteiras: tolerancias, estado } = JSON.parse(resultado.stdout);
  assert.equal(estado, "pendencias");
  assert.deepEqual(tolerancias, {
    estado: "comparado",
    introduzidas: { nao_classificados: ["aplicacao/novo.js"], excecoes: [{ arquivo, importa: nova.importa }] },
    removidas: { nao_classificados: ["aplicacao/velho.js"], excecoes: [{ arquivo, importa: anterior.importa }] },
  });
});

test("aderência aceita remover e reordenar tolerâncias sem executar a fonte", (t) => {
  const f = fixture(t);
  const caminhos = ["aplicacao/a.js", "aplicacao/b.js", "aplicacao/c.js"];
  const excecao = { arquivo: caminhos[0], importa: "../integracoes/a.js", motivo: "Legado" };
  f.escrever(ARQUIVO_FRONTEIRAS, regraFronteira(caminhos, [excecao]));
  const base = registrarCommit(f, "listas da base");
  f.escrever(ARQUIVO_FRONTEIRAS, regraFronteira([caminhos[2], caminhos[0]]));
  const resultado = executarCLI(f, ["--base", base, "--json"]);

  assert.equal(resultado.status, 0, resultado.stderr);
  const { tolerancias_fronteiras: tolerancias } = JSON.parse(resultado.stdout);
  assert.deepEqual(tolerancias.introduzidas, { nao_classificados: [], excecoes: [] });
  assert.deepEqual(tolerancias.removidas, {
    nao_classificados: [caminhos[1]], excecoes: [{ arquivo: excecao.arquivo, importa: excecao.importa }],
  });
});

test("aderência distingue base anterior às regras de listas inválidas e arquivo removido", (t) => {
  const f = fixture(t);
  f.escrever(ARQUIVO_FRONTEIRAS, regraFronteira(["aplicacao/a.js"]));
  const semBase = executarCLI(f, ["--json"]);
  assert.equal(semBase.status, 0, semBase.stderr);
  assert.equal(JSON.parse(semBase.stdout).tolerancias_fronteiras.estado, "sem_base");

  const normal = registrarCommit(f, "introduz regras");
  rmSync(join(f.raiz, ARQUIVO_FRONTEIRAS));
  const removido = executarCLI(f, ["--base", normal, "--json"]);
  assert.equal(removido.status, 2, removido.stderr);
  assert.match(removido.stderr, /ausente na revisão candidata/);

  f.escrever(ARQUIVO_FRONTEIRAS, 'export const EXCECOES = []; export const NAO_CLASSIFICADOS = [..."ilegível"];');
  const invalida = registrarCommit(f, "base com lista fora do contrato");
  f.escrever(ARQUIVO_FRONTEIRAS, regraFronteira([]));
  const resultado = executarCLI(f, ["--base", invalida, "--json"]);
  assert.equal(resultado.status, 2, resultado.stderr);
  assert.equal(resultado.stdout, "");
  assert.match(resultado.stderr, /\(base\): lista literal inválida/);
});

test("diff local reúne índice, árvore e arquivos novos mesmo se o conteúdo preparado foi revertido na árvore", async (t) => {
  const f = fixture(t);
  f.escrever("src/outro.js", "export const outro = 2;\n");
  f.git("add", "src/outro.js");
  f.escrever("src/outro.js", "export const outro = 1;\n");
  f.escrever("src/fachada.js", COMPARTILHADO + "// edição local\n");
  f.escrever("src/novo.js", "export const novo = 3;\n");
  const rel = await verificar({ raiz: f.raiz });
  assert.deepEqual(rel.arquivos_alterados, ["src/fachada.js", "src/novo.js", "src/outro.js"]);
  assert.deepEqual(rel.sem_rastro, [{ entrega: "FACHADA", arquivo: "src/outro.js" }]);
});

test("base explícita detecta renomeação, exclusão e troca de dono em checkout limpo", (t) => {
  const f = fixture(t);
  f.escrever("docs/descartado.md", "# Arquivo a excluir\n");
  const base = registrarCommit(f, "inclui arquivo a excluir");
  f.git("mv", "src/outro.js", "src/nova rota.js");
  f.git("rm", "docs/descartado.md");
  f.entrega.codigo = ["src/fachada.js"];
  const nova = { id: "NOVA", codigo: ["src/nova rota.js"], rastreabilidade: [] };
  f.escrever("docs/estado/estado.json", JSON.stringify({ entregas: [f.entrega, nova] }));
  registrarCommit(f, "move código para outra entrega e exclui documento");
  assert.equal(f.git("status", "--porcelain").length, 0);

  const resultado = executarCLI(f, ["--todos", "--base", base, "--json"]);
  assert.equal(resultado.status, 1, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.base, base);
  assert.deepEqual(rel.arquivos_alterados, ["docs/descartado.md", "docs/estado/estado.json", "src/nova rota.js", "src/outro.js"]);
  assert.deepEqual(rel.sem_rastro, [{ entrega: "NOVA", arquivo: "src/nova rota.js" }]);
});

test("push com vários commits usa before em checkout limpo e acusa a primeira alteração", (t) => {
  const f = fixture(t);
  const base = f.git("rev-parse", "HEAD").toString().trim();
  f.escrever("src/outro.js", "export const outro = 2;\n");
  registrarCommit(f, "muda código sem vínculo");
  f.escrever("docs/nota.md", "# Último commit documental\n");
  const testada = registrarCommit(f, "registra nota");
  f.git("switch", "--detach", testada);
  const ambiente = push(f, base, testada);
  ambiente.SOUNDCRAFT_RESUMO_ADERENCIA = join(f.raiz, ".git", "resumo.md");
  assert.equal(f.git("status", "--porcelain").length, 0);

  const resultado = executarCLI(f, ["--ci", "--todos", "--json"], ambiente);
  assert.equal(resultado.status, 1, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.base, base);
  assert.deepEqual(rel.ci, { evento: "push", testada });
  assert.deepEqual(rel.arquivos_alterados, ["docs/nota.md", "src/outro.js"]);
  assert.deepEqual(rel.sem_rastro, [{ entrega: "FACHADA", arquivo: "src/outro.js" }]);
  const resumo = readFileSync(ambiente.SOUNDCRAFT_RESUMO_ADERENCIA, "utf8");
  assert.ok(resumo.includes("Revisão testada " + testada));
  assert.ok(resumo.includes("Base " + base));
  assert.match(resumo, /Resultado \*\*pendencias\*\*[\s\S]*verificado: 1/);
});

test("pull request compara o merge testado com a base e exclui mudanças exclusivas da base", (t) => {
  const f = fixture(t);
  f.git("switch", "-c", "proposta");
  f.escrever("src/outro.js", "export const outro = 2;\n");
  const ponta = registrarCommit(f, "altera código no PR");
  f.git("switch", "main");
  f.escrever("docs/so na base.md", "# Alteração exclusiva da base\n");
  const base = registrarCommit(f, "muda a base após abrir a proposta");
  f.git("merge", "--no-ff", "-m", "merge simulado da pull request", "proposta");
  const testada = f.git("rev-parse", "HEAD").toString().trim();
  const ambiente = ambienteEvento(f, "pull_request", "refs/pull/12/merge", {
    number: 12, pull_request: { base: { sha: base }, head: { sha: ponta } },
  });
  const resultado = executarCLI(f, ["--ci", "--todos", "--json"], ambiente);
  assert.equal(resultado.status, 1, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.base, base);
  assert.deepEqual(rel.ci, { evento: "pull_request", testada, ponta_pr: ponta });
  assert.deepEqual(rel.arquivos_alterados, ["src/outro.js"]);
  assert.deepEqual(rel.sem_rastro, [{ entrega: "FACHADA", arquivo: "src/outro.js" }]);

  const inconsistente = ambienteEvento(f, "pull_request", "refs/pull/12/merge", {
    number: 12, pull_request: { base: { sha: ponta }, head: { sha: base } },
  });
  const recusa = executarCLI(f, ["--ci"], inconsistente);
  assert.equal(recusa.status, 2, recusa.stderr);
  assert.match(recusa.stderr, /merge testado não corresponde/);
});

test("nova branch usa o ancestral comum com a branch padrão mesmo quando esta já avançou", (t) => {
  const f = fixture(t);
  const base = f.git("rev-parse", "HEAD").toString().trim();
  f.git("branch", "proposta");
  f.escrever("docs/so na base.md", "# Alteração exclusiva da base\n");
  const padrao = registrarCommit(f, "avança a branch padrão");
  f.git("update-ref", "refs/remotes/origin/main", padrao);
  f.git("switch", "proposta");
  f.escrever("src/fachada.js", COMPARTILHADO + "// alteração da nova branch\n");
  const testada = registrarCommit(f, "avança a nova branch");

  const ambiente = push(f, "0".repeat(40), testada, { created: true, repository: { default_branch: "main" } }, "refs/heads/proposta");
  const resultado = executarCLI(f, ["--ci", "--json"], ambiente);
  assert.equal(resultado.status, 0, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.base, base);
  assert.deepEqual(rel.ci, { evento: "push", testada, padrao });
  assert.deepEqual(rel.arquivos_alterados, ["src/fachada.js"]);
});

test("primeiro push da branch padrão inventaria a árvore e uma tag anotada resolve o mesmo commit", (t) => {
  const f = fixture(t);
  const testada = f.git("rev-parse", "HEAD").toString().trim();
  f.git("update-ref", "refs/remotes/origin/main", testada);
  const extras = { created: true, repository: { default_branch: "main" } };
  const primeiro = executarCLI(f, ["--ci", "--json"], push(f, "0".repeat(40), testada, extras));
  assert.equal(primeiro.status, 1, primeiro.stderr);
  const rel = JSON.parse(primeiro.stdout);
  assert.equal(rel.base, null);
  assert.deepEqual(rel.arquivos_alterados, ["docs/contrato.md", "docs/estado/estado.json", "package.json",
    "src/fachada.js", "src/outro.js", "test/fachada.test.js"]);

  f.git("tag", "-am", "tag anotada", "v1");
  const objetoTag = f.git("rev-parse", "v1").toString().trim();
  const ambiente = push(f, "0".repeat(40), objetoTag, extras, "refs/tags/v1");
  const etiqueta = executarCLI(f, ["--ci", "--json"], { ...ambiente, GITHUB_SHA: objetoTag });
  assert.equal(etiqueta.status, 0, etiqueta.stderr);
  const relTag = JSON.parse(etiqueta.stdout);
  assert.deepEqual(relTag.ci, { evento: "push", testada, padrao: testada });
  assert.equal(relTag.base, testada);
  assert.deepEqual(relTag.arquivos_alterados, []);
});

test("CI recusa exclusão, checkout divergente ou sujo, base inválida e objeto ausente", (t) => {
  const f = fixture(t);
  const sha = f.git("rev-parse", "HEAD").toString().trim();
  const ausente = "a".repeat(40);
  const verificarRecusa = (ambiente, esperado) => {
    const resultado = executarCLI(f, ["--ci", "--json"], ambiente);
    assert.equal(resultado.status, 2, resultado.stderr);
    assert.equal(resultado.stdout, "");
    assert.match(resultado.stderr, esperado);
  };
  verificarRecusa(push(f, sha, "0".repeat(40), { deleted: true }), /exclusão/);
  verificarRecusa({ ...push(f, sha, sha), GITHUB_SHA: ausente }, /HEAD do checkout diverge/);
  verificarRecusa(push(f, sha, ausente), /destino do push diverge/);
  verificarRecusa(push(f, "inválido", sha), /push.before deve conter um SHA Git completo/);
  verificarRecusa(push(f, ausente, sha), /Base do push indisponível.*tentativa de busca em origin/);
  f.escrever("src/outro.js", "export const outro = 2;\n");
  verificarRecusa(push(f, sha, sha), /checkout limpo/);
});

test("CI recupera o histórico raso a partir de um origin local antes de comparar", (t) => {
  const f = fixture(t);
  const antes = f.git("rev-parse", "HEAD").toString().trim();
  f.escrever("src/outro.js", "export const outro = 2;\n");
  const testada = registrarCommit(f, "cria um commit após a base");
  const rasa = mkdtempSync(join(tmpdir(), "aderencia-clone-raso-"));
  t.after(() => rmSync(rasa, { recursive: true, force: true }));
  execFileSync("git", ["clone", "-q", "--depth", "1", pathToFileURL(f.raiz).href, rasa], { stdio: "pipe" });
  const clone = { raiz: rasa };
  const ambiente = ambienteEvento(clone, "push", "refs/heads/main", {
    ref: "refs/heads/main", before: antes, after: testada, deleted: false,
  }, testada);
  const resultado = executarCLI(clone, ["--ci", "--json"], ambiente);
  assert.equal(resultado.status, 1, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.equal(rel.base, antes);
  assert.deepEqual(rel.arquivos_alterados, ["src/outro.js"]);
});

test("inventário detecta remoção do último critério em checkout limpo", (t) => {
  const f = fixture(t);
  const base = f.git("rev-parse", "HEAD").toString().trim();
  delete f.entrega.rastreabilidade;
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const testada = registrarCommit(f, "remove o último critério sem tocar nas fontes");
  assert.equal(f.git("status", "--porcelain").length, 0);

  const resultado = executarCLI(f, ["--ci", "--json"], push(f, base, testada));
  assert.equal(resultado.status, 0, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.deepEqual(rel.arquivos_alterados, [ESTADO]);
  assert.deepEqual(rel.sem_rastro, []);
  assert.deepEqual(rel.criterios, []);
  const { lacunas, mudancas } = rel.inventario;
  assert.deepEqual(lacunas.filter(({ entrega }) => entrega === "FACHADA"), [
    { tipo: "entrega_sem_criterios", arquivo: "src/fachada.js", entrega: "FACHADA" },
    { tipo: "entrega_sem_criterios", arquivo: "src/outro.js", entrega: "FACHADA" },
  ]);
  const fachada = mudancas.arquivos.find(({ arquivo }) => arquivo === "src/fachada.js");
  assert.equal(fachada.tipo, "alterado");
  assert.deepEqual(fachada.antes.vinculos, [{ entrega: "FACHADA", criterios: ["CR-1"] }]);
  assert.deepEqual(fachada.depois.vinculos, [{ entrega: "FACHADA", criterios: [] }]);
  const [criterioRemovido] = mudancas.criterios;
  assert.deepEqual(criterioRemovido, {
    entrega: "FACHADA", id: "CR-1", tipo: "removido",
    antes: {
      secao: "docs/contrato.md#critério-da-fachada", codigo: ["src/fachada.js"],
      testes: [{ arquivo: "test/fachada.test.js", cenario: CENARIO }],
    },
    depois: null,
  });
});

test("inventário detecta troca de vínculos com totais iguais", (t) => {
  const f = fixture(t);
  const [primeiro] = f.entrega.rastreabilidade;
  const segundo = { ...primeiro, id: "CR-2", codigo: ["src/outro.js"] };
  f.entrega.rastreabilidade.push(segundo);
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const base = registrarCommit(f, "vincula os dois caminhos");
  [primeiro.codigo, segundo.codigo] = [segundo.codigo, primeiro.codigo];
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  registrarCommit(f, "troca os caminhos entre critérios");

  const resultado = executarCLI(f, ["--base", base, "--json"]);
  assert.equal(resultado.status, 0, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  assert.deepEqual(rel.arquivos_alterados, [ESTADO]);
  const { arquivos, criterios } = rel.inventario.mudancas;
  assert.deepEqual(arquivos.filter(({ arquivo }) => arquivo.startsWith("src/")).map(({ arquivo, tipo, antes, depois }) =>
    [arquivo, tipo, antes.vinculos[0].criterios, depois.vinculos[0].criterios]), [
    ["src/fachada.js", "alterado", ["CR-1"], ["CR-2"]],
    ["src/outro.js", "alterado", ["CR-2"], ["CR-1"]],
  ]);
  assert.deepEqual(criterios.map(({ id, tipo, antes, depois }) => [id, tipo, antes.codigo, depois.codigo]), [
    ["CR-1", "alterado", ["src/fachada.js"], ["src/outro.js"]],
    ["CR-2", "alterado", ["src/outro.js"], ["src/fachada.js"]],
  ]);
});

test("inventário aceita renomeação e exclusão com referências corrigidas", (t) => {
  const f = fixture(t);
  f.git("mv", "src/fachada.js", "src/nova fachada.js");
  rmSync(join(f.raiz, "src/outro.js"));
  const teste = "test/fachada.test.js";
  f.escrever(teste, readFileSync(join(f.raiz, teste), "utf8").replace("src/fachada.js", "src/nova fachada.js"));
  f.entrega.codigo = ["src/nova fachada.js"];
  f.entrega.rastreabilidade[0].codigo = ["src/nova fachada.js"];
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));

  const resultado = executarCLI(f, ["--json"]);
  assert.equal(resultado.status, 0, resultado.stderr);
  const { inventario, criterios } = JSON.parse(resultado.stdout);
  assert.equal(criterios[0].testes[0].estado, "passou");
  assert.ok(!inventario.lacunas.some(({ entrega }) => entrega === "FACHADA"));
  assert.deepEqual(inventario.mudancas.arquivos.filter(({ arquivo }) => arquivo.startsWith("src/"))
    .map(({ arquivo, tipo }) => [arquivo, tipo]), [
    ["src/fachada.js", "removido"], ["src/nova fachada.js", "introduzido"], ["src/outro.js", "removido"],
  ]);
  assert.deepEqual(inventario.arquivos.find(({ arquivo }) => arquivo === "src/nova fachada.js"), {
    arquivo: "src/nova fachada.js", classe: "fonte", vinculos: [{ entrega: "FACHADA", criterios: ["CR-1"] }],
  });
  assert.ok(!inventario.arquivos.some(({ arquivo }) => ["src/fachada.js", "src/outro.js"].includes(arquivo)));
});

test("inventário distingue referência órfã de arquivo excluído", (t) => {
  const f = fixture(t);
  delete f.entrega.rastreabilidade;
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  const base = registrarCommit(f, "registra entrega sem critérios");
  f.git("rm", "src/outro.js");
  const diretorio = "src/submodulo.js";
  mkdirSync(join(f.raiz, diretorio));
  f.git("update-index", "--add", "--cacheinfo", `160000,${base},${diretorio}`);
  f.entrega.codigo.push(diretorio);
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));

  const resultado = executarCLI(f, ["--json"]);
  assert.equal(resultado.status, 1, resultado.stderr);
  const { inventario, sem_rastro, criterios } = JSON.parse(resultado.stdout);
  assert.deepEqual(sem_rastro, []);
  assert.deepEqual(criterios, []);
  assert.deepEqual(inventario.lacunas.filter(({ tipo }) => tipo === "referencia_orfa"), [
    { tipo: "referencia_orfa", arquivo: "src/outro.js", entrega: "FACHADA", campo: "codigo" },
    { tipo: "referencia_orfa", arquivo: diretorio, entrega: "FACHADA", campo: "codigo" },
  ]);
  assert.equal(inventario.mudancas.arquivos.find(({ arquivo }) => arquivo === "src/outro.js").depois, null);
});

test("inventário separa classes e lacunas de cobertura", (t) => {
  const f = fixture(t);
  const classes = [
    ["src/sem-dono.py", "fonte"], ["src/sem-lista.py", "fonte"], ["src/lista-vazia.py", "fonte"],
    ["scripts/validar.mjs", "script"], [".github/workflows/ci.yml", "operacional"],
    ["test/novo.test.js", "teste"], ["test/fixtures/entrada.json", "fixture"],
    ["vendor/fork.tgz", "artefato"], ["docs/plano-de-execucao.md", "vista"],
  ];
  for (const [arquivo] of classes) f.escrever(arquivo, "\n");
  f.escrever(".gitignore", "src/ignorado.py\n");
  f.escrever("src/ignorado.py", "\n");
  f.git("add", "src/lista-vazia.py");
  f.escrever(ESTADO, JSON.stringify({
    entregas: [f.entrega, { id: "SEM-LISTA", codigo: ["src/sem-lista.py"] },
      { id: "LISTA-VAZIA", codigo: ["src/lista-vazia.py"], rastreabilidade: [] }],
  }));

  // A lista vazia optou pela regra existente de código alterado sem vínculo.
  const resultado = executarCLI(f, ["--json"]);
  assert.equal(resultado.status, 1, resultado.stderr);
  const { inventario, sem_rastro } = JSON.parse(resultado.stdout);
  assert.deepEqual(sem_rastro, [{ entrega: "LISTA-VAZIA", arquivo: "src/lista-vazia.py" }]);
  const porArquivo = new Map(inventario.arquivos.map(({ arquivo, classe }) => [arquivo, classe]));
  for (const [arquivo, classe] of classes) assert.equal(porArquivo.get(arquivo), classe, arquivo);
  assert.ok(!porArquivo.has("src/ignorado.py"));
  assert.deepEqual(inventario.lacunas.filter(({ arquivo }) => arquivo.startsWith("src/")), [
    { tipo: "entrega_sem_criterios", arquivo: "src/lista-vazia.py", entrega: "LISTA-VAZIA" },
    { tipo: "sem_criterio", arquivo: "src/outro.js", entrega: "FACHADA" },
    { tipo: "sem_entrega", arquivo: "src/sem-dono.py" },
    { tipo: "entrega_sem_criterios", arquivo: "src/sem-lista.py", entrega: "SEM-LISTA" },
  ]);
  for (const classe of ["teste", "fixture", "artefato", "vista"]) {
    assert.ok(!inventario.lacunas.some(({ arquivo }) => porArquivo.get(arquivo) === classe));
  }
});

test("inventário aceita base anterior ao estado e recusa base inválida", (t) => {
  const f = fixture(t);
  const teste = "test/fachada.test.js";
  const fonteAtual = readFileSync(join(f.raiz, teste), "utf8");
  f.git("rm", ESTADO);
  f.escrever(teste, 'import { writeFileSync } from "node:fs"; writeFileSync("base-executada", "sim");\n');
  const semEstado = registrarCommit(f, "simula revisão anterior ao estado");
  f.escrever(ESTADO, '{"entregas":[');
  const invalida = registrarCommit(f, "simula estado malformado na base");
  f.escrever(ESTADO, JSON.stringify({ entregas: [f.entrega] }));
  f.escrever(teste, fonteAtual);
  registrarCommit(f, "restaura estado e cenário válidos");

  const resultado = executarCLI(f, ["--base", semEstado, "--json"]);
  assert.equal(resultado.status, 0, resultado.stderr);
  const rel = JSON.parse(resultado.stdout);
  const fachada = rel.inventario.mudancas.arquivos.find(({ arquivo }) => arquivo === "src/fachada.js");
  assert.deepEqual(fachada.antes.vinculos, []);
  assert.deepEqual(fachada.depois.vinculos, [{ entrega: "FACHADA", criterios: ["CR-1"] }]);
  assert.equal(rel.inventario.mudancas.criterios[0].tipo, "introduzido");
  assert.equal(rel.criterios[0].testes[0].estado, "passou");
  assert.equal(existsSync(join(f.raiz, "base-executada")), false);

  const recusa = executarCLI(f, ["--base", invalida, "--json"]);
  assert.equal(recusa.status, 2, recusa.stderr);
  assert.equal(recusa.stdout, "");
  assert.match(recusa.stderr, /base/i);
});

test("base com estado maior que 1 MiB é comparada sem erro operacional", (t) => {
  const f = fixture(t);
  f.escrever(ESTADO, JSON.stringify({ entregas: [{ ...f.entrega, resumo: "x".repeat(1_100_000) }] }));
  f.git("add", ".");
  f.git("commit", "-qm", "estado grande");
  f.escrever("src/outro.js", "export const outro = 2;\n");
  const resultado = executarCLI(f, ["--base", "HEAD", "--json"]);
  assert.equal(resultado.stderr, "");
  assert.notEqual(resultado.status, 2);
  assert.equal(JSON.parse(resultado.stdout).erro_operacional, undefined);
});
