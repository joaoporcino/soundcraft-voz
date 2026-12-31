import test from "node:test";
import assert from "node:assert/strict";
import { criarPlanoAcoes } from "../../src/harness/criar-plano-acoes.js";
import { executarFilaSimulada } from "../../src/harness/executar-fila-simulada.js";

function criarPlano() {
  return criarPlanoAcoes([
    { posicao: 1, operacao_id: "som.mute", parametros: { canal: "ch-1" }, trecho: "mute canal 1" },
    { posicao: 2, operacao_id: "som.mute", parametros: { canal: "ch-2" }, trecho: "mute canal 2" },
  ]);
}

test("VOZ-FILA: negação sem efeito permite ações independentes e bloqueia referências pendentes", async () => {
  const plano = criarPlanoAcoes([
    { posicao: 1, operacao_id: "som.mute", parametros: {}, trecho: "um" },
    { posicao: 2, operacao_id: "som.mute", parametros: {}, trecho: "dois" },
    { posicao: 3, operacao_id: "som.mute", parametros: { alvo: { tipo: "modelo.item", acao: 1 } }, trecho: "três" },
    { posicao: 4, operacao_id: "som.mute", parametros: { alvo: { tipo: "modelo.item", acao: 2 } }, trecho: "quatro" },
  ]);
  const autorizadas = [];
  const despachadas = [];
  const resultado = await executarFilaSimulada(plano, {
    continuarNegados: true,
    autorizarAcao: (acao) => { autorizadas.push(acao.posicao); return true; },
    despachantes: { "som.mute": (acao) => {
      despachadas.push(acao.posicao);
      return acao.posicao === 1 ? { estado: "negado" } : { estado: "concluido", retorno: true };
    } },
  });
  assert.deepEqual(autorizadas, [1, 2, 4]);
  assert.deepEqual(despachadas, [1, 2, 4]);
  assert.equal(resultado.estado, "recusado");
  assert.deepEqual(resultado.parou_em, { posicao: 1, etapa: "despacho", erro: "negado" });
  assert.deepEqual(resultado.pendentes, [{ posicao: 3, operacao_id: "som.mute", motivo: "dependencia_nao_concluida" }]);
});

test("VOZ-FILA: falha desconhecida ou revogação de contexto impede ações posteriores", async () => {
  for (const tipo of ["resultado_desconhecido", "contexto"]) {
    const chamadas = [];
    const resultado = await executarFilaSimulada(criarPlano(), {
      continuarNegados: true,
      autorizarAcao: (acao) => tipo !== "contexto" || acao.posicao === 1,
      despachantes: { "som.mute": (acao) => {
        chamadas.push(acao.posicao);
        return { estado: tipo === "contexto" ? "negado" : tipo };
      } },
    });
    assert.deepEqual(chamadas, [1]);
    assert.notEqual(resultado.estado, "concluido");
    assert.deepEqual(resultado.pendentes, [{ posicao: 2, operacao_id: "som.mute" }]);
  }
});

test("valida o lote e chama autorização e handlers sequencialmente", async () => {
  const ordem = [];
  const resultado = await executarFilaSimulada(criarPlano(), {
    autorizarAcao: async (acao) => { ordem.push(`autorizar:${acao.posicao}`); return true; },
    despachantes: {
      "som.mute": async (acao) => {
        ordem.push(`despachar:${acao.posicao}`);
        return { estado: "concluido", retorno: { recebido: acao.posicao } };
      },
    },
  });

  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(ordem, ["autorizar:1", "despachar:1", "autorizar:2", "despachar:2"]);
  assert.deepEqual(resultado.resultados.map(({ posicao }) => posicao), [1, 2]);
});

test("preflight encontra handler ausente em qualquer ponto antes de iniciar callbacks", async () => {
  const plano = criarPlanoAcoes([
    { posicao: 1, operacao_id: "som.mute", parametros: {}, trecho: "mute" },
    { posicao: 2, operacao_id: "nao.registrada", parametros: {}, trecho: "outra" },
  ]);
  let callbacks = 0;
  const resultado = await executarFilaSimulada(plano, {
    autorizarAcao: async () => { callbacks += 1; return true; },
    despachantes: { "som.mute": async () => { callbacks += 1; } },
  });
  assert.deepEqual(resultado, { estado: "invalido", resultados: [], erro: "despachante_ausente", posicao: 2 });
  assert.equal(callbacks, 0);
});

test("despacho usa snapshot mesmo se mapa for substituído ou removido durante autorização", async (t) => {
  for (const mutacao of ["substituir", "remover"]) {
    await t.test(mutacao, async () => {
      const chamadas = [];
      const substituto = async () => {
        chamadas.push("substituto");
        return { estado: "concluido", retorno: "substituto" };
      };
      const despachantes = {
        "som.mute": async (acao) => {
          chamadas.push(`capturado:${acao.posicao}`);
          return { estado: "concluido", retorno: { handler: "capturado" } };
        },
      };
      let liberarAutorizacao;
      const barreira = new Promise((resolve) => { liberarAutorizacao = resolve; });
      const execucao = executarFilaSimulada(criarPlano(), {
        autorizarAcao: async (acao) => {
          if (acao.posicao === 1) await barreira;
          return true;
        },
        despachantes,
      });

      if (mutacao === "substituir") despachantes["som.mute"] = substituto;
      else delete despachantes["som.mute"];
      liberarAutorizacao();
      const resultado = await execucao;

      assert.equal(resultado.estado, "concluido");
      assert.deepEqual(chamadas, ["capturado:1", "capturado:2"]);
      assert.ok(resultado.resultados.every((item) => item.resposta.retorno.handler === "capturado"));
    });
  }
});

test("preflight rejeita accessor sem executá-lo", async () => {
  let leiturasGetter = 0;
  let callbacks = 0;
  const despachantes = {};
  Object.defineProperty(despachantes, "som.mute", {
    enumerable: true,
    get() {
      leiturasGetter += 1;
      return async () => ({ estado: "concluido", retorno: true });
    },
  });

  const resultado = await executarFilaSimulada(criarPlano(), {
    autorizarAcao: async () => { callbacks += 1; return true; },
    despachantes,
  });

  assert.deepEqual(resultado, {
    estado: "invalido",
    resultados: [],
    erro: "despachante_invalido",
    posicao: 1,
  });
  assert.equal(leiturasGetter, 0);
  assert.equal(callbacks, 0);
});

test("preflight rejeita ação malformada no fim do plano antes de qualquer callback", async () => {
  const planoInvalido = {
    valido: true,
    plano: { acoes: [
      { posicao: 1, operacao_id: "som.mute", parametros: {}, trecho: "mute" },
      { posicao: 2, operacao_id: "som.mute", parametros: [], trecho: "forma inválida" },
    ] },
  };
  let callbacks = 0;
  const resultado = await executarFilaSimulada(planoInvalido, {
    autorizarAcao: async () => { callbacks += 1; return true; },
    despachantes: { "som.mute": async () => { callbacks += 1; } },
  });
  assert.deepEqual(resultado, {
    estado: "invalido", resultados: [], erro: "plano_invalido", detalhe: "parametros_invalidos",
  });
  assert.equal(callbacks, 0);
});

test("negação na segunda autorização interrompe e preserva o primeiro retorno conhecido", async () => {
  let despacho = 0;
  const resultado = await executarFilaSimulada(criarPlano(), {
    autorizarAcao: async (acao) => acao.posicao === 1,
    despachantes: { "som.mute": async () => ({ estado: "concluido", retorno: { ordem: ++despacho } }) },
  });
  assert.equal(resultado.estado, "recusado");
  assert.equal(resultado.parou_em.posicao, 2);
  assert.deepEqual(resultado.resultados, [{
    posicao: 1, operacao_id: "som.mute", resposta: { estado: "concluido", retorno: { ordem: 1 } },
  }]);
});

test("falha do segundo handler interrompe sem apagar o primeiro retorno nem alegar rollback", async () => {
  const chamadas = [];
  const resultado = await executarFilaSimulada(criarPlano(), {
    autorizarAcao: async () => true,
    despachantes: {
      "som.mute": async (acao) => {
        chamadas.push(acao.posicao);
        if (acao.posicao === 2) throw new Error("falha simulada");
        return { estado: "concluido", retorno: { aceito: true } };
      },
    },
  });
  assert.equal(resultado.estado, "falha");
  assert.deepEqual(chamadas, [1, 2]);
  assert.deepEqual(resultado.resultados, [{
    posicao: 1, operacao_id: "som.mute", resposta: { estado: "concluido", retorno: { aceito: true } },
  }]);
  assert.equal(resultado.parou_em.erro, "despachante_lancou");
});

test("retornos tipados de negação e falha interrompem a fila e preservam a resposta", async (t) => {
  const casos = [
    { estado: "negado", esperado: "recusado" },
    { estado: "indisponivel", esperado: "falha" },
    { estado: "resultado_desconhecido", esperado: "falha" },
    { estado: "falha", esperado: "falha" },
  ];
  for (const caso of casos) {
    await t.test(caso.estado, async () => {
      const despachos = [];
      const resposta = { estado: caso.estado };
      const resultado = await executarFilaSimulada(criarPlano(), {
        autorizarAcao: async () => true,
        despachantes: { "som.mute": async (acao) => { despachos.push(acao.posicao); return resposta; } },
      });
      assert.equal(resultado.estado, caso.esperado);
      assert.deepEqual(despachos, [1]);
      assert.deepEqual(resultado.resultados, [{ posicao: 1, operacao_id: "som.mute", resposta }]);
      assert.equal(resultado.parou_em.erro, caso.estado);
    });
  }
});

test("resposta genérica ou sucesso incompleto falha fechado sem avançar", async () => {
  for (const resposta of [{ aceito: true }, { estado: "concluido" }, { estado: "surpresa" }]) {
    let despachos = 0;
    const resultado = await executarFilaSimulada(criarPlano(), {
      autorizarAcao: async () => true,
      despachantes: { "som.mute": async () => { despachos += 1; return resposta; } },
    });
    assert.equal(resultado.estado, "falha");
    assert.equal(resultado.parou_em.erro, "resposta_despachante_invalida");
    assert.equal(despachos, 1);
    assert.deepEqual(resultado.resultados[0].resposta, resposta);
  }
});

test("cancelamento antes do início não autoriza nem despacha", async () => {
  const controlador = new AbortController();
  controlador.abort();
  let chamadas = 0;
  const resultado = await executarFilaSimulada(criarPlano(), {
    signal: controlador.signal,
    autorizarAcao: async () => { chamadas += 1; return true; },
    despachantes: { "som.mute": async () => { chamadas += 1; } },
  });
  assert.deepEqual(resultado, { estado: "cancelado", resultados: [] });
  assert.equal(chamadas, 0);
});

test("cancelamento durante retorno resolvido preserva o retorno e impede próxima ação", async () => {
  const controlador = new AbortController();
  const autorizacoes = [];
  const resultado = await executarFilaSimulada(criarPlano(), {
    signal: controlador.signal,
    autorizarAcao: async (acao) => { autorizacoes.push(acao.posicao); return true; },
    despachantes: {
      "som.mute": async (acao) => {
        if (acao.posicao === 1) controlador.abort();
        return { estado: "concluido", retorno: { recebido: acao.posicao } };
      },
    },
  });
  assert.equal(resultado.estado, "cancelado");
  assert.deepEqual(autorizacoes, [1]);
  assert.deepEqual(resultado.resultados, [{
    posicao: 1, operacao_id: "som.mute", resposta: { estado: "concluido", retorno: { recebido: 1 } },
  }]);
  assert.equal(resultado.parou_em.etapa, "apos_despacho");
});

test("cancelamento após autorização impede o handler atual", async () => {
  const controlador = new AbortController();
  let despachos = 0;
  const resultado = await executarFilaSimulada(criarPlano(), {
    signal: controlador.signal,
    autorizarAcao: async () => { controlador.abort(); return true; },
    despachantes: { "som.mute": async () => { despachos += 1; } },
  });
  assert.equal(resultado.estado, "cancelado");
  assert.equal(resultado.parou_em.etapa, "apos_autorizacao");
  assert.equal(despachos, 0);
});

test("handler que lança após cancelamento interrompe com resultado em curso desconhecido", async () => {
  const controlador = new AbortController();
  const resultado = await executarFilaSimulada(criarPlano(), {
    signal: controlador.signal,
    autorizarAcao: async () => true,
    despachantes: {
      "som.mute": async () => {
        controlador.abort();
        throw new Error("retorno não conhecido");
      },
    },
  });
  assert.equal(resultado.estado, "cancelado");
  assert.deepEqual(resultado.resultados, []);
  assert.equal(resultado.parou_em.erro, "retorno_desconhecido_ao_cancelar");
});
