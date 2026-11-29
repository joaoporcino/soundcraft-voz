import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-connection";
import { enviarNivelAbsolutoEnvioSoundcraft } from "../../../src/integracoes/adapters/soundcraft-ui-fader-envio.js";

function criarSolicitacao(overrides = {}) {
  return {
    solicitacaoId: "req-1",
    tentativaId: "attempt-1",
    alvo: { tipo: "modelo.envio", mesa: "mesa-A", canal: "canal-17", saida: "aux-03" },
    valor: 0.02,
    ...overrides,
  };
}

function criarDependencias({ pronto = true, prontoNaLeitura = () => pronto, numeroCanal = 17, numeroAux = 3, suportado = true, falharSet = false, escopo = true } = {}) {
  const chamadas = [];
  let leiturasConexao = 0;
  return {
    chamadas,
    dependencias: {
      mixer: {
        aux(indiceAux) {
          chamadas.push(["aux", indiceAux]);
          return {
            input(indiceCanal) {
              chamadas.push(["input", indiceCanal]);
              return {
                setFaderLevel(valor) {
                  chamadas.push(["setFaderLevel", valor]);
                  if (falharSet) throw new Error("falha simulada");
                },
              };
            },
          };
        },
      },
      resolverCanal(alvo) {
        chamadas.push(["resolverCanal", alvo.canal]);
        return numeroCanal;
      },
      resolverAux(alvo) {
        chamadas.push(["resolverAux", alvo.saida]);
        return numeroAux;
      },
      nivelEnvioSuportado(alvo) {
        chamadas.push(["capacidade", alvo.canal, alvo.saida]);
        return suportado;
      },
      escopoCompleto(contexto) {
        chamadas.push(["escopo", contexto.alvo.canal, contexto.alvo.saida, contexto.numeroCanal, contexto.numeroAux, contexto.valor]);
        return escopo;
      },
      conexaoPronta() {
        leiturasConexao += 1;
        chamadas.push(["conexao", leiturasConexao]);
        return prontoNaLeitura(leiturasConexao);
      },
    },
  };
}

test("mapeia nível linear absoluto para aux(n).input(n).setFaderLevel e mantém resultado desconhecido", () => {
  const { dependencias, chamadas } = criarDependencias();
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.deepEqual(chamadas, [
    ["conexao", 1], ["resolverCanal", "canal-17"], ["resolverAux", "aux-03"],
    ["escopo", "canal-17", "aux-03", 17, 3, 0.02], ["conexao", 2],
    ["capacidade", "canal-17", "aux-03"], ["escopo", "canal-17", "aux-03", 17, 3, 0.02],
    ["conexao", 3], ["aux", 3], ["input", 17], ["conexao", 4],
    ["escopo", "canal-17", "aux-03", 17, 3, 0.02],
    ["capacidade", "canal-17", "aux-03"], ["conexao", 5], ["setFaderLevel", 0.02],
  ]);
  assert.deepEqual(resposta, {
    estado: "resultado_desconhecido",
    solicitacaoId: "req-1",
    tentativaId: "attempt-1",
    erro: "sem_confirmacao_da_biblioteca",
  });
});

test("aceita limites inclusivos sem conversão de unidade", () => {
  for (const valor of [0, 1]) {
    const { dependencias, chamadas } = criarDependencias();
    const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao({ valor }), dependencias);
    assert.equal(resposta.estado, "resultado_desconhecido");
    assert.deepEqual(chamadas.at(-1), ["setFaderLevel", valor]);
  }
});

test("recusa faixa, escala ou estrutura inválida sem chamar dependências", () => {
  for (const valor of [-0.001, 1.001, Number.NaN, Number.POSITIVE_INFINITY, "0.2", { valor: 0.2 }]) {
    const { dependencias, chamadas } = criarDependencias();
    const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao({ valor }), dependencias);
    assert.equal(resposta.estado, "recusado_antes_emissao");
    assert.equal(chamadas.length, 0);
  }
  const { dependencias, chamadas } = criarDependencias();
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao({ inesperado: true }), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(chamadas.length, 0);
});

test("exige resolução explícita de canal e AUX e não escolhe índices por conta própria", () => {
  for (const [opcoes, erro] of [
    [{ numeroCanal: null }, "canal_nao_resolvido"],
    [{ numeroAux: null }, "aux_nao_resolvido"],
  ]) {
    const { dependencias, chamadas } = criarDependencias(opcoes);
    const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), dependencias);
    assert.equal(resposta.estado, "recusado_antes_emissao");
    assert.equal(resposta.erro, erro);
    assert.equal(chamadas.some(([nome]) => nome === "aux"), false);
  }
});

test("recusa capacidade desconhecida/falsa e não invoca a fachada", () => {
  const { dependencias, chamadas } = criarDependencias({ suportado: false });
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "capacidade_nao_confirmada");
  assert.equal(chamadas.some(([nome]) => nome === "aux"), false);
  dependencias.nivelEnvioSuportado = () => Promise.resolve(true);
  assert.equal(enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), dependencias).estado, "recusado_antes_emissao");
});

test("recusa escopo desconhecido, assíncrono, com exceção ou revogado antes do setter", () => {
  for (const escopo of [false, Promise.resolve(true)]) {
    const c = criarDependencias({ escopo });
    const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), c.dependencias);
    assert.equal(resposta.erro, "escopo_nao_confirmado");
    assert.equal(c.chamadas.some(([nome]) => nome === "aux"), false);
  }
  const excecao = criarDependencias();
  excecao.dependencias.escopoCompleto = () => { throw new Error("escopo indisponível"); };
  assert.equal(enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), excecao.dependencias).erro, "escopo_nao_confirmado");

  let consultas = 0;
  const revogado = criarDependencias();
  revogado.dependencias.escopoCompleto = contexto => {
    consultas += 1;
    return consultas < 3;
  };
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), revogado.dependencias);
  assert.equal(resposta.erro, "escopo_nao_confirmado");
  assert.equal(revogado.chamadas.some(([nome]) => nome === "setFaderLevel"), false);
});

test("não invoca quando conexão não está pronta ou cai antes da tentativa", () => {
  const offline = criarDependencias({ pronto: false });
  assert.equal(enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), offline.dependencias).erro, "conexao_nao_pronta");
  assert.deepEqual(offline.chamadas, [["conexao", 1]]);

  const caiAntes = criarDependencias({ prontoNaLeitura: leitura => leitura !== 4 });
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), caiAntes.dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "conexao_nao_pronta");
  assert.equal(caiAntes.chamadas.some(([nome]) => nome === "setFaderLevel"), false);
});

test("falha do resolver e ausência de mapeamento não são enviadas", () => {
  const base = criarDependencias();
  base.dependencias.resolverAux = () => { throw new Error("falha"); };
  const falhaResolucao = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), base.dependencias);
  assert.equal(falhaResolucao.estado, "falha_antes_emissao");

  const semMetodo = criarDependencias();
  semMetodo.dependencias.mixer.aux = () => ({ input: () => ({}) });
  const semMapeamento = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), semMetodo.dependencias);
  assert.equal(semMapeamento.estado, "recusado_antes_emissao");
  assert.equal(semMapeamento.erro, "mapeamento_indisponivel");
});

test("exceção depois de invocar setFaderLevel produz resultado desconhecido", () => {
  const { dependencias } = criarDependencias({ falharSet: true });
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.equal(resposta.erro, "falha_apos_invocacao");
});

test("isola alvo por callback e captura valor e identificadores antes de callbacks mutáveis", () => {
  const solicitacao = criarSolicitacao();
  const { dependencias, chamadas } = criarDependencias();
  dependencias.resolverCanal = alvo => {
    alvo.canal = "canal-alterado-no-resolver";
    solicitacao.alvo.canal = "canal-alterado-na-origem";
    solicitacao.valor = 0.99;
    solicitacao.solicitacaoId = "id-alterado";
    return 17;
  };
  dependencias.resolverAux = alvo => {
    assert.equal(alvo.canal, "canal-17");
    alvo.saida = "aux-alterado-no-resolver";
    return 3;
  };
  dependencias.nivelEnvioSuportado = alvo => {
    assert.equal(alvo.canal, "canal-17");
    assert.equal(alvo.saida, "aux-03");
    alvo.mesa = "mesa-alterada-na-capacidade";
    return true;
  };

  const resposta = enviarNivelAbsolutoEnvioSoundcraft(solicitacao, dependencias);
  assert.equal(resposta.solicitacaoId, "req-1");
  assert.equal(resposta.tentativaId, "attempt-1");
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.deepEqual(chamadas.filter(([nome]) => ["aux", "input", "setFaderLevel"].includes(nome)), [
    ["aux", 3], ["input", 17], ["setFaderLevel", 0.02],
  ]);
});

test("recusa getters e chaves inesperadas sem avaliá-los", () => {
  let gettersLidos = 0;
  const solicitacaoComGetter = criarSolicitacao();
  Object.defineProperty(solicitacaoComGetter, "valor", {
    enumerable: true,
    get() { gettersLidos += 1; return 0.5; },
  });
  const dependencias = criarDependencias();
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(solicitacaoComGetter, dependencias.dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(gettersLidos, 0);
  assert.equal(dependencias.chamadas.length, 0);

  const solicitacaoComExtra = criarSolicitacao();
  Object.defineProperty(solicitacaoComExtra, "extra", { enumerable: true, value: undefined });
  assert.equal(enviarNivelAbsolutoEnvioSoundcraft(solicitacaoComExtra, dependencias.dependencias).estado, "recusado_antes_emissao");
});

test("aceita métodos herdados de protótipo sem avaliar getters da fachada", () => {
  const calls = [];
  class Fachada {
    aux(numeroAux) {
      calls.push(["aux", numeroAux, this instanceof Fachada]);
      return new Barramento();
    }
    get input() {
      throw new Error("getter não pode ser executado");
    }
  }
  class Barramento {
    input(numeroCanal) {
      calls.push(["input", numeroCanal, this instanceof Barramento]);
      return new Envio();
    }
  }
  class Envio {
    setFaderLevel(nivel) {
      calls.push(["fader", nivel, this instanceof Envio]);
    }
  }
  const deps = criarDependencias().dependencias;
  deps.mixer = new Fachada();
  const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), deps);
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.deepEqual(calls, [["aux", 3, true], ["input", 17, true], ["fader", 0.02, true]]);

  Object.defineProperty(Fachada.prototype, "aux", {
    configurable: true,
    get() { throw new Error("getter recusado"); },
  });
  const semGetter = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), deps);
  assert.equal(semGetter.estado, "recusado_antes_emissao");
  assert.equal(semGetter.erro, "mapeamento_indisponivel");

  const mixerComGetterAninhado = criarDependencias().dependencias;
  mixerComGetterAninhado.mixer.aux = () => Object.defineProperty({}, "input", {
    enumerable: true,
    get() { throw new Error("getter aninhado recusado"); },
  });
  const getterAninhado = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), mixerComGetterAninhado);
  assert.equal(getterAninhado.estado, "recusado_antes_emissao");
  assert.equal(getterAninhado.erro, "mapeamento_indisponivel");
});

test("SoundcraftUI 7.0.3 mapeia envio com WebSocket fake sem rede", { timeout: 8000 }, async () => {
  class WebSocketFalso {
    static sockets = [];
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.framesEnviados = [];
      WebSocketFalso.sockets.push(this);
    }
    send(frame) { this.framesEnviados.push(frame); }
    abrir() {
      this.readyState = 1;
      this.onopen?.({});
    }
    close(code = 1000, reason = "") {
      if (this.readyState >= 2) return;
      this.readyState = 2;
      queueMicrotask(() => {
        this.readyState = 3;
        this.onclose?.({ wasClean: true, code, reason });
      });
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

    const resposta = enviarNivelAbsolutoEnvioSoundcraft(criarSolicitacao(), {
      mixer: ui,
      resolverCanal: () => 17,
      resolverAux: () => 3,
      nivelEnvioSuportado: () => true,
      escopoCompleto: () => true,
      conexaoPronta: () => true,
    });
    assert.equal(resposta.estado, "resultado_desconhecido");
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.aux.2.value^0.02"));
  } finally {
    const encerramento = ui.conn.disconnect();
    WebSocketFalso.sockets[0]?.close();
    await Promise.race([encerramento, new Promise(resolve => setTimeout(resolve, 1000))]);
    WebSocketFalso.sockets = [];
  }
});
