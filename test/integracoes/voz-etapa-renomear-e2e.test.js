import assert from "node:assert/strict";
import test from "node:test";
import { preparar } from "../fixtures/voz-cadastro-cli.js";

function instrumentarEtapas(banco, executar) {
  const envolver = (vista) => ({ ...vista, etapas: { ...vista.etapas,
    executar: (...args) => executar(args, () => vista.etapas.executar(...args)),
  } });
  return { ...envolver(banco), guardado: (...args) => envolver(banco.guardado(...args)) };
}

function criarEtapa(banco, evento, nome) {
  const { revisao } = banco.eventos.consultarEventoComRevisao(evento);
  const id = nome.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/gu, "").replace(/[^a-z0-9]+/gu, "-").replace(/^-|-$/gu, "");
  const resultado = banco.etapas.executar("criar", {
    evento, id, nome, encarnacao: revisao.encarnacao, revisao: revisao.contador,
  }, () => true);
  assert.equal(resultado.estado, "alterada");
  return id;
}

test("VOZ-ETAPA-RENOMEAR: renomeia a etapa indicada no evento dito", async (t) => {
  const c = await preparar(t);
  const id = criarEtapa(c.banco, "ev-voz", "Ensaio");
  const { resultado, corpos } = await c.falar([
    "evento_etapa_renomear", { evento: "evento ev-voz", id: "Ensaio evento ev-voz", nome: "Ministração" }, "fim",
  ], { frase: "no evento Evento ev-voz renomeie a etapa Ensaio para Ministração" });
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(c.banco.etapas.listar("ev-voz").find((etapa) => etapa.id === id), {
    id, evento: "ev-voz", nome: "Ministração",
  });
  const plano = corpos.find((corpo) => corpo.state.plano?.length)?.state.plano;
  assert.ok(plano);
  assert.match(plano[0].parametros.evento, /^r\d+$/u);
  assert.match(plano[0].parametros.id, /^r\d+$/u);
  assert.doesNotMatch(JSON.stringify(corpos), /"escopo"\s*:|"encarnacao"\s*:|"revisao"\s*:/u);
});

test("VOZ-ETAPA-RENOMEAR: homônimos são resolvidos dentro do evento dito", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  const idAtual = criarEtapa(c.banco, "ev-voz", "Ensaio");
  const idDestino = criarEtapa(c.banco, "culto-especial", "Ensaio");
  const atualAntes = c.banco.etapas.listar("ev-voz");
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { evento: "Culto especial", id: "Ensaio Culto especial", nome: "Oferta" }, "fim",
  ], { frase: "no evento Culto especial renomeie a etapa Ensaio para Oferta" });
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), atualAntes);
  assert.deepEqual(c.banco.etapas.listar("culto-especial").find((etapa) => etapa.id === idDestino), {
    id: idDestino, evento: "culto-especial", nome: "Oferta",
  });
  assert.equal(c.banco.etapas.listar("ev-voz").find((etapa) => etapa.id === idAtual).nome, "Ensaio");
});

test("VOZ-ETAPA-RENOMEAR: nome novo é o trecho completo após o delimitador", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  const id = criarEtapa(c.banco, "culto-especial", "Ensaio");
  const antes = c.banco.etapas.listar("culto-especial");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") envios += 1;
    return continuar();
  });
  for (const nome of ["Culto especial", "Voz"]) {
    const { resultado } = await c.falar([
      "evento_etapa_renomear", { evento: "Culto especial", id: "Ensaio Culto especial", nome }, "fim",
    ], { frase: "no evento Culto especial renomeie a etapa Ensaio para Voz e Louvor", cadastros });
    assert.notEqual(resultado.estado, "concluido");
    assert.equal(envios, 0);
    assert.deepEqual(c.banco.etapas.listar("culto-especial"), antes);
  }
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { evento: "Culto especial", id: "Ensaio Culto especial", nome: "Voz e Louvor" }, "fim",
  ], { frase: "no evento Culto especial renomeie a etapa Ensaio para Voz e Louvor", cadastros });
  assert.equal(resultado.estado, "concluido");
  assert.equal(envios, 1);
  assert.equal(c.banco.etapas.listar("culto-especial").find((etapa) => etapa.id === id).nome, "Voz e Louvor");
});

test("VOZ-ETAPA-RENOMEAR: sem concessão não escreve", async (t) => {
  const c = await preparar(t);
  criarEtapa(c.banco, "ev-voz", "Ensaio");
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") envios += 1;
    return continuar();
  });
  const { resultado, corpos } = await c.falar([
    "evento_etapa_renomear", { evento: "evento ev-voz", id: "Ensaio evento ev-voz", nome: "Ministração" }, "fim",
  ], { pessoa: "musico", frase: "no evento Evento ev-voz renomeie a etapa Ensaio para Ministração", cadastros });
  assert.deepEqual([resultado.estado, resultado.motivo, corpos.length, envios], ["recusado", "nada_concedido", 0, 0]);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
});

test("VOZ-ETAPA-RENOMEAR: evento não resolvido não cai no evento atual", async (t) => {
  const c = await preparar(t);
  criarEtapa(c.banco, "ev-voz", "Ensaio");
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") envios += 1;
    return continuar();
  });
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { nome: "Ministração" }, "fim",
  ], { frase: "no evento Festival inexistente renomeie a etapa Ensaio para Ministração", cadastros });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["duvida", "alvo_indefinido", 0]);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
});

test("VOZ-ETAPA-RENOMEAR: etapa não citada não é escolhida pelo nome do evento ou novo nome", async (t) => {
  const c = await preparar(t);
  criarEtapa(c.banco, "ev-voz", "Ensaio");
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") envios += 1;
    return continuar();
  });
  const { resultado, corpos } = await c.falar([
    "evento_etapa_renomear", { evento: "evento ev-voz", nome: "Ensaio" }, "fim",
  ], { frase: "no evento Evento ev-voz renomeie a etapa para Ensaio", cadastros });
  assert.notEqual(resultado.estado, "concluido");
  assert.equal(envios, 0);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
  const pergunta = corpos.map((corpo) => corpo.questions.id).find(Boolean);
  assert.ok(pergunta, "a pergunta do alvo deve ter sido enviada");
  assert.deepEqual(Object.keys(pergunta.criteria).filter((chave) => /^r\d+$/u.test(chave)), []);
});

test("VOZ-ETAPA-RENOMEAR: troca da origem no limite da escrita impede a alteração", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  criarEtapa(c.banco, "culto-especial", "Ensaio");
  const antes = c.banco.etapas.listar("culto-especial");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") { envios += 1; c.banco.calendario.selecionar("culto-especial"); }
    return continuar();
  });
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { evento: "Culto especial", id: "Ensaio Culto especial", nome: "Oferta" }, "fim",
  ], { frase: "no evento Culto especial renomeie a etapa Ensaio para Oferta", cadastros });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["recusado", "acesso_negado", 1]);
  assert.deepEqual(c.banco.etapas.listar("culto-especial"), antes);
});

test("VOZ-ETAPA-RENOMEAR: revogação na escrita impede a alteração", async (t) => {
  const c = await preparar(t);
  criarEtapa(c.banco, "ev-voz", "Ensaio");
  const regra = (permissao) => ({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  for (const permissao of ["gestao_evento_etapa_renomear", "ler_evento_padrao", "ler_evento_nome", "ler_evento_id",
    "ler_etapa_nome", "ler_etapa_evento"]) c.banco.acesso.conceder(regra(permissao));
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") { envios += 1; c.banco.acesso.revogar(regra("gestao_evento_etapa_renomear")); }
    return continuar();
  });
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { evento: "evento ev-voz", id: "Ensaio evento ev-voz", nome: "Ministração" }, "fim",
  ], { pessoa: "musico", frase: "no evento Evento ev-voz renomeie a etapa Ensaio para Ministração", cadastros });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["recusado", "acesso_negado", 1]);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
});

test("VOZ-ETAPA-RENOMEAR: sem leitura do nome não oferece a etapa nem escreve", async (t) => {
  const c = await preparar(t);
  criarEtapa(c.banco, "ev-voz", "Ensaio");
  const regra = (permissao) => ({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  for (const permissao of ["gestao_evento_etapa_renomear", "ler_evento_padrao", "ler_evento_nome", "ler_evento_id",
    "ler_etapa_id", "ler_etapa_evento"]) c.banco.acesso.conceder(regra(permissao));
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") envios += 1;
    return continuar();
  });
  const { resultado, corpos } = await c.falar([
    "evento_etapa_renomear", { evento: "evento ev-voz", nome: "Ministração" }, "fim",
  ], { pessoa: "musico", frase: "no evento Evento ev-voz renomeie a etapa Ensaio para Ministração", cadastros });
  assert.notEqual(resultado.estado, "concluido");
  assert.equal(envios, 0);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
  const pergunta = corpos.map((corpo) => corpo.questions.id).find(Boolean);
  assert.ok(pergunta, "a pergunta do alvo deve ter sido enviada");
  assert.deepEqual(Object.keys(pergunta.criteria).filter((chave) => /^r\d+$/u.test(chave)), []);
});

test("VOZ-ETAPA-RENOMEAR: conflito de revisão não reenfileira a escrita", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  criarEtapa(c.banco, "culto-especial", "Ensaio");
  const antes = c.banco.etapas.listar("culto-especial");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "renomear") {
      envios += 1;
      c.banco.eventos.atualizarEvento("culto-especial", { nome: "Culto atualizado" });
    }
    return continuar();
  });
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { evento: "Culto especial", id: "Ensaio Culto especial", nome: "Oferta" }, "fim",
  ], { frase: "no evento Culto especial renomeie a etapa Ensaio para Oferta", cadastros });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["recusado", "conflito_revisao", 1]);
  assert.deepEqual(c.banco.etapas.listar("culto-especial"), antes);
});

test("VOZ-ETAPA-RENOMEAR: perda da resposta após escrita não provoca reenvio", async (t) => {
  const c = await preparar(t);
  const id = criarEtapa(c.banco, "ev-voz", "Ensaio");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] !== "renomear") return continuar();
    envios += 1;
    const gravado = continuar();
    assert.equal(gravado.estado, "alterada");
    throw new Error("resposta perdida");
  });
  const { resultado } = await c.falar([
    "evento_etapa_renomear", { evento: "evento ev-voz", id: "Ensaio evento ev-voz", nome: "Ministração" }, "fim",
  ], { frase: "no evento Evento ev-voz renomeie a etapa Ensaio para Ministração", cadastros });
  assert.notEqual(resultado.estado, "concluido");
  assert.equal(envios, 1);
  assert.equal(c.banco.etapas.listar("ev-voz").find((etapa) => etapa.id === id).nome, "Ministração");
});
