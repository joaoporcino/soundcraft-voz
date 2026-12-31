import test from "node:test";
import assert from "node:assert/strict";
import { resolverReferenciasAcoes } from "../../src/harness/resolver-referencias-acoes.js";

function fixtures() {
  const contexto = {
    entidades: [
      { ref: { tipo: "modelo.canal", id: "ch-3", escopo: "mesa-A" }, atributos: { nome: "Voz" } },
      { ref: { tipo: "modelo.saida_digital", id: "aux-2", escopo: "mesa-A" }, atributos: { nome: "AUX 2" } },
    ],
  };
  const catalogo = {
    operacoes: [
      {
        id: "som.envio",
        parametros: [
          { nome: "canal", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.canal" } },
          { nome: "saida", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.saida_digital" } },
          { nome: "variacao", tipo: "numero", obrigatorio: true },
          { nome: "etiqueta", tipo: "texto", obrigatorio: false },
        ],
      },
    ],
  };
  const acoes = [{
    posicao: 1,
    operacao_id: "som.envio",
    parametros: {
      canal: { tipo: "modelo.canal", id: "ch-3", escopo: "mesa-A" },
      saida: { tipo: "modelo.saida_digital", id: "aux-2", escopo: "mesa-A" },
      variacao: -5,
      etiqueta: { tipo: "objeto-livre", id: "sem-resolucao" },
    },
  }];
  return { acoes, catalogo, contexto };
}

test("resolve todas as referências tipadas e deixa os demais parâmetros fora do escopo", () => {
  const { acoes, catalogo, contexto } = fixtures();
  const resolucao = resolverReferenciasAcoes(acoes, catalogo, contexto);
  assert.equal(resolucao.valido, true);
  assert.deepEqual(resolucao.acoes[0].referencias.map(({ parametro, entidade }) => [parametro, entidade.ref.tipo]), [
    ["canal", "modelo.canal"],
    ["saida", "modelo.saida_digital"],
  ]);
  assert.deepEqual(acoes[0].parametros.etiqueta, { tipo: "objeto-livre", id: "sem-resolucao" });
});

test("falha fechada se uma referência obrigatória estiver ausente ou tiver tipo divergente", () => {
  const { acoes, catalogo, contexto } = fixtures();
  const semCanal = structuredClone(acoes);
  delete semCanal[0].parametros.canal;
  assert.equal(resolverReferenciasAcoes(semCanal, catalogo, contexto).erro, "referencia_obrigatoria_ausente");

  const tipoErrado = structuredClone(acoes);
  tipoErrado[0].parametros.canal.tipo = "modelo.pessoa";
  assert.equal(resolverReferenciasAcoes(tipoErrado, catalogo, contexto).erro, "tipo_referencia_divergente");
});

test("falha fechada para referência ausente ou ambígua no retrato", () => {
  const { acoes, catalogo, contexto } = fixtures();
  const ausente = structuredClone(acoes);
  ausente[0].parametros.canal.id = "ch-99";
  assert.equal(resolverReferenciasAcoes(ausente, catalogo, contexto).erro, "referencia_nao_resolvida");

  const duplicada = structuredClone(contexto);
  duplicada.entidades.push(structuredClone(duplicada.entidades[0]));
  assert.equal(resolverReferenciasAcoes(acoes, catalogo, duplicada).erro, "referencia_ambigua");
});

test("falha para operação ausente ou duplicada no catálogo", () => {
  const { acoes, catalogo, contexto } = fixtures();
  assert.equal(resolverReferenciasAcoes(acoes, { operacoes: [] }, contexto).erro, "operacao_nao_resolvida");
  assert.equal(resolverReferenciasAcoes(acoes, {
    operacoes: [catalogo.operacoes[0], structuredClone(catalogo.operacoes[0])],
  }, contexto).erro, "operacao_ambigua");
});

test("falha fechada na lista inteira e não devolve resoluções parciais", () => {
  const { acoes, catalogo, contexto } = fixtures();
  const duasAcoes = [...structuredClone(acoes), {
    ...structuredClone(acoes[0]),
    posicao: 2,
    parametros: { ...structuredClone(acoes[0].parametros), canal: { tipo: "modelo.canal", id: "missing", escopo: "mesa-A" } },
  }];
  const resultado = resolverReferenciasAcoes(duasAcoes, catalogo, contexto);
  assert.deepEqual(resultado, {
    valido: false,
    erro: "referencia_nao_resolvida",
    posicao: 2,
    parametro: "canal",
  });
});

test("rejeita posição fora de sequência e catálogo de parâmetros malformado", () => {
  const { acoes, catalogo, contexto } = fixtures();
  assert.equal(resolverReferenciasAcoes([{ ...acoes[0], posicao: 2 }], catalogo, contexto).erro, "acao_invalida");
  const malformado = structuredClone(catalogo);
  malformado.operacoes[0].parametros[0].obrigatorio = "sim";
  assert.equal(resolverReferenciasAcoes(acoes, malformado, contexto).erro, "obrigatoriedade_referencia_invalida");
});

test("não altera ações, catálogo ou contexto", () => {
  const { acoes, catalogo, contexto } = fixtures();
  const originals = structuredClone({ acoes, catalogo, contexto });
  resolverReferenciasAcoes(acoes, catalogo, contexto);
  assert.deepEqual({ acoes, catalogo, contexto }, originals);
});

test("VOZ-REFERENCIA: equipamento criado serve à consulta, mas não ao tipo inverso ou outra operação", () => {
  const criar = { id: "equipamento_cadastrar", cria: "modelo.equipamento", parametros: [] };
  const consulta = { id: "equipamento_consultar", parametros: [
    { nome: "id", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.equipamento_consultavel" } },
  ] };
  const acao = (operacao_id, tipo) => ({ posicao: 2, operacao_id, parametros: { id: { tipo, acao: 1 } } });
  const origem = { posicao: 1, operacao_id: criar.id, parametros: {} };
  const contexto = { entidades: [] };
  const catalogo = { operacoes: [criar, consulta] };
  const boa = resolverReferenciasAcoes([origem, acao(consulta.id, "modelo.equipamento_consultavel")], catalogo, contexto);
  assert.equal(boa.valido, true);
  assert.equal(boa.acoes[1].referencias[0].acao, 1);

  const outra = { ...consulta, id: "equipamento_alterar" };
  const indevida = resolverReferenciasAcoes([origem, acao(outra.id, "modelo.equipamento_consultavel")],
    { operacoes: [criar, outra] }, contexto);
  assert.equal(indevida.erro, "referencia_a_acao_incompativel");

  const criadorInvertido = { ...criar, cria: "modelo.equipamento_consultavel" };
  const escrita = { ...consulta, id: "equipamento_alterar", parametros: [
    { nome: "id", tipo: "referencia", obrigatorio: true, restricoes: { tipo: "modelo.equipamento" } },
  ] };
  const inversa = resolverReferenciasAcoes([origem, acao(escrita.id, "modelo.equipamento")],
    { operacoes: [criadorInvertido, escrita] }, contexto);
  assert.equal(inversa.erro, "referencia_a_acao_incompativel");
});
