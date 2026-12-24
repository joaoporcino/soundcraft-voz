import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ajustarRetornoSimulado, criarSessaoRetornoSimulado } from "../../src/aplicacao/composicao-retorno-simulado.js";
import { criarSessaoRetorno } from "../../src/aplicacao/casos-de-uso/mesa/sessao-retorno.js";
import { validarConfigPiloto } from "../../src/integracoes/configuracao-piloto.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

function config() {
  return {
    mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
    fontes: [{ canal: 4, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
}

const executar = promisify(execFile);

// Espera o sinal de saída do processo; quem interrompe um travamento é o limite do teste, por `t.signal`.
async function rodarCli(t, argumentos, entrada = "") {
  const execucao = executar(process.execPath, argumentos, { signal: t.signal, windowsHide: true });
  execucao.child.stdin.end(entrada);
  const { code: status, signal, stdout, stderr } = await execucao
    .then((r) => ({ code: 0, signal: null, ...r }), (erro) => erro);
  const diagnostico = JSON.stringify({ argumentos: argumentos.slice(1), status, signal, stdout, stderr }, null, 2);
  return { status, stdout, diagnostico };
}

function pedido() {
  return { config: config(), pessoa: "ana", fonte: 4, nivel: 55, nivelSimulado: 50 };
}

test("valida a configuração de controle sem campos de captura e transcrição", () => {
  assert.equal(validarConfigPiloto(config()), true);
  const casos = [
    ["retorno duplicado", (c) => c.pessoas.push({ ...c.pessoas[0], id: "outra" })],
    ["nomes normalizados duplicados", (c) => c.fontes.push({ canal: 5, nomes: ["VIOLAO"] })],
    ["passo máximo inválido", (c) => { c.travas.passo_maximo = 0; }],
    ["registro de texto pendente", (c) => { c.registro.guardar_texto = true; }],
    ["canal de microfone inválido", (c) => { c.pessoas[0].canal_microfone = 25; }],
    ["transcrição opcional incompleta", (c) => { c.transcricao = {}; }],
  ];
  for (const [motivo, alterar] of casos) {
    const candidata = config();
    alterar(candidata);
    assert.equal(validarConfigPiloto(candidata), false, motivo);
  }
});

test("ajuste simulado exige alvo, teto, passo, escopo e observação válidos", async () => {
  assert.deepEqual(await ajustarRetornoSimulado(pedido()), {
    estado: "aplicado_simulado",
    destino: { pessoa: "ana", canal: 4, aux: 3 },
    anterior: 50,
    posterior: 55,
  });
  const topologiaVinculada = {
    canais: [
      { indice: 4, geracao: "simulada", stereoIndex: 0 },
      { indice: 5, geracao: "simulada", stereoIndex: 1 },
    ],
    auxs: [{ indice: 3, geracao: "simulada", stereoIndex: -1, matrix: 0 }],
  };
  const casos = [
    [{ pessoa: "outra" }, "alvo_ou_nivel_invalido"],
    [{ fonte: 5 }, "alvo_ou_nivel_invalido"],
    [{ nivel: 71 }, "teto_excedido"],
    [{ nivel: 61 }, "passo_excedido"],
    [{ topologia: null }, "escopo_negado"],
    [{ topologia: { canais: [], auxs: [] } }, "escopo_negado"],
    [{ topologia: topologiaVinculada }, "escopo_negado"],
    [{ mesa: { observar: () => { throw new Error(); } } }, "observacao_indisponivel"],
    [{ sinal: AbortSignal.abort() }, "cancelado"],
  ];
  for (const [variacao, estado] of casos) {
    assert.equal((await ajustarRetornoSimulado({ ...pedido(), ...variacao })).estado, estado);
  }

  let escrita = false;
  const lida = { nivel: 50, unidade: "normalizada", revisao: "1" };
  let leituras = [];
  const mesa = {
    observar: () => leituras.shift() ?? { ...lida, revisao: "2" },
    aplicarNivel: () => { escrita = true; },
  };
  leituras = [lida];
  assert.equal((await ajustarRetornoSimulado({ ...pedido(), mesa, revisaoEsperada: "2" })).estado, "conflito");
  leituras = [lida];
  assert.equal((await ajustarRetornoSimulado({ ...pedido(), mesa })).estado, "conflito");
  leituras = [lida];
  const semRevisao = { ...mesa, observar: () => leituras.shift() ?? null };
  assert.equal((await ajustarRetornoSimulado({ ...pedido(), mesa: semRevisao })).estado, "indisponivel");
  assert.equal(escrita, false);
});

test("sessão serializa ajustes, aplica frequência por pessoa e conta a restauração", async () => {
  const configuracao = config();
  configuracao.pessoas.push({ id: "bia", nome: "Bia", aux_retorno: 4 });
  configuracao.travas.comandos_por_minuto = 2;
  let instante = 0;
  const sessao = criarSessaoRetornoSimulado({ config: configuracao, nivelSimulado: 50, agora: () => instante });
  const ajustar = (nivel, pessoa = "ana") => sessao.executar({ acao: "ajustar", pessoa, fonte: 4, nivel });
  const desfazer = () => sessao.executar({ acao: "desfazer", pessoa: "ana" });

  const [primeiro, segundo] = await Promise.all([ajustar(55), ajustar(60)]);
  assert.deepEqual([primeiro.anterior, primeiro.posterior, segundo.anterior, segundo.posterior], [50, 55, 55, 60]);
  assert.equal((await desfazer()).estado, "frequencia_excedida");
  assert.equal((await ajustar(55, "bia")).destino.aux, 4);

  instante = 59_999;
  assert.equal((await desfazer()).estado, "frequencia_excedida");
  instante = 60_000;
  assert.deepEqual(await desfazer(), {
    estado: "aplicado_simulado", destino: { pessoa: "ana", canal: 4, aux: 3 }, anterior: 60, posterior: 55,
  });
  assert.equal((await desfazer()).estado, "sem_ajuste_para_desfazer");
  assert.equal((await ajustar(71)).estado, "teto_excedido");
  assert.equal((await ajustar(60)).estado, "aplicado_simulado");
  assert.equal((await ajustar(55)).estado, "frequencia_excedida");
});

test("pedido em fila conserva a geração de entrada mesmo após ressincronização", async () => {
  const emCurso = Promise.withResolvers();
  const iniciou = Promise.withResolvers();
  const geracoesAplicadas = [];
  let geracao = "1";
  const sessao = criarSessaoRetorno({ config: config(), mesa: {
    geracaoAtual: () => geracao,
    observar: () => ({ estado: "observado", valor: 0.5, revisao: 1 }),
    async aplicar(pedido) {
      geracoesAplicadas.push(pedido.geracao);
      iniciou.resolve();
      return pedido.geracao === "1" ? emCurso.promise : { estado: "observado", revisao: 2 };
    },
  } });
  const comando = { acao: "ajustar", pessoa: "ana", fonte: 4, nivel: 55 };
  const primeiro = sessao.executar(comando);
  await iniciou.promise;
  const antigo = sessao.executar(comando);
  geracao = null;
  const desconectado = sessao.executar(comando);
  geracao = "2";
  const novo = sessao.executar(comando);
  emCurso.resolve({ estado: "resultado_desconhecido" });
  const resultados = await Promise.all([primeiro, antigo, desconectado, novo]);
  assert.deepEqual(resultados.map(({ estado }) => estado), [
    "resultado_desconhecido", "conexao_indisponivel", "conexao_indisponivel", "observado",
  ]);
  assert.deepEqual(geracoesAplicadas, ["1", "2"]);
});

test("CLI executa cenário e retorna códigos em erros", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-"));
  const caminho = join(dir, "config.json");
  try {
    await writeFile(caminho, JSON.stringify(config()));
    const args = [
      "src/interfaces/cli-leitura.js", "simular-ajuste", "--config", caminho,
      "--pessoa", "ana", "--fonte", "4", "--nivel", "55", "--nivel-simulado", "50",
    ];
    const sucesso = await rodarCli(t, args);
    assert.equal(sucesso.status, 0, sucesso.diagnostico);
    assert.equal(JSON.parse(sucesso.stdout).estado, "aplicado_simulado");

    const erro = await rodarCli(t, args.slice(0, -1));
    assert.equal(erro.status, 2, erro.diagnostico);
    assert.equal(JSON.parse(erro.stdout).estado, "argumentos_invalidos");

    await writeFile(caminho, "{ segredo");
    const invalido = await rodarCli(t, args);
    assert.equal(invalido.status, 1, invalido.diagnostico);
    assert.equal(JSON.parse(invalido.stdout).estado, "configuracao_invalida");
    assert.equal(invalido.stdout.includes("segredo"), false);
  } finally {
    await rm(caminho, { force: true });
    await rmdir(dir);
  }
});

test("CLI mantém os níveis e o histórico após recusar um comando na mesma entrada", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-"));
  const caminho = join(dir, "config.json");
  try {
    const configuracao = config();
    configuracao.travas.comandos_por_minuto = 2;
    await writeFile(caminho, JSON.stringify(configuracao));
    const ajuste = (nivel) => JSON.stringify({ acao: "ajustar", pessoa: "ana", fonte: 4, nivel });
    const desfazer = JSON.stringify({ acao: "desfazer", pessoa: "ana" });
    const args = ["src/interfaces/cli-leitura.js", "simular-sessao", "--config", caminho, "--nivel-simulado", "50"];
    const rodar = (linhas) => rodarCli(t, args, linhas.join("\r\n"));
    const execucao = await rodar([ajuste(55), ajuste(71), "{invalido", desfazer, ajuste(54)]);
    assert.equal(execucao.status, 1, execucao.diagnostico);
    const [ajustado, recusado, invalido, restaurado, limite] = execucao.stdout.trim().split("\n").map(JSON.parse);
    assert.deepEqual(ajustado, {
      estado: "aplicado_simulado", destino: { pessoa: "ana", canal: 4, aux: 3 }, anterior: 50, posterior: 55,
    });
    assert.equal(recusado.estado, "teto_excedido");
    assert.equal(invalido.estado, "comando_invalido");
    assert.deepEqual(restaurado, { ...ajustado, anterior: 55, posterior: 50 });
    assert.equal(limite.estado, "frequencia_excedida");
    const semRecusa = await rodar([ajuste(55), desfazer]);
    assert.equal(semRecusa.status, 0, semRecusa.diagnostico);
  } finally {
    await rm(caminho, { force: true });
    await rmdir(dir);
  }
});

test("travas preservam a fração exata ao desfazer e recusam teto, passo e revisão divergente", async () => {
  const configuracao = config();
  configuracao.travas.teto = 60;
  const escritas = [];
  const inicial = 0.5025;
  let valor = inicial;
  let revisao = 1;
  const sessao = criarSessaoRetorno({ config: configuracao, mesa: {
    geracaoAtual: () => "1",
    observar: () => ({ estado: "observado", valor, revisao }),
    async aplicar(pedido) {
      assert.equal(pedido.observado.revisao, revisao);
      escritas.push(pedido.valor);
      valor = pedido.valor;
      return { estado: "observado", revisao: ++revisao };
    },
  } });
  const ajustar = (nivel) => sessao.executar({ acao: "ajustar", pessoa: "ana", fonte: 4, nivel });
  const desfazer = () => sessao.executar({ acao: "desfazer", pessoa: "ana" });
  assert.equal((await ajustar(61)).estado, "teto_excedido");
  assert.equal((await ajustar(40)).estado, "passo_excedido");
  assert.deepEqual(escritas, []);
  assert.equal((await ajustar(60)).estado, "observado");
  assert.equal((await desfazer()).posterior, 50.25);
  assert.equal(valor, inicial);
  assert.deepEqual(escritas, [0.6, inicial]);
  assert.equal((await ajustar(55)).estado, "observado");
  revisao++;
  assert.equal((await desfazer()).estado, "conflito");
  assert.deepEqual(escritas, [0.6, inicial, 0.55]);
});

test("uma escrita incerta consome cota e impede desfazer um ajuste anterior", async () => {
  const configuracao = config();
  configuracao.travas.comandos_por_minuto = 2;
  let instante = 0;
  let valor = 0.5;
  let tentativas = 0;
  const sessao = criarSessaoRetorno({ config: configuracao, agora: () => instante, mesa: {
    geracaoAtual: () => "1",
    observar: () => ({ estado: "observado", valor, revisao: tentativas + 1 }),
    async aplicar(pedido) {
      tentativas++;
      if (tentativas === 2) return { estado: "resultado_desconhecido" };
      valor = pedido.valor;
      return { estado: "observado", revisao: tentativas + 1 };
    },
  } });
  const ajustar = (nivel) => sessao.executar({ acao: "ajustar", pessoa: "ana", fonte: 4, nivel });
  assert.equal((await ajustar(55)).estado, "observado");
  assert.equal((await ajustar(60)).estado, "resultado_desconhecido");
  assert.equal((await ajustar(56)).estado, "frequencia_excedida");
  instante = 60_000;
  assert.equal((await sessao.executar({ acao: "desfazer", pessoa: "ana" })).estado, "sem_ajuste_para_desfazer");
  assert.equal(tentativas, 2);
});
