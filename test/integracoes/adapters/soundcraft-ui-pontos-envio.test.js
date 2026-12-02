import test from "node:test";
import assert from "node:assert/strict";
import { SoundcraftUI } from "soundcraft-ui-connection";
import {
  configurarPrePosFaderEnvioSoundcraft,
  configurarPrePosProcessamentoEnvioSoundcraft,
} from "../../../src/integracoes/adapters/soundcraft-ui-pontos-envio.js";

function criarSolicitacao(overrides = {}) {
  return {
    solicitacaoId: "req-ponto",
    tentativaId: "attempt-ponto",
    alvo: { tipo: "modelo.envio", mesa: "mesa-A", canal: "canal-17", saida: "aux-03" },
    modo: "POST",
    ...overrides,
  };
}

function criarDependencias({ prontoNaLeitura = () => true, escopo = true, capacidade = true, setterErro = false, processamento = false } = {}) {
  const chamadas = [];
  let leiturasConexao = 0;
  const mixer = {
    aux(numeroAux) {
      chamadas.push(["aux", numeroAux]);
      return {
        input(numeroCanal) {
          chamadas.push(["input", numeroCanal]);
          return {
            setPost(valor) { chamadas.push(["setPost", valor]); if (setterErro) throw new Error("falha simulada"); },
            setPostProc(valor) { chamadas.push(["setPostProc", valor]); if (setterErro) throw new Error("falha simulada"); },
          };
        },
      };
    },
  };
  const dependencias = {
    mixer,
    resolverCanal(alvo) { chamadas.push(["resolverCanal", alvo.canal]); return 17; },
    resolverAux(alvo) { chamadas.push(["resolverAux", alvo.saida]); return 3; },
    escopoCompleto(contexto) { chamadas.push(["escopo", contexto.campo]); return typeof escopo === "function" ? escopo(contexto) : escopo; },
    conexaoPronta() { leiturasConexao += 1; chamadas.push(["conexao", leiturasConexao]); return prontoNaLeitura(leiturasConexao); },
  };
  if (processamento) {
    dependencias.prePosProcessamentoSuportado = contexto => { chamadas.push(["capacidadeProc", contexto.modo]); return capacidade; };
  } else {
    dependencias.prePosFaderSuportado = contexto => { chamadas.push(["capacidadeFader", contexto.modo]); return capacidade; };
  }
  return {
    chamadas,
    dependencias,
  };
}

for (const [modo, booleano] of [["PRE", false], ["POST", true]]) {
  test(`traduz ${modo} de envio para setPost(${booleano}) com canal e AUX resolvidos`, () => {
    const { dependencias, chamadas } = criarDependencias();
    const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao({ modo }), dependencias);
    assert.deepEqual(chamadas.filter(([nome]) => ["resolverCanal", "resolverAux", "escopo", "capacidadeFader", "aux", "input", "setPost"].includes(nome)), [
      ["resolverCanal", "canal-17"], ["resolverAux", "aux-03"], ["escopo", "pre_pos_fader"],
      ["capacidadeFader", modo], ["aux", 3], ["input", 17], ["escopo", "pre_pos_fader"],
      ["capacidadeFader", modo], ["setPost", booleano],
    ]);
    assert.deepEqual(resposta, {
      estado: "resultado_desconhecido", solicitacaoId: "req-ponto", tentativaId: "attempt-ponto",
      erro: "sem_confirmacao_da_biblioteca",
    });
  });
}

for (const [modo, booleano] of [["PREPROC", false], ["POSTPROC", true]]) {
  test(`traduz ${modo} para setPostProc(${booleano})`, () => {
    const { dependencias, chamadas } = criarDependencias({ processamento: true });
    const resposta = configurarPrePosProcessamentoEnvioSoundcraft(criarSolicitacao({ modo }), dependencias);
    assert.equal(resposta.estado, "resultado_desconhecido");
    assert.deepEqual(chamadas.filter(([nome]) => ["escopo", "capacidadeProc", "setPostProc"].includes(nome)), [
      ["escopo", "pre_pos_processamento"], ["capacidadeProc", modo],
      ["escopo", "pre_pos_processamento"], ["capacidadeProc", modo], ["setPostProc", booleano],
    ]);
    assert.equal(chamadas.some(([nome]) => nome === "setPost"), false);
  });
}

test("não aceita toggle, enum cruzado nem campos extras e não emite", () => {
  for (const [operacao, solicitacao] of [
    [configurarPrePosFaderEnvioSoundcraft, criarSolicitacao({ modo: "toggle" })],
    [configurarPrePosFaderEnvioSoundcraft, criarSolicitacao({ modo: "PREPROC" })],
    [configurarPrePosProcessamentoEnvioSoundcraft, criarSolicitacao({ modo: "POST" })],
    [configurarPrePosFaderEnvioSoundcraft, criarSolicitacao({ campoExtra: true })],
  ]) {
    const { dependencias, chamadas } = criarDependencias();
    const resposta = operacao(solicitacao, dependencias);
    assert.equal(resposta.estado, "recusado_antes_emissao");
    assert.equal(chamadas.length, 0);
  }
});

test("exige alvo tipado e números positivos resolvidos, sem selecionar índices por conta própria", () => {
  const { dependencias, chamadas } = criarDependencias();
  dependencias.resolverAux = alvo => { chamadas.push(["resolverAux", alvo.saida]); return 0; };
  const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "aux_nao_resolvido");
  assert.equal(chamadas.some(([nome]) => nome === "aux" || nome === "setPost"), false);
});

test("exige conexão, escopo completo e capacidade explicitamente confirmados", () => {
  for (const options of [{ prontoNaLeitura: () => false }, { escopo: false }, { capacidade: false }]) {
    const { dependencias, chamadas } = criarDependencias(options);
    const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
    assert.equal(resposta.estado, "recusado_antes_emissao");
    assert.equal(chamadas.some(([nome]) => nome === "setPost"), false);
  }
});

test("revalida conexão antes da emissão", () => {
  const { dependencias, chamadas } = criarDependencias({ prontoNaLeitura: leitura => leitura !== 5 });
  const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "conexao_nao_pronta");
  assert.equal(chamadas.some(([nome]) => nome === "setPost"), false);
});

test("nega emissão se o escopo completo for revogado na última revalidação", () => {
  let verificacoesEscopo = 0;
  const { dependencias, chamadas } = criarDependencias({
    escopo: () => ++verificacoesEscopo === 1,
  });
  const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "escopo_nao_confirmado");
  assert.equal(verificacoesEscopo, 2);
  assert.equal(chamadas.some(([nome]) => nome === "setPost"), false);
});

test("nega emissão se capacidade mudar de suportada para não suportada", () => {
  let verificacoes = 0;
  const { dependencias, chamadas } = criarDependencias();
  dependencias.prePosFaderSuportado = () => ++verificacoes === 1;
  const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "capacidade_nao_confirmada");
  assert.equal(verificacoes, 2);
  assert.equal(chamadas.some(([nome]) => nome === "setPost"), false);
});

test("cada callback recebe contexto independente e mutações não alteram alvo nem validação seguinte", () => {
  const contextosEscopo = [];
  const contextosCapacidade = [];
  const { dependencias, chamadas } = criarDependencias();
  dependencias.escopoCompleto = contexto => {
    contextosEscopo.push(contexto);
    if (contextosEscopo.length === 1) contexto.alvo.canal = "mutado-pelo-callback";
    return true;
  };
  dependencias.prePosFaderSuportado = contexto => {
    contextosCapacidade.push(contexto);
    contexto.alvo.saida = "mutada-pela-capacidade";
    return true;
  };
  const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
  assert.equal(resposta.estado, "resultado_desconhecido");
  assert.equal(contextosEscopo.length, 2);
  assert.equal(contextosCapacidade.length, 2);
  assert.notEqual(contextosEscopo[0], contextosEscopo[1]);
  assert.notEqual(contextosEscopo[0].alvo, contextosEscopo[1].alvo);
  assert.notEqual(contextosCapacidade[0], contextosCapacidade[1]);
  assert.notEqual(contextosCapacidade[1], contextosEscopo[1]);
  assert.deepEqual(contextosEscopo[1].alvo, {
    tipo: "modelo.envio", mesa: "mesa-A", canal: "canal-17", saida: "aux-03",
  });
  assert.equal(chamadas.some(([nome]) => nome === "setPost"), true);
});

test("recusa getters em solicitação, dependências e método da fachada sem acioná-los", () => {
  const solicitacaoGetter = criarSolicitacao();
  Object.defineProperty(solicitacaoGetter, "modo", { enumerable: true, get() { return assert.fail("getter da solicitação executado"); } });
  let resposta = configurarPrePosFaderEnvioSoundcraft(solicitacaoGetter, criarDependencias().dependencias);
  assert.equal(resposta.estado, "recusado_antes_emissao");

  const deps = criarDependencias().dependencias;
  Object.defineProperty(deps, "resolverCanal", { enumerable: true, get() { return assert.fail("getter da dependência executado"); } });
  resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), deps);
  assert.equal(resposta.erro, "dependencias_invalidas");

  const comGetterMetodo = criarDependencias().dependencias;
  comGetterMetodo.mixer.aux = () => ({ input: () => Object.defineProperty({}, "setPost", {
    enumerable: true, get() { return assert.fail("getter do método executado"); },
  }) });
  resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), comGetterMetodo);
  assert.equal(resposta.estado, "recusado_antes_emissao");
  assert.equal(resposta.erro, "mapeamento_indisponivel");
});

test("callbacks lançando, retornando Promise ou falhando na resolução não emitem", () => {
  const cenarios = [
    { configurar(deps) { deps.escopoCompleto = () => { throw new Error("escopo"); }; }, erro: "escopo_nao_confirmado", estado: "falha_antes_emissao" },
    { configurar(deps) { deps.prePosFaderSuportado = () => { throw new Error("capacidade"); }; }, erro: "capacidade_nao_confirmada", estado: "falha_antes_emissao" },
    { configurar(deps) { deps.escopoCompleto = () => Promise.resolve(true); }, erro: "escopo_nao_confirmado", estado: "recusado_antes_emissao" },
    { configurar(deps) { deps.prePosFaderSuportado = () => Promise.resolve(true); }, erro: "capacidade_nao_confirmada", estado: "recusado_antes_emissao" },
    { configurar(deps) { deps.resolverCanal = () => { throw new Error("resolver"); }; }, erro: "resolucao_falhou", estado: "falha_antes_emissao" },
    { configurar(deps) { deps.conexaoPronta = () => Promise.resolve(true); }, erro: "conexao_nao_pronta", estado: "recusado_antes_emissao" },
  ];
  for (const cenario of cenarios) {
    const { dependencias, chamadas } = criarDependencias();
    cenario.configurar(dependencias);
    const resposta = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), dependencias);
    assert.equal(resposta.estado, cenario.estado);
    assert.equal(resposta.erro, cenario.erro);
    assert.equal(chamadas.some(([nome]) => nome === "setPost"), false);
  }
});

test("setter ausente recusa antes da emissão; exceção após invocação resulta desconhecido", () => {
  const semSetter = criarDependencias();
  semSetter.dependencias.mixer.aux = () => ({ input: () => ({}) });
  const recusada = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao(), semSetter.dependencias);
  assert.equal(recusada.estado, "recusado_antes_emissao");
  assert.equal(recusada.erro, "mapeamento_indisponivel");

  const comErro = criarDependencias({ setterErro: true, processamento: true });
  const desconhecida = configurarPrePosProcessamentoEnvioSoundcraft(
    criarSolicitacao({ modo: "POSTPROC" }), comErro.dependencias,
  );
  assert.equal(desconhecida.estado, "resultado_desconhecido");
  assert.equal(desconhecida.erro, "falha_apos_invocacao");
});

test("SoundcraftUI 7.0.3 envia ambos os pontos de envio em WebSocket falso sem rede", { timeout: 8000 }, async () => {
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

    const guardas = {
      mixer: ui,
      resolverCanal: () => 17,
      resolverAux: () => 3,
      escopoCompleto: () => true,
      conexaoPronta: () => true,
    };
    const fader = configurarPrePosFaderEnvioSoundcraft(criarSolicitacao({ modo: "POST" }), {
      ...guardas, prePosFaderSuportado: () => true,
    });
    const processamento = configurarPrePosProcessamentoEnvioSoundcraft(criarSolicitacao({ modo: "PREPROC" }), {
      ...guardas, prePosProcessamentoSuportado: () => true,
    });
    assert.equal(fader.estado, "resultado_desconhecido");
    assert.equal(processamento.estado, "resultado_desconhecido");
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.aux.2.post^1"));
    assert.ok(socket.framesEnviados.includes("3:::SETD^i.16.aux.2.postproc^0"));
  } finally {
    const encerramento = ui.conn.disconnect();
    WebSocketFalso.sockets[0]?.close();
    await Promise.race([encerramento, new Promise(resolve => setTimeout(resolve, 1000))]);
    assert.equal(WebSocketFalso.sockets[0]?.readyState, 3);
    WebSocketFalso.sockets = [];
  }
});
