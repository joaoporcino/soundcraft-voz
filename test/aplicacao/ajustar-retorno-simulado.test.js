import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ajustarRetornoSimulado } from "../../src/aplicacao/ajustar-retorno-simulado.js";
import { validarConfigPiloto } from "../../src/integracoes/configuracao-piloto.js";

function config() {
  return {
    mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
    fontes: [{ canal: 4, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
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
    [{ mesa: { consultarParaTeste: () => { throw new Error(); } } }, "observacao_indisponivel"],
    [{ sinal: AbortSignal.abort() }, "cancelado"],
  ];
  for (const [variacao, estado] of casos) {
    assert.equal((await ajustarRetornoSimulado({ ...pedido(), ...variacao })).estado, estado);
  }

  let escrita = false;
  const mesa = {
    consultarParaTeste: () => ({ nivel: { valor: 50, unidade: "normalizada" }, revisao: "1" }),
    observar: () => ({ revisao: "2" }),
    aplicarNivel: () => { escrita = true; },
  };
  assert.equal((await ajustarRetornoSimulado({ ...pedido(), mesa })).estado, "indisponivel");
  assert.equal(escrita, false);
});

test("CLI executa cenário e retorna códigos em erros", async () => {
  const dir = await mkdtemp(join(tmpdir(), "soundcraft-"));
  const caminho = join(dir, "config.json");
  try {
    await writeFile(caminho, JSON.stringify(config()));
    const args = [
      "src/interfaces/cli-leitura.js", "simular-ajuste", "--config", caminho,
      "--pessoa", "ana", "--fonte", "4", "--nivel", "55", "--nivel-simulado", "50",
    ];
    const run = (argumentos) => spawnSync(process.execPath, argumentos, { encoding: "utf8", timeout: 8000 });
    const sucesso = run(args);
    assert.equal(sucesso.status, 0, sucesso.stderr);
    assert.equal(JSON.parse(sucesso.stdout).estado, "aplicado_simulado");

    const erro = run(args.slice(0, -1));
    assert.equal(erro.status, 2);
    assert.equal(JSON.parse(erro.stdout).estado, "argumentos_invalidos");

    await writeFile(caminho, "{ segredo");
    const invalido = run(args);
    assert.equal(invalido.status, 1);
    assert.equal(JSON.parse(invalido.stdout).estado, "configuracao_invalida");
    assert.equal(invalido.stdout.includes("segredo"), false);
  } finally {
    await rm(caminho, { force: true });
    await rmdir(dir);
  }
});
