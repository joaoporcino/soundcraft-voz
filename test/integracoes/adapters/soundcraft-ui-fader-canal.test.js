import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-connection";
import { enviarNivelAbsolutoCanalSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-fader-canal.js";

function criarSolicitacao(overrides = {}) {
  return {
    solicitacaoId: "req-1",
    tentativaId: "attempt-1",
    alvo: { tipo: "modelo.canal", mesa: "mesa-A", canal: "canal-17" },
    valor: 0.4,
    ...overrides,
  };
}

function criarDependencias({ pronto = true, prontoNaLeitura = () => pronto, numero = 17, suportado = true, falharSet = false } = {}) {
  const chamadas = [];
  let leiturasConexao = 0;
  return {
    chamadas,
    dependencias: {
      mixer: {
        master: {
          input(indice) {
            chamadas.push(["input", indice]);
            return {
              setFaderLevel(valor) {
                chamadas.push(["setFaderLevel", valor]);
                if (falharSet) throw new Error("falha simulada");
              },
            };
          },
        },
      },
      resolverCanal(alvo) {
        chamadas.push(["resolverCanal", alvo.canal]);
        return numero;
      },
      nivelCanalSuportado(alvo) {
        chamadas.push(["capacidade", alvo.mesa, alvo.canal]);
        return suportado;
      },
      conexaoPronta() {
        leiturasConexao += 1;
        chamadas.push(["conexao", leiturasConexao]);
        return prontoNaLeitura(leiturasConexao);
      },
    },
  };
}

test("mapeia nível linear absoluto para master.input(n).setFaderLevel sem declarar envio confirmado", () => {
  const { dependencias, chamadas } = criarDependencias();
  const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.deepEqual(chamadas, [
    ["conexao", 1], ["resolverCanal", "canal-17"], ["conexao", 2],
    ["capacidade", "mesa-A", "canal-17"], ["conexao", 3], ["input", 17],
    ["conexao", 4], ["setFaderLevel", 0.4],
  ]);
  assert.deepEqual(resposta, {
    estado: "resultado_desconhecido",
    solicitacaoId: "req-1",
    tentativaId: "attempt-1",
    erro: "sem_confirmacao_da_biblioteca",
  });
});

test("aceita extremos inclusivos sem conversão de unidade", () => {
  for (const valor of [0, 1]) {
    const { dependencias, chamadas } = criarDependencias();
    assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao({ valor }), dependencias).estado, "resultado_desconhecido");
    assert.deepEqual(chamadas.at(-1), ["setFaderLevel", valor]);
  }
});

test("recusa entrada inválida e campos extras antes de chamar dependências", () => {
  for (const valor of [-0.001, 1.001, Number.NaN, Number.POSITIVE_INFINITY, "0.4", { valor: 0.4 }]) {
    const { dependencias, chamadas } = criarDependencias();
    assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao({ valor }), dependencias).estado, "recusado_antes_emissao");
    assert.equal(chamadas.length, 0);
  }
  const { dependencias, chamadas } = criarDependencias();
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao({ extra: true }), dependencias).estado, "recusado_antes_emissao");
  assert.equal(chamadas.length, 0);
});

test("exige resolução positiva e não escolhe índice por conta própria", () => {
  const { dependencias, chamadas } = criarDependencias({ numero: null });
  const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "canal_nao_resolvido");
  assert.equal(chamadas.some(([nome]) => nome === "input"), false);
});

test("suporte falso, desconhecido ou assíncrono não invoca a fachada", () => {
  const { dependencias, chamadas } = criarDependencias({ suportado: false });
  const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "capacidade_nao_confirmada");
  assert.equal(chamadas.some(([nome]) => nome === "input"), false);

  dependencias.nivelCanalSuportado = () => Promise.resolve(true);
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), dependencias).estado, "recusado_antes_emissao");
  assert.equal(chamadas.some(([nome]) => nome === "input"), false);
});

test("recusa conexão indisponível e revalida antes de controle e setter", () => {
  const offline = criarDependencias({ pronto: false });
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), offline.dependencias).erro, "conexao_nao_pronta");
  assert.deepEqual(offline.chamadas, [["conexao", 1]]);

  for (const quedaNaLeitura of [2, 3, 4]) {
    const cenario = criarDependencias({ prontoNaLeitura: leitura => leitura !== quedaNaLeitura });
    const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), cenario.dependencias);
    assert.equal(resposta.estado, "recusado_antes_emissao");
    assert.equal(resposta.erro, "conexao_nao_pronta");
    assert.equal(cenario.chamadas.some(([nome]) => nome === "setFaderLevel"), false);
  }
});

test("falha do resolver, capacidade ou mapeamento fica antes da emissão", () => {
  const falhaResolver = criarDependencias();
  falhaResolver.dependencias.resolverCanal = () => { throw new Error("falha"); };
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), falhaResolver.dependencias).estado, "falha_antes_emissao");

  const falhaCapacidade = criarDependencias();
  falhaCapacidade.dependencias.nivelCanalSuportado = () => { throw new Error("falha"); };
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), falhaCapacidade.dependencias).estado, "falha_antes_emissao");

  const semMetodo = criarDependencias();
  semMetodo.dependencias.mixer.master = {};
  const semMapeamento = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), semMetodo.dependencias);
  assert.equal(semMapeamento.estado, "recusado_antes_emissao");
  assert.equal(semMapeamento.erro, "mapeamento_indisponivel");
});

test("exceção do setter permanece como resultado desconhecido", () => {
  const { dependencias } = criarDependencias({ falharSet: true });
  const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.equal(resposta.erro, "falha_apos_invocacao");
});

test("captura alvo, IDs e valor antes dos callbacks e isola cópias entre callbacks", () => {
  const solicitacao = criarSolicitacao();
  const { dependencias, chamadas } = criarDependencias();
  dependencias.resolverCanal = alvo => {
    alvo.canal = "alterado-pelo-resolver";
    solicitacao.alvo.canal = "alterado-na-origem";
    solicitacao.valor = 0.99;
    solicitacao.solicitacaoId = "id-alterado";
    return 17;
  };
  dependencias.nivelCanalSuportado = alvo => {
    assert.deepEqual(alvo, { tipo: "modelo.canal", mesa: "mesa-A", canal: "canal-17" });
    alvo.mesa = "alterada-pela-capacidade";
    return true;
  };
  const resposta = enviarNivelAbsolutoCanalSoundcraft(solicitacao, dependencias);
  assert.equal(resposta.solicitacaoId, "req-1");
  assert.equal(resposta.tentativaId, "attempt-1");
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.deepEqual(chamadas.filter(([nome]) => ["input", "setFaderLevel"].includes(nome)), [
    ["input", 17], ["setFaderLevel", 0.4],
  ]);
});

test("recusa getters na solicitação, dependências e fachada sem avaliá-los", () => {
  let gettersLidos = 0;
  const solicitacao = criarSolicitacao();
  Object.defineProperty(solicitacao, "valor", { enumerable: true, get() { gettersLidos += 1; return 0.5; } });
  const cenario = criarDependencias();
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(solicitacao, cenario.dependencias).estado, "recusado_antes_emissao");
  assert.equal(gettersLidos, 0);
  assert.equal(cenario.chamadas.length, 0);

  const getterMixer = criarDependencias();
  Object.defineProperty(getterMixer.dependencias, "mixer", { enumerable: true, get() { gettersLidos += 1; return {}; } });
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), getterMixer.dependencias).estado, "recusado_antes_emissao");
  assert.equal(gettersLidos, 0);

  const getterFachada = criarDependencias();
  Object.defineProperty(getterFachada.dependencias.mixer.master, "input", { enumerable: true, get() { gettersLidos += 1; return () => ({}); } });
  const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), getterFachada.dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "mapeamento_indisponivel");
  assert.equal(gettersLidos, 0);
});

test("aceita métodos herdados em protótipos preservando o receptor da fachada", () => {
  const chamadas = [];
  class Mixer {
    constructor() { this.master = new Master(); }
  }
  class Master {
    input(numero) {
      chamadas.push(["input", numero, this instanceof Master]);
      return new Canal();
    }
  }
  class Canal {
    setFaderLevel(valor) { chamadas.push(["fader", valor, this instanceof Canal]); }
  }
  const deps = criarDependencias().dependencias;
  deps.mixer = new Mixer();
  assert.equal(enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), deps).estado, "resultado_desconhecido");
  assert.deepEqual(chamadas, [["input", 17, true], ["fader", 0.4, true]]);

  Object.defineProperty(Master.prototype, "input", { configurable: true, get() { throw new Error("getter não deve executar"); } });
  const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), deps);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "mapeamento_indisponivel");
});

test("SoundcraftUI 7.0.3 mapeia fader principal com WebSocket falso sem rede", { timeout: 8000 }, async () => {
  class WebSocketFalso {
    static sockets = [];
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.framesEnviados = [];
      WebSocketFalso.sockets.push(this);
    }
    send(frame) { this.framesEnviados.push(frame); }
    abrir() { this.readyState = 1; this.onopen?.({}); }
    close(code = 1000, reason = "") {
      if (this.readyState >= 2) return;
      this.readyState = 2;
      queueMicrotask(() => { this.readyState = 3; this.onclose?.({ wasClean: true, code, reason }); });
    }
  }

  WebSocketFalso.sockets = [];
  const ui = new SoundcraftUI({ targetIP: "127.0.0.1:FAKE", webSocketCtor: WebSocketFalso });
  try {
    const conexao = ui.conn.connect();
    const socket = WebSocketFalso.sockets[0];
    assert.equal(socket.url, "ws://127.0.0.1:FAKE");
    socket.abrir();
    await conexao;

    const resposta = enviarNivelAbsolutoCanalSoundcraft(criarSolicitacao(), {
      mixer: ui,
      resolverCanal: () => 17,
      nivelCanalSuportado: () => true,
      conexaoPronta: () => true,
    });
    assert.equal(resposta.estado, "resultado_desconhecido");
    assert.equal(resposta.erro, "sem_confirmacao_da_biblioteca");
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.mix^0.4"));
  } finally {
    const encerramento = ui.conn.disconnect();
    WebSocketFalso.sockets[0]?.close();
    await Promise.race([encerramento, new Promise(resolve => setTimeout(resolve, 1000))]);
    WebSocketFalso.sockets = [];
  }
});
