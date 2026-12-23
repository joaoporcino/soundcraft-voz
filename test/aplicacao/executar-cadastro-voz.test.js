import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { executarCadastroVoz } from "../../src/aplicacao/casos-de-uso/voz/index.js";
import { prepararRegistroEvento } from "../fixtures/registro-evento.js";

// Instante recente: a retenção do histórico usa o relógio do sistema.
const INICIO = new Date().toISOString();
const proposta = (...acoes) => ({ estado: "proposta", acoes });
const acao = (operacao_id, parametros = {}) => ({ operacao_id, parametros });

function pedido(composicao, plano, respostas = [], extra = {}) {
  const chamadas = [];
  const resultado = executarCadastroVoz(
    { pedidoId: extra.pedidoId ?? "p1", iniciadoEm: INICIO, pessoa: "ana", plano, ciclos: extra.ciclos },
    {
      abrirRegistro: () => composicao.iniciarGravacaoCadastro(),
      executar: async (chamada) => {
        chamadas.push(chamada.operacao_id);
        const resposta = respostas[chamadas.length - 1] ?? { estado: "concluido" };
        if (resposta instanceof Error) throw resposta;
        return resposta;
      },
    },
  );
  return resultado.then((saida) => ({ saida, chamadas }));
}

test("VOZ-CADASTROS C4: cada desfecho é consultável pelo registro com a ACL do evento", async (t) => {
  const c = prepararRegistroEvento(t);
  c.banco.eventos.registrarUltimoEvento("culto");
  const composicao = c.compor();
  const equipamento = acao("equipamento_cadastrar", { id: "eq-1", nome: "Microfone da Michele", canal: 7 });
  const casos = [
    ["concluido", proposta(equipamento), [], undefined],
    ["recusado", proposta(equipamento, acao("evento_adicionar_participante", { pessoa: "bia" }), equipamento),
      [{ estado: "concluido" }, { estado: "recusado", motivo: "nome_duplicado" }], "nome_duplicado"],
    ["duvida", { estado: "duvida", motivo: "referencia_ambigua" }, [], "referencia_ambigua"],
    ["falha", proposta(equipamento), [new Error("Microfone da Michele")], "resultado_desconhecido"],
  ];
  for (const [resultado, plano, respostas, motivo] of casos) {
    const { saida } = await pedido(composicao, plano, respostas, { pedidoId: `p-${resultado}` });
    assert.equal(saida.estado, resultado);
    assert.equal(saida.registro, undefined);
    const consulta = await composicao.consultar({ resultado });
    assert.equal(consulta.estado, "consultado");
    const [registro] = consulta.registros.filter((item) => item.tipo === "cadastro_voz");
    assert.deepEqual([registro.pedido_id, registro.motivo, registro.evento_id, registro.pessoa_id, registro.papeis],
      [`p-${resultado}`, motivo, "culto", "ana", ["administrador"]]);
  }
  const [parcial] = (await composicao.consultar({ pedido: "p-recusado" })).registros;
  assert.deepEqual(parcial.acoes, [
    { posicao: 1, operacao: "equipamento_cadastrar", resultado: "concluido", referencias: { id: "eq-1", canal: 7 } },
    { posicao: 2, operacao: "evento_adicionar_participante", resultado: "recusado", motivo: "nome_duplicado",
      referencias: { pessoa: "bia" } },
  ]);
  assert.doesNotMatch(readFileSync(c.historico, "utf8"), /Michele/);
});

test("VOZ-CADASTROS C4: sem registro disponível nada é executado nem gravado", async (t) => {
  const c = prepararRegistroEvento(t);
  const plano = proposta(acao("equipamento_cadastrar", { id: "eq-1" }));
  const recusado = { estado: "recusado", motivo: "registro_indisponivel" };
  const conferir = async (composicao) => {
    const { saida, chamadas } = await pedido(composicao, plano);
    assert.deepEqual([saida, chamadas], [recusado, []]);
  };
  // Evento padrão: o registro ficaria sem evento consultável.
  await conferir(c.compor());
  c.banco.eventos.registrarUltimoEvento("culto");
  await conferir({ iniciarGravacaoCadastro: () => { throw new Error("sem_registro"); } });
  await conferir({ iniciarGravacaoCadastro: async () => undefined });
  await conferir(c.compor(path.join(c.dir, "pasta-ausente", "h.jsonl")));
  const ocupado = path.join(c.dir, "ocupado.jsonl");
  writeFileSync(ocupado + ".lock", "");
  await conferir(c.compor(ocupado));
  const diretorio = path.join(c.dir, "diretorio.jsonl");
  mkdirSync(diretorio);
  await conferir(c.compor(diretorio));
  assert.deepEqual(c.linhas(), []);
});

test("VOZ-CADASTROS C4: falha ao gravar o desfecho é publicada sem repetir a execução", async () => {
  const { saida, chamadas } = await pedido(
    { iniciarGravacaoCadastro: async () => async () => { throw new Error("disco"); } },
    proposta(acao("equipamento_cadastrar", { id: "eq-1" })),
  );
  assert.deepEqual([saida.estado, saida.registro, chamadas], ["concluido", "falha_registro", ["equipamento_cadastrar"]]);
});
