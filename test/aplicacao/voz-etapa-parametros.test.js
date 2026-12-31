import assert from "node:assert/strict";
import test from "node:test";
import { PARAMETROS_LOCAIS } from "../../src/aplicacao/casos-de-uso/voz/apoio/parametros-locais-cadastro.js";
import { motivoDaDuvidaNoCadastro } from "../../src/aplicacao/casos-de-uso/voz/apoio/guarda-cadastro.js";

test("VOZ-ETAPA-RENOMEAR: guarda confere nome completo e separa próximo pedido", () => {
  const frase = "no evento Culto renomeie a etapa Ensaio para Voz e Louvor, crie pessoa Ana";
  const acao = (nome) => [{ operacao_id: "evento_etapa_renomear", parametros: { nome } }];
  assert.equal(motivoDaDuvidaNoCadastro(frase, acao("Voz e Louvor")), null);
  assert.equal(motivoDaDuvidaNoCadastro(frase, acao("Culto")), "duvida");
  assert.equal(motivoDaDuvidaNoCadastro(frase, acao("Voz")), "duvida");
  assert.equal(motivoDaDuvidaNoCadastro(frase, acao("Ana")), "duvida");
});
import { executarAcaoCadastro } from "../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js";
import { criarCatalogoGestaoCadastros } from "../../src/aplicacao/operacoes/catalogo-gestao-cadastros.js";
import { projetarOperacoesHarness } from "../../src/harness/projetar-catalogo.js";
import { listarCandidatosCadastro } from "../../src/aplicacao/casos-de-uso/voz/listar-candidatos-cadastro.js";

test("VOZ-ETAPA-PARAMETROS: resolve evento, identidade e revisão localmente", () => {
  const portas = {
    eventoAtual: () => "culto",
    eventoComRevisao: (id) => id === "culto" ? { evento: { id }, revisao: { encarnacao: 2, contador: 4 } } : undefined,
    etapas: () => [{ id: "louvor", nome: "Louvor" }],
  };
  assert.deepEqual(PARAMETROS_LOCAIS.evento_etapa_criar({ evento: "culto", nome: "Passagem" }, portas), {
    parametros: { evento: "culto", id: "passagem", nome: "Passagem", encarnacao: 2, revisao: 4 },
  });
  assert.equal(PARAMETROS_LOCAIS.evento_etapa_criar({ evento: "ausente", nome: "Passagem" }, portas).motivo,
    "evento_nao_encontrado");
  assert.equal(PARAMETROS_LOCAIS.evento_etapa_criar({ evento: "culto", nome: "Louvor" }, portas).motivo, "nome_duplicado");
  assert.equal(PARAMETROS_LOCAIS.evento_etapa_criar({ nome: "Passagem" }, portas).motivo, "evento_nao_informado");
  assert.equal(PARAMETROS_LOCAIS.evento_etapa_criar({ evento: "culto", nome: "Passagem" }, {
    ...portas, eventoComRevisao: () => ({ evento: {}, revisao: { encarnacao: 2 } }),
  }).motivo, "revisao_invalida");
});

test("VOZ-ETAPA-PARAMETROS: evento mencionado não é substituído silenciosamente pelo atual", () => {
  const acoes = [{ operacao_id: "evento_etapa_criar", parametros: { nome: "Passagem" } }];
  assert.equal(motivoDaDuvidaNoCadastro("crie a etapa Passagem no culto", acoes, [], ["culto"]), "duvida");
});

test("VOZ-ETAPA-PARAMETROS: conflito de revisão não reenvia a criação", async () => {
  const chamadas = [];
  const resposta = await executarAcaoCadastro({
    acao: { posicao: 1, operacao_id: "evento_etapa_criar", parametros: { evento: "culto", nome: "Passagem" } }, criados: new Map(),
  }, {
    vigente: () => true, permitido: () => true, eventoAtual: () => "culto", etapas: () => [],
    eventoComRevisao: () => ({ evento: { id: "culto" }, revisao: { encarnacao: 2, contador: 4 } }),
    despachar: async (operacao, parametros) => { chamadas.push({ operacao, parametros }); return { motivo: "conflito_revisao" }; },
  });
  assert.deepEqual(resposta, { estado: "recusado", motivo: "conflito_revisao" });
  assert.deepEqual(chamadas, [{ operacao: "evento_etapa_criar", parametros: {
    evento: "culto", id: "passagem", nome: "Passagem", encarnacao: 2, revisao: 4,
  } }]);
});

test("VOZ-ETAPA-PARAMETROS: origem obsoleta durante autorização impede despacho", async () => {
  let vigente = true;
  let envios = 0;
  const resposta = await executarAcaoCadastro({
    acao: { posicao: 1, operacao_id: "evento_etapa_criar", parametros: { evento: "culto", nome: "Coral" } },
    criados: new Map(),
  }, {
    vigente: () => vigente, permitido: () => { vigente = false; return true; },
    despachar: () => { envios += 1; return { sucesso: true }; },
  });
  assert.deepEqual(resposta, { estado: "recusado", motivo: "contexto_obsoleto" });
  assert.equal(envios, 0);
});

test("VOZ-ETAPA-PARAMETROS: etapa criada não é oferecida como referência sem escopo de evento", () => {
  const registro = criarCatalogoGestaoCadastros().find(({ id }) => id === "evento_etapa_criar");
  const [projetada] = projetarOperacoesHarness([registro]);
  assert.equal(projetada.cria, undefined);
  assert.deepEqual(projetada.parametros.map(({ nome }) => nome), ["evento", "nome"]);
  assert.equal(projetada.parametros.find(({ nome }) => nome === "evento").obrigatorio, true);
});

test("VOZ-ETAPA-RENOMEAR: candidatos preservam evento e exigem autorização dos campos usados", () => {
  const listar = listarCandidatosCadastro({
    eventos: { listarEventos: () => [{ id: "a", nome: "Culto A" }, { id: "b", nome: "Culto B" }] },
    etapas: () => [{ id: "ensaio", nome: "Ensaio" }],
  });
  const campos = new Set(["nome", "etapa.evento", "evento.id", "evento.nome", "evento.padrao"]);
  assert.deepEqual(listar("modelo.etapa_em_evento", campos), [
    { id: "ensaio", escopo: "a", rotulo: "Ensaio — Culto A", rotuloEtapa: "Ensaio", rotuloEvento: "Culto A" },
    { id: "ensaio", escopo: "b", rotulo: "Ensaio — Culto B", rotuloEtapa: "Ensaio", rotuloEvento: "Culto B" },
  ]);
  campos.delete("evento.nome");
  assert.deepEqual(listar("modelo.etapa_em_evento", campos), []);
  campos.add("evento.nome");
  campos.delete("nome");
  campos.add("id");
  assert.deepEqual(listar("modelo.etapa_em_evento", campos), []);
});

test("VOZ-ETAPA-RENOMEAR: etapa de outro evento nunca chega ao despacho", async () => {
  let envios = 0;
  const resposta = await executarAcaoCadastro({
    acao: { posicao: 1, operacao_id: "evento_etapa_renomear", parametros: {
      evento: { tipo: "modelo.evento", id: "a", escopo: null },
      id: { tipo: "modelo.etapa_em_evento", id: "ensaio", escopo: "b" }, nome: "Novo",
    } }, criados: new Map(),
  }, { vigente: () => true, permitido: () => true, despachar: () => { envios += 1; } });
  assert.deepEqual(resposta, { estado: "recusado", motivo: "etapa_nao_encontrada" });
  assert.equal(envios, 0);
});
