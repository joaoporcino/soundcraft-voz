import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarPilotoVozSimulado } from "../../src/composicao/retorno-simulado.js";
import { criarComposicaoRegistroPiloto } from "../../src/composicao/registro-piloto.js";
import { semearPerfisIniciais } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { ALVO_HISTORICO, CONSULTAR_HISTORICO } from "../../src/dominio/analise/registro-operacional.js";
import { descartarTrocasPreparo, abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const entrada = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const regra = { papel: "administrador", permissao: CONSULTAR_HISTORICO, contexto: "ev-1", escopo: ALVO_HISTORICO };

function preparar(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-cli-registro-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const banco = join(pasta, "cadastro.json");
  const arquivo = join(pasta, "historico.jsonl");
  const config = join(pasta, "config.json");
  const dados = {
    mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
    fontes: [{ canal: 4, nomes: ["Violão"] }],
    travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
  writeFileSync(config, JSON.stringify(dados));
  const base = criarBancoJsonTeste(banco);
  for (const id of ["ana", "bia"]) base.pessoas.cadastrarPessoa({ id, nome: id });
  semearPerfisIniciais({ banco: base, contexto: "ev-1", envios: [], canais: [] });
  base.eventos.criarEvento({ id: "ev-1", nome: "Evento ev-1", participantes: [
    { id: "p-ana", evento: "ev-1", pessoa: "ana", papeis: ["administrador"] },
    { id: "p-bia", evento: "ev-1", pessoa: "bia", papeis: ["dirigente"] },
  ] });
  base.eventos.criarEvento({ id: "ev-2", nome: "Evento ev-2" });
  base.eventos.registrarUltimoEvento("ev-1");
  descartarTrocasPreparo(base);
  // Mesmo com uma concessão cadastrada por engano para outro papel, a CLI exige administrador.
  base.acesso.conceder({ ...regra, papel: "dirigente" });

  return { banco, arquivo, config, dados, executar(operador, argumentos, input, caminho = arquivo) {
    const processo = spawnSync(process.execPath, [entrada, ...argumentos, "--json"], {
      input, encoding: "utf8", timeout: 15_000,
      env: { ...process.env, SOUNDCRAFT_BANCO: banco, SOUNDCRAFT_OPERADOR: operador, SOUNDCRAFT_REGISTRO: caminho },
    });
    assert.ifError(processo.error);
    return {
      codigo: processo.status,
      linhas: processo.stdout.trim().split("\n").filter(Boolean).map((linha) => JSON.parse(linha)),
    };
  } };
}

function criarBancoVazio(t) {
  const pasta = mkdtempSync(join(tmpdir(), "soundcraft-sem-evento-"));
  t.after(() => rmSync(pasta, { recursive: true, force: true }));
  return criarBancoJsonTeste(join(pasta, "banco.json"));
}

test("CLI grava ajuste e recusa em JSONL e restringe a consulta ao administrador do evento", (t) => {
  const { executar, arquivo, config, banco } = preparar(t);
  const comandos = ["simular-sessao", "--config", config, "--nivel-simulado", "50"];
  const ajuste = '{"acao":"ajustar","pessoa":"ana","fonte":4,"nivel":55}';
  const entrada = ajuste + '\n{"texto":"frase fictícia privada"}\n';
  const rodada = executar("ana", comandos, entrada);
  assert.equal(rodada.codigo, 1);
  assert.deepEqual(rodada.linhas.map((r) => r.estado), ["aplicado_simulado", "comando_invalido"]);

  const texto = readFileSync(arquivo, "utf8");
  assert.doesNotMatch(texto, /frase fictícia privada/);
  const [pedido, recusado] = texto.trim().split("\n").map(JSON.parse);
  // Ação do terminal: não é atribuída a pessoa, mesmo com a pessoa alvo no comando.
  assert.equal(pedido.pessoa_id, undefined);
  assert.equal(pedido.papeis, undefined);
  assert.equal(recusado.pessoa_id, undefined);
  assert.equal(pedido.resultado, "aplicado_simulado");
  assert.deepEqual(pedido.alvo, { canal: 4, aux: 3 });
  assert.equal(pedido.anterior, 50);
  assert.equal(pedido.posterior, 55);
  assert.deepEqual(pedido.ciclos.map(({ etapa }) => etapa), ["entrada", "execucao"]);
  assert.notEqual(pedido.pedido_id, recusado.pedido_id);

  const consulta = ["registro", "consultar"];
  assert.deepEqual(executar("ana", [...consulta, "--pedido", pedido.pedido_id]), {
    codigo: 0, linhas: [{ estado: "consultado", registros: [pedido] }],
  });
  // O terminal é administrador: o ambiente não escolhe o operador, e a ACL de perfis não o limita.
  assert.equal(executar("bia", consulta).linhas[0].estado, "consultado");
  assert.deepEqual(executar("", [...consulta, "--evento", "ev-2"]).linhas, [{ estado: "consultado", registros: [] }]);
  const base = abrirBancoJsonTeste(banco);
  base.acesso.revogar(regra);
  assert.equal(executar("ana", consulta).linhas[0].estado, "consultado");
});

test("consulta sem a identidade do terminal é negada sem ler, e sem evento o piloto não grava", async (t) => {
  const { banco } = preparar(t);
  const base = abrirBancoJsonTeste(banco);
  let leituras = 0;
  const gravados = [];
  const repositorio = {
    iniciar() {},
    registrar(dados) { gravados.push(dados); },
    consultar({ evento }) { leituras += 1; return gravados.filter((linha) => linha.evento_id === evento); },
  };
  for (const terminal of [undefined, "ana", { ...TERMINAL }]) {
    const registro = criarComposicaoRegistroPiloto({ banco: base, terminal, repositorio });
    assert.deepEqual(await registro.consultar({}), { estado: "acesso_negado" });
    await assert.rejects(registro.iniciarGravacao(), /acesso_negado/);
  }
  const registro = criarComposicaoRegistroPiloto({ banco: criarBancoVazio(t), terminal: TERMINAL, repositorio });
  const gravar = await registro.iniciarGravacao();
  await gravar({ pedido_id: "p1", pessoa_id: "ana" });
  assert.deepEqual(gravados.map(({ evento_id, pedido_id }) => [evento_id, pedido_id]), [["evento-padrao", "p1"]]);
  assert.deepEqual(await registro.consultar({ de: "2026-02-31T00:00:00Z" }), { estado: "filtros_invalidos" });
  assert.equal(leituras, 0);
  assert.deepEqual(await registro.consultar({}), { estado: "consultado", registros: gravados });
  assert.equal(leituras, 1);
});

test("voz simulada persiste os ciclos de áudio em ordem sem guardar conteúdo", async (t) => {
  const { banco, arquivo, dados } = preparar(t);
  const base = abrirBancoJsonTeste(banco);
  const registro = criarComposicaoRegistroPiloto({ banco: base, caminho: arquivo, terminal: TERMINAL });
  const piloto = criarPilotoVozSimulado({
    config: dados, nivelSimulado: 50, autorizarAjuste: () => true,
    gravarHistorico: await registro.iniciarGravacao(),
    motorTranscricao: () => ({ estado: "transcrito", texto: "mais violão fictício" }),
    fetchImpl: () => Response.json({ answers: { comando: { type: "choice", choice: "aumentar_4" } }, model: "jev-latest", usage: {} }),
  });
  const resposta = await piloto.processarAudio({
    audio: Buffer.from([1]), solicitacao: "pedido-de-audio", consentimento: true, pessoa: "ana", prazoMs: 1000, autorizarJev: true,
  });
  assert.equal(resposta.estado, "aplicado_simulado");
  const [pedido] = (await registro.consultar({})).registros;
  assert.equal(pedido.intencao, "aumentar");
  assert.equal(pedido.posterior, 55);
  assert.deepEqual(pedido.ciclos.map(({ ordem, etapa }) => [ordem, etapa]),
    [[1, "entrada"], [2, "transcricao"], [3, "interpretacao"], [4, "execucao"]]);
  assert.doesNotMatch(readFileSync(arquivo, "utf8"), /mais violão fictício|pedido-de-audio|answers|credencial/);
});

test("falha de escrita é publicada sem perder resultado nem repetir o ajuste", async (t) => {
  const { config } = preparar(t);
  const pedidos = [
    { acao: "ajustar", pessoa: "ana", fonte: 4, nivel: 55 },
    { acao: "consultar", pessoa: "ana", fonte: 4 },
  ];
  let saida = "";
  let tentativas = 0;
  const codigo = await executarCli(["simular-sessao", "--config", config, "--nivel-simulado", "50"], {
    stdin: Readable.from([pedidos.map(JSON.stringify).join("\n") + "\n"]),
    stdout: { write: (parte) => { saida += parte; } },
    registro: { async iniciarGravacao() {
      return async () => {
        tentativas += 1;
        if (tentativas === 1) throw new Error("falha_ficticia");
      };
    } },
  });
  assert.equal(codigo, 1);
  assert.equal(tentativas, 2);
  const [ajuste, consulta] = saida.trim().split("\n").map(JSON.parse);
  assert.equal(ajuste.estado, "aplicado_simulado");
  assert.equal(ajuste.registro, "falha_registro");
  assert.equal(consulta.estado, "observado");
  assert.equal(consulta.nivel, 55);
});

test("controle supervisionado registra a recusa da sessão sem conteúdo bruto", async (t) => {
  const { config } = preparar(t);
  const registros = [];
  let saida = "";
  let executados = 0;
  const codigo = await executarCli(["controlar-retorno", "--config", config, "--prazo-ms", "3000"], {
    stdin: Readable.from(['{"acao":"ajustar","pessoa":"ana","fonte":4,"nivel":55}\n']),
    stdout: { write: (parte) => { saida += parte; } },
    criarSessaoControle: () => ({
      iniciar: () => true,
      async executar() { executados += 1; return { estado: "recusado_antes_emissao" }; },
      encerrar: () => "confirmado",
    }),
    registro: { iniciarGravacao: async () => (evento) => registros.push(evento) },
  });
  assert.equal(codigo, 1);
  assert.equal(executados, 1);
  assert.deepEqual(saida.trim().split("\n").map((linha) => JSON.parse(linha).estado),
    ["sessao_iniciada", "recusado_antes_emissao", "sessao_encerrada"]);
  assert.equal(registros.length, 1);
  assert.equal(registros[0].origem, "cli");
  assert.equal(registros[0].resultado, "recusado_antes_emissao");
  assert.equal(registros[0].ciclos[1].resultado, "recusado_antes_emissao");
});
