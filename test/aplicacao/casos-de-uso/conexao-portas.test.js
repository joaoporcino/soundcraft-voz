import test from "node:test";
import assert from "node:assert/strict";
import {
  conectarPortas, consultarConexoesPortas, desconectarPortas,
} from "../../../src/aplicacao/casos-de-uso/equipamentos/index.js";

const ponta = (equipamento, porta) => ({ equipamento, porta });
const MIC = ponta("mic", "xlr");
const MEDUSA_1 = ponta("medusa", "p1");
const MEDUSA_2 = ponta("medusa", "p2");

/** Porta em memória com o mesmo contrato do adapter: `alterar` grava só quando há nova lista. */
function topologia({ inativos = [], conexoes = [] } = {}) {
  const estado = {
    equipamentos: [
      { id: "mic", nome: "Microfone", portas: [{ id: "xlr", nome: "XLR" }] },
      { id: "cabo", nome: "Cabo", portas: [{ id: "a" }] },
      { id: "medusa", nome: "Medusa", portas: [{ id: "p1" }, { id: "p2" }] },
    ],
    inativos, conexoes, gravacoes: 0,
  };
  return {
    estado,
    ler: () => structuredClone(estado),
    alterar(transformar) {
      const { conexoes: novas, resultado } = transformar(estado);
      if (novas) { estado.conexoes = novas; estado.gravacoes += 1; }
      return resultado;
    },
  };
}
const conectar = (porta, a, b, extras = {}) => conectarPortas(porta, { extremidadeA: a, extremidadeB: b, ...extras });

test("conectar grava o par com sentido desconhecido quando omitido e conserva o sentido informado", () => {
  const porta = topologia();
  assert.deepEqual(conectar(porta, MIC, MEDUSA_1), { estado: "portas_conectadas",
    conexao: { extremidadeA: MIC, extremidadeB: MEDUSA_1, sentidoSinal: "desconhecido" } });
  assert.equal(conectar(porta, ponta("cabo", "a"), MEDUSA_2, { sentidoSinal: "B_para_A" }).conexao.sentidoSinal, "B_para_A");
  assert.deepEqual(porta.estado.conexoes, [
    { extremidadeA: MIC, extremidadeB: MEDUSA_1, sentidoSinal: "desconhecido" },
    { extremidadeA: ponta("cabo", "a"), extremidadeB: MEDUSA_2, sentidoSinal: "B_para_A" },
  ]);
});

test("conectar revalida a autorização dentro da alteração antes de gravar", () => {
  const porta = topologia();
  const alterar = porta.alterar;
  let dentroDaAlteracao = false;
  porta.alterar = (transformar) => alterar((atual) => {
    dentroDaAlteracao = true;
    try { return transformar(atual); } finally { dentroDaAlteracao = false; }
  });
  let permitido = false;
  const pedido = { extremidadeA: MIC, extremidadeB: MEDUSA_1 };
  const autorizar = () => { assert.equal(dentroDaAlteracao, true); return permitido; };

  assert.deepEqual(conectarPortas(porta, pedido, autorizar), { estado: "recusado", motivo: "acesso_negado" });
  assert.equal(porta.estado.gravacoes, 0);
  assert.deepEqual(porta.estado.conexoes, []);
  permitido = true;
  assert.equal(conectarPortas(porta, pedido, autorizar).estado, "portas_conectadas");
  assert.equal(porta.estado.gravacoes, 1);
});

test("conectar falha fechado com autorização inválida, assíncrona ou com exceção", () => {
  const porta = topologia();
  const pedido = { extremidadeA: MIC, extremidadeB: MEDUSA_1 };
  for (const autorizar of [null, false, () => false, () => 1, () => Promise.resolve(true), () => { throw new Error("falha"); }]) {
    assert.deepEqual(conectarPortas(porta, pedido, autorizar), { estado: "recusado", motivo: "acesso_negado" });
  }
  assert.equal(porta.estado.gravacoes, 0);
  assert.deepEqual(porta.estado.conexoes, []);
});

test("conectar recusa porta ocupada, par repetido, extremidades iguais, inexistentes e inativas sem gravar", () => {
  const porta = topologia({ inativos: ["cabo"] });
  conectar(porta, MIC, MEDUSA_1);
  const casos = [
    [[MEDUSA_2, MIC], { motivo: "porta_ja_conectada", ...MIC, conectadaA: MEDUSA_1 }],
    [[MEDUSA_1, MEDUSA_2], { motivo: "porta_ja_conectada", ...MEDUSA_1, conectadaA: MIC }],
    [[MIC, MEDUSA_1], { motivo: "conexao_ja_existe" }],
    [[MEDUSA_1, MIC], { motivo: "conexao_ja_existe" }],
    [[MEDUSA_2, MEDUSA_2], { motivo: "extremidades_iguais" }],
    [[ponta("fantasma", "x"), MEDUSA_2], { motivo: "equipamento_inexistente", equipamento: "fantasma" }],
    [[MEDUSA_2, ponta("medusa", "p9")], { motivo: "porta_inexistente", ...ponta("medusa", "p9") }],
    [[ponta("cabo", "a"), MEDUSA_2], { motivo: "equipamento_inativo", equipamento: "cabo" }],
  ];
  for (const [[a, b], esperado] of casos) {
    assert.deepEqual(conectar(porta, a, b), { estado: "recusado", ...esperado });
  }
  assert.equal(conectar(porta, ponta("cabo", "a"), MEDUSA_2, { sentidoSinal: "ida" }).motivo, "equipamento_inativo");
  porta.estado.inativos.length = 0;
  assert.equal(conectar(porta, ponta("cabo", "a"), MEDUSA_2, { sentidoSinal: "ida" }).motivo, "sentido_invalido");
  assert.equal(porta.estado.gravacoes, 1);
});

test("levantamento com porta repetida é lido e a porta continua ocupada", () => {
  const conexoes = [{ extremidadeA: MIC, extremidadeB: MEDUSA_1 }, { extremidadeA: MIC, extremidadeB: MEDUSA_2 }];
  const porta = topologia({ conexoes });
  assert.equal(consultarConexoesPortas(porta, { equipamento: "mic" }).conexoes.length, 2);
  assert.equal(conectar(porta, ponta("cabo", "a"), MIC).motivo, "porta_ja_conectada");
  assert.equal(porta.estado.gravacoes, 0);
});

test("desconectar aceita o par em qualquer ordem, mesmo com equipamento inativo, e recusa o par ausente", () => {
  const porta = topologia();
  conectar(porta, MIC, MEDUSA_1);
  porta.estado.inativos.push("mic");
  assert.deepEqual(desconectarPortas(porta, { extremidadeA: MIC, extremidadeB: MEDUSA_2 }),
    { estado: "recusado", motivo: "conexao_inexistente" });
  const outra = { extremidadeA: MEDUSA_2, extremidadeB: ponta("cabo", "a"), sentidoSinal: "A_para_B" };
  conectar(porta, MEDUSA_2, ponta("cabo", "a"), { sentidoSinal: "A_para_B" });
  assert.deepEqual(porta.estado.conexoes[1], outra);
  assert.equal(desconectarPortas(porta, { extremidadeA: MEDUSA_1, extremidadeB: MIC }).estado, "portas_desconectadas");
  assert.deepEqual(porta.estado.conexoes, [outra]);
  assert.equal(porta.estado.gravacoes, 3);
});

test("consultar mostra as duas extremidades com nomes, sentido e inatividade, e não acha equipamento desconhecido", () => {
  const porta = topologia({ conexoes: [{ extremidadeA: MIC, extremidadeB: MEDUSA_1 }] });
  porta.estado.inativos.push("mic");
  const esperado = { estado: "lido", conexoes: [{
    extremidadeA: { equipamento: "mic", nome: "Microfone", porta: "xlr", nomePorta: "XLR", ativo: false },
    extremidadeB: { equipamento: "medusa", nome: "Medusa", porta: "p1", nomePorta: "p1", ativo: true },
    sentidoSinal: "desconhecido",
  }] };
  assert.deepEqual(consultarConexoesPortas(porta, { equipamento: "medusa" }), esperado);
  assert.deepEqual(consultarConexoesPortas(porta), esperado);
  assert.deepEqual(consultarConexoesPortas(porta, { equipamento: "cabo" }).conexoes, []);
  assert.equal(consultarConexoesPortas(porta, { equipamento: "fantasma" }), undefined);
});
