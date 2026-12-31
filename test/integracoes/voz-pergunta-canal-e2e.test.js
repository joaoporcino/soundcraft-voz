import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoVozMesa } from "../../src/composicao/voz-mesa.js";
import { PERMISSOES_ENVIO } from "../../src/dominio/acesso/acl-inicial.js";
import { acao, FIM, LIMITES, operacao, preparar } from "../fixtures/voz-laco-cli.js";

const FONTES = [{ canal: 1, nomes: ["violão"] }, { canal: 3, nomes: ["voz guia"] }, { canal: 5, nomes: ["voz apoio"] }];
const TEXTO = "aumenta cinco na voz";
const ajuste = (canal, direcao = "aumentar") =>
  acao("ajustar_nivel", { canal, destino: "d1", direcao, quantidade: "5" });

/** O músico tem os três canais concedidos, só no próprio retorno (auxiliar 9). */
async function montar(t) {
  const c = await preparar(t, { fontes: FONTES, sobrescritas: {
    "i.2.aux.8.value": 0.5, "i.2.aux.8.mute": 0, "i.4.aux.8.value": 0.5, "i.4.aux.8.mute": 0,
  } });
  const { laco, config, falha, encerrar } = await criarLacoVozMesa({
    arquivo: c.config, banco: c.banco, ambiente: LIMITES, passo: 5,
  });
  assert.equal(falha, undefined);
  t.after(encerrar);
  let pedidos = 0;
  async function interpretar(roteiro, extra) {
    const corpos = [];
    const escolha = await laco.interpretar({
      config, pessoa: "musico", texto: TEXTO, autorizarJev: true, prazoMs: 5000, pedidoId: `p-${pedidos += 1}`,
      conferirOrigem: () => true, ...extra,
    }, {
      obterCredencial: () => "credencial-de-teste",
      fetchImpl: async (_url, { body }) => {
        corpos.push(JSON.parse(body));
        assert.ok(roteiro.length, "chamada além do roteiro");
        return Response.json(roteiro.shift());
      },
    });
    return { escolha, corpos };
  }
  async function perguntar(roteiro = ajuste("indefinido")) {
    const { escolha, corpos } = await interpretar(roteiro, { perguntarAlvo: true });
    assert.equal(escolha.estado, "duvida");
    return { escolha, corpos, alvos: escolha.alvos };
  }
  const escolher = ({ trecho, opcoes }, indice) => ({ alvoEscolhido: { id: opcoes[indice].id, trecho } });
  return { ...c, laco, interpretar, perguntar, escolher };
}

test("VOZ-RESPONDE-DUVIDA: a opção escolhida ajusta só o canal dela na mesa simulada", async (t) => {
  const c = await montar(t);
  const { alvos } = await c.perguntar();
  assert.deepEqual(alvos.opcoes.map(({ rotulo }) => rotulo), ["voz guia", "voz apoio"]);
  assert.deepEqual(await c.escritas(), []);
  const { escolha, corpos } = await c.interpretar([...ajuste("c1"), ...FIM], c.escolher(alvos, 1));
  assert.ok(escolha.comando, JSON.stringify(escolha));
  // O provedor recebe a mesma frase e um subconjunto do que já tinha recebido.
  assert.ok(corpos.every(({ state }) => state.pedido === TEXTO));
  assert.doesNotMatch(JSON.stringify(corpos), /voz guia|violão|canal-\d/);
  assert.equal((await c.laco.executar(escolha.comando)).estado, "aplicado_simulado");
  const escritas = await c.escritas();
  assert.equal(escritas.length, 1);
  assert.match(escritas[0], /^3:::SETD\^i\.4\.aux\.8\.value\^/);
});

test("VOZ-RESPONDE-DUVIDA: a dúvida do intérprete sobre a operação também pergunta, e sem o pedido de pergunta não há opções", async (t) => {
  const c = await montar(t);
  assert.equal((await c.perguntar([operacao("duvida")])).alvos.opcoes.length, 2);
  const { escolha } = await c.interpretar(ajuste("indefinido"));
  assert.deepEqual(escolha, { estado: "duvida", motivo: "alvo_indefinido" });
});

test("VOZ-RESPONDE-DUVIDA: concessão revogada entre a pergunta e a resposta recusa sem provedor nem escrita", async (t) => {
  const c = await montar(t);
  const { alvos } = await c.perguntar();
  for (const permissao of PERMISSOES_ENVIO) {
    c.banco.acesso.revogar({ papel: "tocador", contexto: "ev-voz", permissao,
      escopo: { mesa: c.mesa, canal: "canal-5", saida: "aux-9" } });
  }
  const { escolha, corpos } = await c.interpretar([], c.escolher(alvos, 1));
  assert.deepEqual([escolha.estado, escolha.motivo, escolha.comando], ["recusado", "nada_concedido", undefined]);
  assert.deepEqual(corpos, []);
  assert.deepEqual(await c.escritas(), []);
});

test("VOZ-RESPONDE-DUVIDA: depois da resposta, plano diferente do dito é dúvida e não pergunta de novo", async (t) => {
  const c = await montar(t);
  const { alvos } = await c.perguntar();
  const { escolha } = await c.interpretar([...ajuste("c1", "diminuir"), ...FIM],
    { ...c.escolher(alvos, 0), perguntarAlvo: true });
  assert.deepEqual(escolha, { estado: "duvida", motivo: "pedido_ambiguo" });
  assert.deepEqual(await c.escritas(), []);
});
