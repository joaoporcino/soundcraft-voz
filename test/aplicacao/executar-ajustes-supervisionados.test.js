import test from "node:test";
import assert from "node:assert/strict";
import { executarAjustesSupervisionados } from "../../src/aplicacao/casos-de-uso/mesa/executar-ajustes-supervisionados.js";

const ajustes = [4, 5].map((canal) => ({ alvo: { pessoa: "ana", canal, aux: 3 }, nivel: 55 }));

function criarSessao({ estados = [], geracoes = [], inicia = true, leitura = true } = {}) {
  const chamadas = [];
  return {
    chamadas,
    iniciar() { chamadas.push("iniciar"); return inicia; },
    async aguardarObservacao({ canal }) {
      chamadas.push(`observar ${canal}`);
      return leitura ? { geracao: geracoes.shift() ?? "1" } : null;
    },
    async executar({ fonte }) {
      chamadas.push(`ajustar ${fonte}`);
      const estado = estados.shift() ?? "observado";
      if (estado instanceof Error) throw estado;
      return { estado };
    },
    async encerrar() { chamadas.push("encerrar"); return "fechada"; },
  };
}

test("ajustes supervisionados usam uma sessão, seguem a ordem, param na primeira interrupção e sempre encerram", async () => {
  const completa = criarSessao();
  assert.deepEqual(await executarAjustesSupervisionados({ sessao: completa, ajustes }), {
    estado: "observado", resultados: [{ estado: "observado" }, { estado: "observado" }], encerramento: "fechada",
  });
  assert.deepEqual(completa.chamadas, ["iniciar", "observar 4", "ajustar 4", "observar 5", "ajustar 5", "encerrar"]);

  const casos = [
    [{ estados: ["resultado_desconhecido"] }, "resultado_desconhecido", ["observar 4", "ajustar 4"]],
    [{ geracoes: ["1", "2"] }, "conexao_indisponivel", ["observar 4", "ajustar 4", "observar 5"]],
    [{ leitura: false }, "observacao_indisponivel", ["observar 4"]],
    [{ inicia: false }, "conexao_indisponivel", []],
    [{ estados: ["sem_alteracao", "sem_alteracao"] }, "sem_alteracao", ["observar 4", "ajustar 4", "observar 5", "ajustar 5"]],
  ];
  for (const [opcoes, estado, meio] of casos) {
    const sessao = criarSessao(opcoes);
    assert.equal((await executarAjustesSupervisionados({ sessao, ajustes })).estado, estado);
    assert.deepEqual(sessao.chamadas, ["iniciar", ...meio, "encerrar"]);
  }

  const cancelada = criarSessao();
  assert.equal((await executarAjustesSupervisionados({ sessao: cancelada, ajustes, sinal: AbortSignal.abort() })).estado, "cancelado");
  assert.deepEqual(cancelada.chamadas, ["iniciar", "observar 4", "encerrar"]);

  const falha = criarSessao({ estados: [new Error("falha simulada")] });
  await assert.rejects(executarAjustesSupervisionados({ sessao: falha, ajustes }), /falha simulada/);
  assert.deepEqual(falha.chamadas, ["iniciar", "observar 4", "ajustar 4", "encerrar"]);
});
