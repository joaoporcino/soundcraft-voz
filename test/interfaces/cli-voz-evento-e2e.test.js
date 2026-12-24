import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { consultar, preparar } from "../fixtures/voz-cadastro-cli.js";

const SELECIONAR = (nome) => ["evento_selecionar", { id: nome }, "fim"];
const ENCERRAR = (dados = {}) => ["evento_encerrar", dados, "fim"];

/** Além do evento atual do preparo: dois cultos com operador de mesa e um ensaio sem ninguém no comando. */
async function preparado(t) {
  const c = await preparar(t);
  const criar = (id, nome, papeis) => {
    semearPerfisIniciais({ banco: c.banco, contexto: id, envios: [], canais: [] });
    c.banco.eventos.criarEvento({ id, nome, participantes: [
      { id: `${id}-operador`, evento: id, pessoa: "operador", papeis },
    ] });
  };
  criar("culto-domingo", "Culto de domingo", ["administrador"]);
  criar("culto-quarta", "Culto de quarta", ["administrador"]);
  criar("ensaio", "Ensaio geral", ["tocador"]);
  descartarTrocasPreparo(c.banco);
  const atual = async () => (await consultar(c.documento, ["evento", "atual"]));
  const documento = () => readFile(c.documento, "utf8").then(JSON.parse)
    .then(({ cadastros, selecaoEvento, ocorrencias }) => ({ cadastros, selecaoEvento, ocorrencias }));
  return { ...c, atual, documento };
}

const acoes = (resultado) => resultado.acoes.map(({ operacao, resultado: desfecho, motivo, referencias }) =>
  [operacao, desfecho, motivo, referencias]);

test("VOZ-CADASTROS C6: selecionar pelo nome vira o evento atual e passa a valer o perfil dele", async (t) => {
  const c = await preparado(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  // Sem evento, qualquer microfone seleciona: quem fala é o músico.
  const { codigo, resultado } = await c.falar(SELECIONAR("culto de domingo"),
    { frase: "agora é o culto de domingo", pessoa: "musico" });

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(acoes(resultado), [["evento_selecionar", "concluido", undefined, { id: "culto-domingo" }]]);
  assert.equal((await c.atual()).evento.id, "culto-domingo");

  // No evento selecionado o músico não tem papel: nada é oferecido nem gravado.
  const depois = await c.falar(ENCERRAR(), { frase: "encerra o evento", pessoa: "musico" });
  assert.deepEqual([depois.resultado.motivo, depois.corpos.length], ["nada_concedido", 0]);
  assert.equal((await c.atual()).evento.id, "culto-domingo");
});

test("VOZ-CADASTROS C6: seleção ambígua, sem pedido explícito, negada, sem ACL ou sem operador não grava", async (t) => {
  const c = await preparado(t);
  const antes = await c.documento();
  for (const [roteiro, opcoes, esperado] of [
    [SELECIONAR("culto de"), { frase: "seleciona o culto de" }, ["duvida", "duvida"]],
    [SELECIONAR("culto de domingo"), { frase: "o culto de domingo foi bom" }, ["duvida", "pedido_sem_verbo_explicito"]],
    [[], { frase: "não seleciona o culto de domingo" }, ["duvida", "negacao_na_frase"]],
    [SELECIONAR("culto de domingo"), { frase: "seleciona o culto de domingo às 9" }, ["duvida", "numero_nao_usado"]],
    [SELECIONAR("Ensaio geral"), { frase: "seleciona o Ensaio geral" }, ["recusado", "evento_sem_operador"]],
    [[], { frase: "seleciona o culto de domingo", pessoa: "musico" }, ["recusado", "nada_concedido"]],
  ]) {
    const { codigo, resultado } = await c.falar(roteiro, opcoes);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, ...esperado], opcoes.frase);
  }
  assert.deepEqual(await c.documento(), antes);
});

test("VOZ-CADASTROS C6: encerrar o evento atual volta ao padrão, com o ID exato", async (t) => {
  const c = await preparado(t);
  const antes = await c.documento();
  for (const [roteiro, opcoes, esperado] of [
    [ENCERRAR({ evento: "culto de domingo" }), { frase: "encerra o culto de domingo" },
      ["recusado", "evento_nao_e_o_atual"]],
    [ENCERRAR({ evento: "culto de" }), { frase: "encerra o culto de" }, ["duvida", "duvida"]],
    [ENCERRAR(), { frase: "o evento acabou não" }, ["duvida", "negacao_na_frase"]],
    [[], { frase: "encerra o evento", pessoa: "musico" }, ["recusado", "nada_concedido"]],
  ]) {
    const { resultado } = await c.falar(roteiro, opcoes);
    assert.deepEqual([resultado.estado, resultado.motivo], esperado, opcoes.frase);
  }
  assert.deepEqual(await c.documento(), antes);

  const { codigo, resultado } = await c.falar(ENCERRAR(), { frase: "encerra o evento atual" });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(acoes(resultado), [["evento_encerrar", "concluido", undefined, { evento: "ev-voz" }]]);
  assert.equal((await c.atual()).origem, "padrao");

  const semEvento = await c.falar(ENCERRAR(), { frase: "encerra o evento atual" });
  assert.deepEqual([semEvento.resultado.estado, semEvento.resultado.motivo], ["recusado", "sem_evento_atual"]);
});
