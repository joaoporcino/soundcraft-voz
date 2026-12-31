import assert from "node:assert/strict";
import test from "node:test";
import { preparar } from "../fixtures/voz-cadastro-cli.js";

function instrumentarEtapas(banco, executar) {
  const envolver = (vista) => ({ ...vista, etapas: { ...vista.etapas,
    executar: (...args) => executar(args, () => vista.etapas.executar(...args)),
  } });
  return { ...envolver(banco), guardado: (...args) => envolver(banco.guardado(...args)) };
}

test("VOZ-ETAPA-CRIAR: cria etapa no evento autorizado com nome e revisão locais", async (t) => {
  const c = await preparar(t);
  const antes = c.banco.etapas.listar("ev-voz");
  const { resultado } = await c.falar(["evento_etapa_criar", { evento: "Evento ev-voz", nome: "Passagem" }, "fim"], {
    frase: "no Evento ev-voz crie a etapa Passagem",
  });
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), [
    { id: "passagem", evento: "ev-voz", nome: "Passagem" }, ...antes,
  ]);
});

test("VOZ-ETAPA-CRIAR: sem concessão não cria etapa", async (t) => {
  const c = await preparar(t);
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "criar") envios += 1;
    return continuar();
  });
  const { resultado, corpos } = await c.falar(["evento_etapa_criar", { evento: "Evento ev-voz", nome: "Passagem" }, "fim"], {
    pessoa: "musico", frase: "no Evento ev-voz crie a etapa Passagem", cadastros,
  });
  assert.deepEqual([resultado.estado, resultado.motivo, corpos.length, envios], ["recusado", "nada_concedido", 0, 0]);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
});

test("VOZ-ETAPA-CRIAR: evento dito é o destino mesmo quando outro está em uso", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  const antes = c.banco.etapas.listar("ev-voz");
  const destinoAntes = c.banco.etapas.listar("culto-especial");
  const { resultado, corpos } = await c.falar(["evento_etapa_criar", { evento: "Culto especial", nome: "Coral Infantil" }, "fim"], {
    frase: "no Culto especial crie a etapa Coral Infantil",
  });
  assert.equal(resultado.estado, "concluido");
  assert.doesNotMatch(JSON.stringify(corpos), /"culto-especial"|"coral-infantil"|"encarnacao"|"revisao"\s*:/u);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
  assert.deepEqual(c.banco.etapas.listar("culto-especial"), [
    { id: "coral-infantil", evento: "culto-especial", nome: "Coral Infantil" }, ...destinoAntes,
  ]);
});

test("VOZ-ETAPA-CRIAR: evento não resolvido nunca é substituído pelo atual", async (t) => {
  const c = await preparar(t);
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "criar") envios += 1;
    return continuar();
  });
  const { resultado } = await c.falar(["evento_etapa_criar", { nome: "Coral" }, "fim"], {
    frase: "no Festival inexistente crie a etapa Coral", cadastros,
  });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["duvida", "alvo_indefinido", 0]);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
});

test("VOZ-ETAPA-CRIAR: revisão alterada no destino recusa sem criar ou reenviar", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  const antes = c.banco.etapas.listar("culto-especial");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "criar") {
      envios += 1;
      c.banco.eventos.atualizarEvento("culto-especial", { nome: "Culto alterado" });
    }
    return continuar();
  });
  const { resultado } = await c.falar(["evento_etapa_criar", { evento: "Culto especial", nome: "Coral" }, "fim"], {
    frase: "no Culto especial crie a etapa Coral", cadastros,
  });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["recusado", "conflito_revisao", 1]);
  assert.deepEqual(c.banco.etapas.listar("culto-especial"), antes);
});

test("VOZ-ETAPA-CRIAR: troca da origem no limite da escrita impede a criação", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  const antes = c.banco.etapas.listar("culto-especial");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "criar") {
      envios += 1;
      c.banco.calendario.selecionar("culto-especial");
    }
    return continuar();
  });
  const { resultado } = await c.falar(["evento_etapa_criar", { evento: "Culto especial", nome: "Coral" }, "fim"], {
    frase: "no Culto especial crie a etapa Coral", cadastros,
  });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["recusado", "acesso_negado", 1]);
  assert.deepEqual(c.banco.etapas.listar("culto-especial"), antes);
});

test("VOZ-ETAPA-CRIAR: revogação da concessão no limite da escrita impede a criação", async (t) => {
  const c = await preparar(t);
  const regra = (permissao) => ({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });
  for (const permissao of ["gestao_evento_etapa_criar", "ler_evento_padrao", "ler_evento_nome"]) {
    c.banco.acesso.conceder(regra(permissao));
  }
  const antes = c.banco.etapas.listar("ev-voz");
  let envios = 0;
  const cadastros = instrumentarEtapas(c.banco, (args, continuar) => {
    if (args[0] === "criar") {
      envios += 1;
      c.banco.acesso.revogar(regra("gestao_evento_etapa_criar"));
    }
    return continuar();
  });
  const { resultado } = await c.falar(["evento_etapa_criar", { evento: "Evento ev-voz", nome: "Coral" }, "fim"], {
    pessoa: "musico", frase: "no Evento ev-voz crie a etapa Coral", cadastros,
  });
  assert.deepEqual([resultado.estado, resultado.motivo, envios], ["recusado", "acesso_negado", 1]);
  assert.deepEqual(c.banco.etapas.listar("ev-voz"), antes);
});

test("VOZ-ETAPA-CRIAR: referência à etapa nova não pode trocar homônima de outro evento", async (t) => {
  const c = await preparar(t);
  c.banco.eventos.criarEvento({ id: "culto-especial", nome: "Culto especial" });
  const revisao = c.banco.eventos.consultarEventoComRevisao("ev-voz").revisao;
  assert.equal(c.banco.etapas.executar("criar", {
    evento: "ev-voz", id: "coral", nome: "Coral", encarnacao: revisao.encarnacao, revisao: revisao.contador,
  }, () => true).estado, "alterada");
  const antesAtual = c.banco.etapas.atual("ev-voz");
  const antesDestino = c.banco.etapas.listar("culto-especial");
  const { resultado } = await c.falar([
    "evento_etapa_criar", { evento: "Culto especial", nome: "Coral" },
    "evento_etapa_trocar", { id: { chave: "a1" } }, "fim",
  ], { frase: "no Culto especial crie a etapa Coral e troque para ela" });
  assert.notEqual(resultado.estado, "concluido");
  assert.deepEqual(c.banco.etapas.atual("ev-voz"), antesAtual);
  assert.deepEqual(c.banco.etapas.listar("culto-especial"), antesDestino);
});
