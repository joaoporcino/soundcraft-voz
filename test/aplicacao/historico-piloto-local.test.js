import test from "node:test";
import assert from "node:assert/strict";
import { criarHistoricoPilotoLocal } from "../../src/aplicacao/operacoes/historico-piloto-local.js";
import { criarIdentidadeTerminal } from "../../src/aplicacao/casos-de-uso/acesso/index.js";

test("histórico local recusa sem terminal ou filtros válidos sem abrir o repositório", async () => {
  const abrir = () => assert.fail("o repositório não podia ser aberto");
  const semTerminal = criarHistoricoPilotoLocal({ terminal: { ator: "terminal-local" }, obterRepositorio: abrir });
  await assert.rejects(semTerminal.iniciarGravacao(), /acesso_negado/);
  await assert.rejects(semTerminal.iniciarGravacaoCadastro(), /acesso_negado/);
  assert.deepEqual(await semTerminal.consultar({}), { estado: "acesso_negado" });
  assert.deepEqual(await semTerminal.consultar({ de: "ontem" }), { estado: "filtros_invalidos" });

  const semBanco = criarHistoricoPilotoLocal({ terminal: criarIdentidadeTerminal(), obterRepositorio: abrir });
  await assert.rejects(semBanco.iniciarGravacao(), /cadastros_indisponiveis/);
  await assert.rejects(semBanco.iniciarGravacaoCadastro(), /cadastros_indisponiveis/);
  assert.deepEqual(await semBanco.consultar({}), { estado: "cadastros_indisponiveis" });
  await semBanco.registrarTrocas();
});
