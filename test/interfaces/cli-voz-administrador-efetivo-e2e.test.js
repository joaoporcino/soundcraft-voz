import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { CONFIG, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";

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
  for (const permissao of ["ler_evento_nome", "ler_evento_id", "ler_evento_padrao", "ler_pessoa_nome",
    "ler_pessoa_id", "ler_pessoa_ativa", "ler_papel_nome", "ler_papel_id"]) {
    banco.acesso.conceder({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  }
  const roteiro = ["evento_adicionar_participante",
    { id: "Evento ev-voz", pessoa: "Maria Souza", papel: "Cantor" }, "fim"];
  const opcoes = { pessoa: "musico", frase: "põe a Maria Souza no Evento ev-voz como Cantor" };

  const antes = await readFile(c.documento, "utf8");
  const { resultado } = await c.falar(roteiro, opcoes);
  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "confirmacao_ausente"], JSON.stringify(resultado));
  assert.equal(await readFile(c.documento, "utf8"), antes);

  const falarConfirmado = async () => {
    const laco = criarLacoCadastroVoz({ banco, abrirRegistro: async () => () => {},
      limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536 });
    const respostas = [...roteiro];
    const { comando } = await laco.interpretar({ config: CONFIG, pessoa: "musico", texto: opcoes.frase,
      autorizarJev: true, prazoMs: 5000, pedidoId: "perfil" }, {
      obterCredencial: () => "credencial-ficticia",
      fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), respostas.shift())),
    });
    return laco.executar(comando, undefined, undefined, async () => true);
  };
  const negada = await falarConfirmado();
  assert.deepEqual([negada.estado, negada.motivo, negada.permissao],
    ["recusado", "acesso_negado", "atribuir_perfil_administrador"]);
  assert.equal(await readFile(c.documento, "utf8"), antes);

  conceder("atribuir_perfil_administrador", "pessoa");
  const permitido = await falarConfirmado();
  assert.equal(permitido.estado, "concluido", JSON.stringify(permitido));
  assert.ok(banco.eventos.consultarEvento("ev-voz").participantes.some(({ pessoa }) => pessoa === "maria-souza"));
});
