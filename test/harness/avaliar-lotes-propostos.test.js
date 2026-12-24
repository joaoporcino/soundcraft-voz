import test from "node:test";
import assert from "node:assert/strict";

import { criarCatalogoOperacoesMesa } from "../../src/aplicacao/operacoes/catalogo-operacoes-mesa.js";
import { criarCatalogoOperacoesPiloto } from "../../src/aplicacao/operacoes/catalogo-operacoes-piloto.js";
import { avaliarLotesPropostos } from "../../src/harness/avaliar-lotes-propostos.js";
import { projetarOperacoesHarness } from "../../src/harness/projetar-catalogo.js";
import { criarFachadaOperacoes } from "../../src/interfaces/dispatch-operacoes.js";
import { CENARIOS_LOTES, criarProvedorSimulado } from "../fixtures/lotes-propostos-rotulados.js";

/** Catálogo derivado dos registros da aplicação; os executores do piloto nunca são chamados. */
function catalogoDaAplicacao() {
  const dependencias = new Proxy({}, { get: () => () => assert.fail("a avaliação não executa operações") });
  const fachada = criarFachadaOperacoes([
    ...criarCatalogoOperacoesPiloto(dependencias), ...criarCatalogoOperacoesMesa(),
  ]);
  return {
    versao: "avaliacao-1", completude: "completa_no_escopo",
    operacoes: projetarOperacoesHarness(fachada.listar("harness")),
  };
}

const avaliar = (cenarios = CENARIOS_LOTES, extras = {}) => avaliarLotesPropostos({
  cenarios, catalogo: catalogoDaAplicacao(), propor: criarProvedorSimulado(cenarios), ...extras,
});

test("cada cenário rotulado recebe do preflight e da semântica a decisão e o motivo esperados", async () => {
  const relatorio = await avaliar();
  assert.deepEqual(relatorio.divergentes, []);
  assert.equal(relatorio.total, CENARIOS_LOTES.length);
  assert.deepEqual(await avaliar(), relatorio);
});

test("o relatório mede acertos, falsos positivos e recusas sobre a intenção da frase", async () => {
  const relatorio = await avaliar();
  assert.deepEqual(
    [relatorio.total, relatorio.acertos, relatorio.aceites_corretos, relatorio.falsos_positivos,
      relatorio.recusas, relatorio.recusas_de_proposta_correta],
    [29, 22, 5, 4, 20, 3],
  );
  assert.deepEqual(relatorio.detalhes.filter(({ avaliacao }) => avaliacao === "falso_positivo").map(({ id }) => id),
    ["homonimo-escolhido", "negacao-ignorada", "valores-trocados", "fim-prematuro"]);
  assert.deepEqual(
    relatorio.detalhes.filter(({ avaliacao }) => avaliacao === "recusa_de_proposta_correta").map(({ id }) => id),
    ["retrato-trocado", "retrato-parcial", "voz-sem-origem"],
  );
  assert.deepEqual(relatorio.por_categoria.valido, { total: 5, acertos: 5 });
  assert.deepEqual(relatorio.por_categoria.fora_do_alcance, { total: 4, acertos: 0 });
  assert.equal(relatorio.recusas_por_motivo["preflight:envelope_invalido"], 4);
  assert.equal(relatorio.recusas_por_motivo["semantica:valor_acima_maximo"], 2);
});

test("decisão, etapa, motivo ou posição diferente do esperado aponta o cenário como divergente", async () => {
  const [valido] = CENARIOS_LOTES;
  const acima = CENARIOS_LOTES.find(({ id }) => id === "acima-do-maximo");
  const trocados = [
    { ...valido, id: "a", esperado: { decisao: "recusado", etapa: "preflight", motivo: "contexto_parcial" } },
    { ...acima, id: "b", esperado: { decisao: "aceito" } },
    { ...acima, id: "c", esperado: { ...acima.esperado, etapa: "preflight" } },
    { ...acima, id: "d", esperado: { ...acima.esperado, motivo: "valor_abaixo_minimo" } },
    { ...acima, id: "e", esperado: { ...acima.esperado, posicao: 2 } },
  ];
  assert.deepEqual((await avaliar(trocados)).divergentes, ["a", "b", "c", "d", "e"]);
});

test("o provedor recebe só cópias da frase, do pedido, do retrato e do catálogo", async () => {
  const responder = criarProvedorSimulado(CENARIOS_LOTES);
  const relatorio = await avaliar(CENARIOS_LOTES, {
    propor: (entrada) => {
      assert.deepEqual(Object.keys(entrada).sort(), ["catalogo", "contexto", "id", "pedido", "texto"]);
      const resposta = responder(entrada);
      entrada.contexto.entidades.length = 0;
      entrada.catalogo.operacoes.length = 0;
      entrada.pedido.retrato_id = "adulterado";
      return resposta;
    },
  });
  assert.deepEqual(relatorio.divergentes, []);
});

test("cenário malformado ou repetido é recusado antes de chamar o provedor", async () => {
  const [valido] = CENARIOS_LOTES;
  const propor = () => assert.fail("provedor não deve ser chamado");
  for (const cenarios of [
    [],
    [{ ...valido, texto: " " }],
    [{ ...valido, intencao: "duvida" }],
    [{ ...valido, esperado: { decisao: "recusado" } }],
    [{ ...valido, esperado: { decisao: "aceito", motivo: "x" } }],
    [{ ...valido, pedido: { provedor: "outro" } }],
  ]) await assert.rejects(() => avaliar(cenarios, { propor }), TypeError);
  await assert.rejects(() => avaliar([valido, valido], { propor }), /repetido/);
});
