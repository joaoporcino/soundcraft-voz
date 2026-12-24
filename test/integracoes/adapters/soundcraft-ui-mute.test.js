import test from "node:test";
import assert from "node:assert/strict";
import { enviarMuteCanalSoundcraft, enviarMuteEnvioSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-mute.js";

function criarSolicitacao(overrides = {}) {
  return {
    solicitacaoId: "req-1",
    tentativaId: "attempt-1",
    alvo: { tipo: "modelo.canal", id: "canal-17", escopo: "mesa-A" },
    mute: true,
    ...overrides,
  };
}

function criarDependencias({ pronto = true, prontoNaLeitura = () => pronto, numero = 17, falharSetMute = false } = {}) {
  const chamadas = [];
  let leiturasConexao = 0;
  const dependencias = {
    mixer: {
      master: {
        input(indice) {
          chamadas.push(["input", indice]);
          return {
            setMute(mute) {
              chamadas.push(["setMute", mute]);
              if (falharSetMute) throw new Error("falha simulada");
            },
          };
        },
      },
    },
    resolverCanal(alvo) {
      chamadas.push(["resolver", alvo.id]);
      return numero;
    },
    conexaoPronta() {
      leiturasConexao += 1;
      chamadas.push(["conexao", leiturasConexao]);
      return prontoNaLeitura(leiturasConexao);
    },
  };
  return { dependencias, chamadas };
}

test("mapeia mute explícito para master.input(n).setMute e não declara envio confirmado", () => {
  const { dependencias, chamadas } = criarDependencias();
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.deepEqual(chamadas, [
    ["conexao", 1],
    ["resolver", "canal-17"],
    ["conexao", 2],
    ["input", 17],
    ["conexao", 3],
    ["setMute", true],
  ]);
  assert.deepEqual(resposta, {
    estado: "resultado_desconhecido",
    solicitacaoId: "req-1",
    tentativaId: "attempt-1",
    erro: "sem_confirmacao_da_biblioteca",
  });
});

test("aceita desmute booleano explícito sem usar toggle", () => {
  const { dependencias, chamadas } = criarDependencias();
  enviarMuteCanalSoundcraft(criarSolicitacao({ mute: false }), dependencias);
  assert.deepEqual(chamadas.at(-1), ["setMute", false]);
});

test("recusa entrada inválida sem chamar resolver ou facade", () => {
  const { dependencias, chamadas } = criarDependencias();
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao({ mute: "toggle" }), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(chamadas.length, 0);
});

test("recusa canal sem resolução positiva e não seleciona índice por conta própria", () => {
  const { dependencias, chamadas } = criarDependencias({ numero: null });
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "canal_nao_resolvido");
  assert.deepEqual(chamadas.slice(0, 2), [["conexao", 1], ["resolver", "canal-17"]]);
  assert.equal(chamadas.some(([nome]) => nome === "input"), false);
});

test("não chama biblioteca quando conexão está indisponível", () => {
  const { dependencias, chamadas } = criarDependencias({ pronto: false });
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "conexao_nao_pronta");
  assert.deepEqual(chamadas, [["conexao", 1]]);
});

test("revalida após resolver e não obtém controle se conexão caiu", () => {
  const { dependencias, chamadas } = criarDependencias({ prontoNaLeitura: leitura => leitura !== 2 });
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "conexao_nao_pronta");
  assert.deepEqual(chamadas, [["conexao", 1], ["resolver", "canal-17"], ["conexao", 2]]);
});

test("revalida antes do setter e não invoca biblioteca se conexão caiu após obter controle", () => {
  const { dependencias, chamadas } = criarDependencias({ prontoNaLeitura: leitura => leitura !== 3 });
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "conexao_nao_pronta");
  assert.deepEqual(chamadas, [
    ["conexao", 1], ["resolver", "canal-17"], ["conexao", 2], ["input", 17], ["conexao", 3],
  ]);
  assert.equal(chamadas.some(([nome]) => nome === "setMute"), false);
});

test("setter ausente é recusado antes da invocação", () => {
  const { dependencias } = criarDependencias();
  dependencias.mixer.master.input = () => ({});
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "mapeamento_indisponivel");
});

test("exceção do setter fica como resultado desconhecido", () => {
  const { dependencias } = criarDependencias({ falharSetMute: true });
  const resposta = enviarMuteCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.equal(resposta.erro, "falha_apos_invocacao");
});

test("mute de envio só chama o setter com conexão, escopo e capacidade confirmados", () => {
  const chamadas = [];
  const mixer = { aux: (aux) => ({ input: (canal) => ({ setMute: (mute) => chamadas.push([aux, canal, mute]) }) }) };
  const solicitacao = {
    solicitacaoId: "s", tentativaId: "t", mute: true,
    alvo: { tipo: "modelo.envio", mesa: "mesa-1", canal: "canal-3", saida: "aux-2" },
  };
  const dependencias = {
    mixer, resolverCanal: () => 3, resolverAux: () => 2, muteEnvioSuportado: () => true,
    escopoCompleto: () => true, conexaoPronta: () => true,
  };
  for (const [nome, erro] of [["conexaoPronta", "conexao_nao_pronta"], ["escopoCompleto", "escopo_nao_confirmado"],
    ["muteEnvioSuportado", "capacidade_nao_confirmada"]]) {
    const recusado = enviarMuteEnvioSoundcraft(solicitacao, { ...dependencias, [nome]: () => false });
    assert.deepEqual([recusado.estado, recusado.erro], ["recusado_antes_emissao", erro]);
  }
  assert.equal(enviarMuteEnvioSoundcraft({ ...solicitacao, mute: 1 }, dependencias).erro, "solicitacao_invalida");
  assert.deepEqual(chamadas, []);
  assert.equal(enviarMuteEnvioSoundcraft(solicitacao, dependencias).estado, "resultado_desconhecido");
  assert.deepEqual(chamadas, [[2, 3, true]]);
});
