import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { abrirBancoJsonTeste, criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const mesa = "mesa-topologia";

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-retorno-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = path.join(dir, "banco.json");
  const banco = criarBancoJsonTeste(arquivo);
  for (const [id, funcaoAudio] of [["fone", "entrada"], ["fone-2", "ambas"], ["mic", "saida"], ["velho", "entrada"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "fone", nome: id, portas: [{ codigo: "p10", nome: "p10", funcaoAudio }] });
  }
  banco.equipamentos.inativarEquipamento("velho");
  return { banco, arquivo, ler: () => readFileSync(arquivo, "utf8") };
}
const pedido = (equipamento, revisao, auxiliares = [3]) => ({ mesa, equipamento, auxiliares, revisao });

test("RETORNO-VINCULO: arquivo anterior abre sem a coleção e o vínculo gravado é relido por outra abertura", (t) => {
  const c = preparar(t);
  assert.equal(JSON.parse(c.ler()).retornosNoMixer, undefined);
  assert.deepEqual(c.banco.vinculosRetorno.consultar(mesa), { mesa, revisao: 0, vinculos: [] });
  assert.deepEqual(c.banco.vinculosRetorno.definir(pedido("fone", 0, [4, 3])),
    { revisao: 1, vinculo: { equipamento: "fone", auxiliares: [3, 4] } });
  assert.equal(c.banco.vinculosRetorno.definir(pedido("fone-2", 1, [3])).revisao, 2);
  const relido = abrirBancoJsonTeste(c.arquivo).vinculosRetorno;
  assert.deepEqual(relido.consultar(mesa), { mesa, revisao: 2, vinculos: [
    { equipamento: "fone", auxiliares: [3, 4] }, { equipamento: "fone-2", auxiliares: [3] },
  ] });
  assert.deepEqual(relido.remover({ mesa, equipamento: "fone", revisao: 2 }), { revisao: 3 });
  assert.equal(relido.remover({ mesa, equipamento: "fone", revisao: 3 }), undefined);
});

test("RETORNO-VINCULO: a revisão é a mesma dos vínculos de entrada e o conflito não grava", (t) => {
  const c = preparar(t);
  c.banco.vinculosEntrada.definir({ mesa, equipamento: "mic", porta: "p10", entrada: 5, revisao: 0 });
  const antes = c.ler();
  assert.deepEqual(c.banco.vinculosRetorno.definir(pedido("fone", 0)), { estado: "recusado", motivo: "conflito_revisao" });
  assert.equal(c.ler(), antes);
  assert.equal(c.banco.vinculosRetorno.definir(pedido("fone", 1)).revisao, 2);
  assert.deepEqual(c.banco.vinculosEntrada.definir({ mesa, equipamento: "mic", porta: "p10", entrada: 6, revisao: 1 }),
    { estado: "recusado", motivo: "conflito_revisao" });
});

test("RETORNO-VINCULO: equipamento, mesa e valores inválidos, trava e valor igual não alteram o arquivo", (t) => {
  const c = preparar(t);
  c.banco.vinculosRetorno.definir(pedido("fone", 0));
  const antes = c.ler();
  const { vinculosRetorno } = c.banco;
  for (const equipamento of ["mic", "velho", "ausente", mesa]) {
    assert.deepEqual(vinculosRetorno.definir(pedido(equipamento, 1)), { estado: "recusado", motivo: "equipamento_invalido" });
  }
  assert.deepEqual(vinculosRetorno.definir(pedido("fone", 1, [2, 2])), { estado: "recusado", motivo: "alteracao_invalida" });
  assert.deepEqual(vinculosRetorno.consultar("outra"), { estado: "recusado", motivo: "mesa_nao_encontrada_ou_inativa" });
  assert.equal(vinculosRetorno.definir(pedido("fone", 1)).estado, "inalterado");
  writeFileSync(c.arquivo + ".lock", "escrita em curso");
  assert.throws(() => vinculosRetorno.definir(pedido("fone", 1, [5])), /repositorio_ocupado/);
  assert.equal(c.ler(), antes);
});

test("RETORNO-VINCULO: o vínculo aparece na ficha do equipamento e da mesa", async (t) => {
  const c = preparar(t);
  c.banco.vinculosRetorno.definir(pedido("fone", 0, [3, 4]));
  const { consultarVinculos } = await import("../../src/aplicacao/casos-de-uso/instalacao/index.js");
  const ficha = (id) => consultarVinculos({ retrato: c.banco.relacoesCadastro, eventoAtual: () => undefined,
    etapas: () => [] }, { tipo: "equipamento", id });
  const secao = async (id, chave) => (await ficha(id)).secoes.find((item) => item.chave === chave).itens
    .map((item) => [item.id, item.atributos.map(({ valor }) => valor)]);
  assert.deepEqual(await secao("fone", "retornoMesa"), [[mesa, ["3, 4"]]]);
  assert.deepEqual((await secao(mesa, "retornosDaMesa")).map(([id]) => id), ["fone"]);
});
