import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { alvosDaPessoa } from "../../src/aplicacao/casos-de-uso/acesso/index.js";
import { criarBancoJsonTeste } from "../fixtures/banco-local-json.js";

const mesa = "mesa-topologia";
const NADA = { canais: [], saidas: [] };

function preparar(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "soundcraft-alvos-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const banco = criarBancoJsonTeste(path.join(dir, "banco.json"));
  for (const [id, funcaoAudio] of [["mic", "saida"], ["violao", "saida"], ["coletivo", "saida"],
    ["fone-verde", "entrada"], ["fone-azul", "entrada"], ["caixa", "entrada"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, tipo: "equipamento", nome: id, portas: [{ codigo: "p", nome: "p", funcaoAudio }] });
  }
  for (const id of ["ana", "bia"]) banco.pessoas.cadastrarPessoa({ id, nome: id });
  // O que a pessoa pode usar pelo cadastro não conta como uso.
  banco.pessoas.associarOpcaoEquipamento("ana", "fone-azul");
  banco.eventos.criarEvento({ id: "culto", nome: "Culto", participantes: [
    { id: "p-ana", evento: "culto", pessoa: "ana", papeis: [] },
  ] });
  const usar = (equipamento, participante = "p-ana") => banco.eventos.adicionarUsoEquipamento("culto",
    { id: `u-${equipamento}`, equipamento, ...(participante ? { participante } : {}) });
  let revisao = 0;
  const entrada = (equipamento, valores) => {
    ({ revisao } = banco.vinculosEntrada.definir({ mesa, equipamento, porta: "p", ...valores, revisao }));
  };
  const retorno = (equipamento, ...auxiliares) => {
    ({ revisao } = banco.vinculosRetorno.definir({ mesa, equipamento, auxiliares, revisao }));
  };
  entrada("mic", { canal: 12 });
  entrada("violao", { canal: 2 });
  entrada("coletivo", { canal: 9 });
  retorno("fone-verde", 3);
  retorno("fone-azul", 7, 8);
  retorno("caixa", 3);
  return { banco, usar, entrada, alvos: (pessoa = "ana", evento = "culto") => alvosDaPessoa(banco, { evento, pessoa }) };
}
const canais = (...numeros) => numeros.map((numero) => ({ mesa, canal: `canal-${numero}` }));
const saidas = (...numeros) => numeros.map((numero) => ({ mesa, saida: `aux-${numero}` }));

test("ACL-ALVOS-DA-PESSOA: trocar o fone da pessoa muda o retorno, sem repetição e em ordem", (t) => {
  const c = preparar(t);
  assert.deepEqual(c.alvos(), NADA);
  c.usar("mic");
  c.usar("violao");
  c.usar("fone-verde");
  c.usar("caixa");
  c.usar("coletivo", null);
  assert.deepEqual(c.alvos(), { canais: canais(2, 12), saidas: saidas(3) });
  c.banco.eventos.removerUsoEquipamento("culto", "u-fone-verde");
  c.banco.eventos.removerUsoEquipamento("culto", "u-caixa");
  c.usar("fone-azul");
  assert.deepEqual(c.alvos(), { canais: canais(2, 12), saidas: saidas(7, 8) });
});

test("ACL-ALVOS-DA-PESSOA: o canal é o do patch confirmado e o divergente não entra", (t) => {
  const c = preparar(t);
  c.usar("mic");
  c.usar("violao");
  c.entrada("mic", { entrada: 5 });
  c.banco.conexaoMesa.salvar({ mesa, endereco: "127.0.0.1", adapter: "fork-fixado", revisao: 0 });
  c.banco.patchMesa.salvar({ mesa, revisao: 0, revisaoConexao: 1, rotas: [{ tipo: "entrada", destino: 4, origem: 5 }] });
  // Com patch, o violão sem entrada declarada não tem canal; o microfone usa o do patch.
  assert.deepEqual(c.alvos().canais, canais(4));
  c.entrada("mic", { entrada: 5, canal: 12 });
  assert.deepEqual(c.alvos().canais, []);
});

test("ACL-ALVOS-DA-PESSOA: pessoa ou equipamento inativo, fora do evento e sem vínculo não têm alvo", (t) => {
  const c = preparar(t);
  c.usar("mic");
  c.usar("fone-verde");
  assert.deepEqual(c.alvos("bia"), NADA);
  assert.deepEqual(c.alvos("ana", "outro-evento"), NADA);
  c.banco.equipamentos.inativarEquipamento("fone-verde");
  assert.deepEqual(c.alvos(), { canais: canais(12), saidas: [] });
  c.banco.pessoas.inativarPessoa("ana");
  assert.deepEqual(c.alvos(), NADA);
});

test("ACL-ALVOS-DA-PESSOA: falha de leitura lança", (t) => {
  const c = preparar(t);
  const falha = () => { throw new Error("leitura"); };
  assert.throws(() => alvosDaPessoa({ pessoas: { estaAtiva: falha } }, { evento: "culto", pessoa: "ana" }), /leitura/);
  c.usar("fone-verde");
  assert.throws(() => alvosDaPessoa({ ...c.banco, relacoesCadastro: undefined, vinculosRetorno: { consultar: falha } },
    { evento: "culto", pessoa: "ana" }), /leitura/);
});
