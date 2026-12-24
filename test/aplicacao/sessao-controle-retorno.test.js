import test from "node:test";
import assert from "node:assert/strict";
import { criarConferenciaNivelSimulado, criarSessaoControleRetorno } from "../../src/aplicacao/casos-de-uso/mesa/index.js";

const config = (endereco = "127.0.0.1:5000") => ({
  mesa: { endereco, biblioteca: "fork-fixado" },
  pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 10, teto: 60, comandos_por_minuto: 4, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
});

test("a sessão do controle recusa biblioteca e prazo antes de criar a mesa", () => {
  let criadas = 0;
  let suporte;
  const portas = {
    bibliotecaCompativel: () => true,
    criarMesa: (pedido) => { criadas += 1; suporte = pedido.nivelEnvioSuportado; return { geracaoAtual: () => null }; },
  };
  for (const prazoMs of [249, 60_001, 500.5]) assert.equal(criarSessaoControleRetorno({ config: config(), prazoMs }, portas), null);
  assert.equal(criarSessaoControleRetorno({ config: config(), prazoMs: 500 }, { ...portas, bibliotecaCompativel: () => false }), null);
  assert.equal(criadas, 0);

  const sessao = criarSessaoControleRetorno({ config: config(), prazoMs: 250, supervisionada: true, nivelEnvioSuportado: () => true }, portas);
  assert.equal(suporte({}), false);
  assert.equal(sessao.executarVozSimulada, undefined);
  const voz = criarSessaoControleRetorno({ config: config(), prazoMs: 60_000, vozSimulada: true }, portas);
  assert.equal(typeof voz.executarVozSimulada, "function");
});

test("a conferência do envio simulado só existe em loopback e exige faixa linear candidata", () => {
  let pedidoRecebido;
  const portas = (restricoes, estado = "candidata") => ({
    resolverCapacidade: (pedido) => {
      pedidoRecebido = pedido;
      return { pedido, capacidade: { restricoes } };
    },
    avaliarCapacidade: () => ({ estado }),
  });
  for (const endereco of ["192.0.2.1:1234", "localhost:1234", "127.0.0.1:65536", "127.0.0.1:0"]) {
    assert.equal(criarConferenciaNivelSimulado({ config: config(endereco) }, portas({})), null);
  }
  const faixa = { unidade: "linear", minimo: 0, maximo: 0.6 };
  const conferir = (restricoes, estado) => criarConferenciaNivelSimulado({ config: config(), adapter: "soundcraft-ui-fork" }, portas(restricoes, estado))(
    { canal: 4, aux: 3, geracao: "1", valor: 0.55 });
  assert.equal(conferir(faixa), true);
  assert.deepEqual(pedidoRecebido, {
    capacidades: [],
    mesa: { tipo: "modelo.equipamento_mesa", id: "127.0.0.1:5000", escopo: "simulacao" },
    recurso: "envio:4:3",
    operacao: { id: "nivel_envio", direcao: "escrita" },
    contextoAvaliacao: { adapter: "soundcraft-ui-fork", geracao: "1" },
  });
  assert.equal(conferir(faixa, "recusada"), false);
  assert.equal(conferir({ ...faixa, maximo: 0.5 }), false);
  assert.equal(conferir({ ...faixa, unidade: "dB" }), false);
});
