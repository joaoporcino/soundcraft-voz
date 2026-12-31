import assert from "node:assert/strict";
import test from "node:test";
import { preparar } from "../fixtures/voz-cadastro-cli.js";

test("VOZ-CONTINUACAO: recusa sem efeito não impede ação independente, mas bloqueia dependente", async (t) => {
  const c = await preparar(t);
  c.banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  const roteiro = ["pessoa_cadastrar", { nome: "Maria Souza" }, "equipe_criar", { nome: "Coral" },
    "equipe_adicionar_integrante", { id: { chave: "a2" }, pessoa: { chave: "a1" } }, "fim"];
  const { resultado } = await c.falar(roteiro, { frase: "cadastra Maria Souza, cria a equipe Coral e inclui Maria Souza nela" });
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(resultado.acoes.map(({ posicao, operacao, resultado: estado }) => [posicao, operacao, estado]), [
    [1, "pessoa_cadastrar", "recusado"], [2, "equipe_criar", "concluido"],
  ]);
  assert.deepEqual(resultado.pendentes, [{ posicao: 3, operacao: "equipe_adicionar_integrante", motivo: "dependencia_nao_concluida" }]);
  assert.equal(c.banco.pessoas.consultarPessoa("maria-souza").nome, "Maria Souza");
  assert.deepEqual(c.banco.equipes.consultarEquipe("coral").integrantes, []);
  const [registro] = await c.linhas();
  assert.deepEqual(registro.acoes.map(({ posicao, resultado: estado }) => [posicao, estado]), [[1, "recusado"], [2, "concluido"]]);
});
