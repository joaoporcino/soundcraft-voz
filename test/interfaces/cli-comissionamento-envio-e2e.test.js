import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { LIMITE_TRAVAMENTO_MS } from "../fixtures/limite-travamento.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const executar = promisify(execFile);
const CAMPO = "i.19.aux.9.value";
const MESA = "mesa-topologia";

async function preparar(t, { sobrescritas = {}, eco = true } = {}) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-comissionar-"));
  const arquivo = join(pasta, "instalacao.json");
  const banco = criarBancoJsonTeste(arquivo);
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const mesa = criarMesaUiSimulada({
    sobrescritas: { [CAMPO]: 0, model: "ui24", firmware: "3.4.8318", ...sobrescritas }, eco,
  });
  const endereco = `127.0.0.1:${await mesa.listen()}`;
  t.after(() => mesa.close());
  banco.conexaoMesa.salvar({ mesa: MESA, endereco, adapter: "fork-fixado", revisao: 0 });

  async function rodar({ revisao = "1", teste = "true", operador = "tecnico", aux = "10" } = {}) {
    const argumentos = ["retorno", "comissionar-envio", "--mesa", MESA, "--revisao-conexao", revisao,
      "--canal", "20", "--aux", aux, "--firmware", "3.4.8318-ui24", "--autorizar-teste", teste, "--prazo-ms", "5000", "--json"];
    const opcoes = {
      signal: t.signal, windowsHide: true,
      env: { ...process.env, SOUNDCRAFT_BANCO: arquivo, SOUNDCRAFT_OPERADOR: operador, SOUNDCRAFT_REGISTRO: "" },
    };
    const execucao = await executar(process.execPath, [CLI, ...argumentos], opcoes)
      .then((saida) => ({ codigo: 0, ...saida }), ({ code, stdout, stderr }) => ({ codigo: code, stdout, stderr }));
    return { codigo: execucao.codigo, resultado: execucao.stdout.trim() ? JSON.parse(execucao.stdout) : null };
  }
  return { mesa, rodar, arquivo };
}

test("comissionamento da CLI observa o ajuste e a restauração por outra conexão", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const { mesa, rodar, arquivo } = await preparar(t);
  const cadastroAntes = await readFile(arquivo, "utf8");
  const { codigo, resultado } = await rodar();
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(resultado.estado, "comprovado");
  assert.deepEqual(resultado.alvo, { mesa: MESA, revisao: 1, canal: 20, aux: 10 });
  assert.equal(resultado.firmware_declarado, "3.4.8318-ui24");
  const identidade = { modelo: "ui24", firmware: "3.4.8318" };
  assert.deepEqual(resultado.identidade_observada, { controle: identidade, observador: identidade });
  assert.equal(resultado.inicial.observador.valor, 0);
  assert.equal(resultado.ajuste.observador.valor, 0.01);
  assert.equal(resultado.restauracao.observador.valor, 0);
  assert.notEqual(resultado.ajuste.observador.revisao, resultado.inicial.observador.revisao);
  assert.notEqual(resultado.restauracao.observador.revisao, resultado.ajuste.observador.revisao);
  assert.deepEqual(resultado.encerramento, { controle: "confirmado", observador: "confirmado" });
  assert.equal(mesa.ws.upgradeCount, 2);
  assert.deepEqual(mesa.comandos, [`3:::SETD^${CAMPO}^0.01`, `3:::SETD^${CAMPO}^0`]);
  assert.equal(mesa.ler(CAMPO), 0);
  assert.equal(await readFile(arquivo, "utf8"), cadastroAntes);
});

test("comissionamento recusa autorização, alvo ou revisão inválidos antes de conectar", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const { mesa, rodar } = await preparar(t);
  assert.deepEqual(await rodar({ teste: "false" }), { codigo: 1, resultado: { estado: "recusado", motivo: "teste_nao_autorizado" } });
  assert.deepEqual(await rodar({ revisao: "2" }), { codigo: 1, resultado: { estado: "recusado", motivo: "conexao_ou_revisao_indisponivel" } });
  assert.equal((await rodar({ aux: "11" })).codigo, 2);
  assert.equal((await rodar({ operador: "" })).codigo, 1);
  assert.equal(mesa.ws.upgradeCount, 0);
  assert.deepEqual(mesa.comandos, []);
});

test("comissionamento não emite escrita com identidade divergente ou ausente", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  for (const [sobrescritas, motivo] of [
    [{ firmware: "3.4.9999" }, "contexto_divergente"],
    [{ model: "ui16" }, "contexto_divergente"],
    [{ firmware: undefined }, "observacao_inicial_ou_identidade_indisponivel"],
  ]) {
    const { mesa, rodar } = await preparar(t, { sobrescritas });
    const { codigo, resultado } = await rodar();
    assert.equal(codigo, 1);
    assert.equal(resultado.estado, "recusado");
    assert.equal(resultado.motivo, motivo);
    assert.deepEqual(mesa.comandos, []);
  }
});

test("comissionamento com efeito incerto não repete a escrita ou comprova capacidade", { timeout: LIMITE_TRAVAMENTO_MS }, async (t) => {
  const { mesa, rodar } = await preparar(t, { eco: false });
  const { codigo, resultado } = await rodar();
  assert.equal(codigo, 1);
  assert.equal(resultado.estado, "inconclusivo");
  assert.equal(resultado.ajuste.controle.estado, "resultado_desconhecido");
  assert.equal(resultado.recuperacao, "verificar_e_restaurar_manualmente");
  assert.deepEqual(mesa.comandos, [`3:::SETD^${CAMPO}^0.01`]);
});
