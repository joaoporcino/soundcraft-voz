import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { preparar } from "../fixtures/voz-cadastro-cli.js";

test("ACL-ADMINISTRADOR-EFETIVO: por voz, o papel indicado como administrador exige a permissão", async (t) => {
  const c = await preparar(t);
  const { banco } = c;
  const sim = () => true;
  banco.pessoas.cadastrarPapel({ id: "cantor", codigo: "can", nome: "Cantor" });
  banco.pessoas.cadastrarPessoa({ id: "maria-souza", nome: "Maria Souza" });
  const { encarnacao, contador } = banco.eventos.consultarEventoComRevisao("ev-voz").revisao;
  banco.etapas.executar("definir_perfil", { evento: "ev-voz", id: "passagem-de-som", papel: "cantor",
    perfil: "administrador", encarnacao, revisao: contador }, sim, { podeAtribuirAdministrador: sim });
  const conceder = (permissao, cadastro) => banco.acesso.conceder({
    papel: "tocador", permissao, contexto: "ev-voz", escopo: { cadastro },
  });
  conceder("gestao_evento_adicionar_participante", "evento");
  const roteiro = ["evento_adicionar_participante",
    { id: "Evento ev-voz", pessoa: "Maria Souza", papel: "Cantor" }, "fim"];
  const opcoes = { pessoa: "musico", frase: "põe a Maria Souza no Evento ev-voz como Cantor" };

  const antes = await readFile(c.documento, "utf8");
  const { resultado } = await c.falar(roteiro, opcoes);
  assert.deepEqual([resultado.estado, resultado.motivo, resultado.permissao],
    ["recusado", "acesso_negado", "atribuir_perfil_administrador"], JSON.stringify(resultado));
  assert.equal(await readFile(c.documento, "utf8"), antes);

  conceder("atribuir_perfil_administrador", "pessoa");
  const permitido = await c.falar(roteiro, opcoes);
  assert.equal(permitido.resultado.estado, "concluido", JSON.stringify(permitido.resultado));
  assert.ok(banco.eventos.consultarEvento("ev-voz").participantes.some(({ pessoa }) => pessoa === "maria-souza"));
});
