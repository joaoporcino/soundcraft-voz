import test from "node:test";
import assert from "node:assert/strict";
import { criarPlanoAcoes } from "../../../src/harness/criar-plano-acoes.js";
import { executarFilaSimulada } from "../../../src/harness/executar-fila-simulada.js";
import { enviarMuteCanalSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-mute.js";

function criarPlano() {
  return criarPlanoAcoes([
    {
      posicao: 1,
      operacao_id: "soundcraft.mute_canal",
      parametros: { alvo: { tipo: "modelo.canal", id: "canal-1", escopo: "mesa-A" }, mute: true },
      trecho: "silencie o canal 1",
    },
    {
      posicao: 2,
      operacao_id: "soundcraft.mute_canal",
      parametros: { alvo: { tipo: "modelo.canal", id: "canal-2", escopo: "mesa-A" }, mute: true },
      trecho: "silencie o canal 2",
    },
  ]);
}

function criarComposicao({ conexaoPronta = true, autorizar = () => true } = {}) {
  const eventos = [];
  const respostasAdapter = [];
  const numeros = new Map([["canal-1", 1], ["canal-2", 2]]);
  const mixer = {
    master: {
      input(numero) {
        eventos.push(["input", numero]);
        return {
          setMute(mute) {
            eventos.push(["setMute", numero, mute]);
          },
        };
      },
    },
  };
  const autorizarAcao = async (acao) => {
    eventos.push(["autorizar", acao.posicao]);
    return autorizar(acao);
  };
  const despachantes = {
    "soundcraft.mute_canal": async (acao) => {
      eventos.push(["despachar", acao.posicao]);
      const resposta = enviarMuteCanalSoundcraft({
        solicitacaoId: `req-${acao.posicao}`,
        tentativaId: `attempt-${acao.posicao}`,
        alvo: acao.parametros.alvo,
        mute: acao.parametros.mute,
      }, {
        mixer,
        conexaoPronta: () => conexaoPronta,
        resolverCanal: (alvo) => numeros.get(alvo.id),
      });
      respostasAdapter.push(resposta);
      if (resposta.estado === "resultado_desconhecido") return { estado: "resultado_desconhecido" };
      if (resposta.estado === "recusado_antes_emissao") return { estado: "negado" };
      return { estado: "falha" };
    },
  };
  return { eventos, respostasAdapter, autorizarAcao, despachantes };
}

test("resultado desconhecido do adapter interrompe o lote após a primeira ação", async () => {
  const composicao = criarComposicao();
  const resultado = await executarFilaSimulada(criarPlano(), composicao);

  assert.equal(composicao.respostasAdapter.length, 1);
  assert.equal(composicao.respostasAdapter[0].estado, "resultado_desconhecido");
  assert.equal(resultado.estado, "falha");
  assert.equal(resultado.parou_em.erro, "resultado_desconhecido");
  assert.deepEqual(resultado.resultados, [{
    posicao: 1,
    operacao_id: "soundcraft.mute_canal",
    resposta: { estado: "resultado_desconhecido" },
  }]);
  assert.deepEqual(composicao.eventos.filter(([tipo]) => tipo === "setMute"), [["setMute", 1, true]]);
  assert.deepEqual(composicao.eventos.filter(([tipo]) => tipo === "autorizar"), [["autorizar", 1]]);
});

test("recusa antecipada de conexão interrompe fila sem invocar setter", async () => {
  const composicao = criarComposicao({ conexaoPronta: false });
  const resultado = await executarFilaSimulada(criarPlano(), composicao);

  assert.equal(composicao.respostasAdapter.length, 1);
  assert.equal(composicao.respostasAdapter[0].estado, "recusado_antes_emissao");
  assert.equal(resultado.estado, "recusado");
  assert.equal(resultado.parou_em.erro, "negado");
  assert.equal(composicao.eventos.some(([tipo]) => tipo === "setMute"), false);
  assert.deepEqual(composicao.eventos.filter(([tipo]) => tipo === "autorizar"), [["autorizar", 1]]);
});

test("ACL fake negada impede até a chamada do adapter", async () => {
  const composicao = criarComposicao({ autorizar: () => false });
  const resultado = await executarFilaSimulada(criarPlano(), composicao);

  assert.equal(resultado.estado, "recusado");
  assert.equal(composicao.respostasAdapter.length, 0);
  assert.equal(composicao.eventos.some(([tipo]) => tipo === "setMute"), false);
  assert.deepEqual(composicao.eventos.filter(([tipo]) => tipo === "autorizar"), [["autorizar", 1]]);
});
