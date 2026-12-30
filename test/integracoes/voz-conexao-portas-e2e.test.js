import assert from "node:assert/strict";
import test from "node:test";
import { criarLacoCadastroVoz, limitesDeVozDoAmbiente } from "../../src/composicao/voz-cadastro.js";
import { executarAcaoCadastro } from "../../src/aplicacao/casos-de-uso/voz/executar-acao-cadastro.js";
import { CONFIG, LIMITES, preparar, responder } from "../fixtures/voz-cadastro-cli.js";

const TEXTO = "conecte porta SAIDA do equipamento Teclado com porta ENTRADA do equipamento Amplificador";
const ROTEIRO = ["conexao_portas_conectar", {
  "equipamento-a": "Teclado", "porta-a": "SAIDA Teclado",
  "equipamento-b": "Amplificador", "porta-b": "ENTRADA Amplificador",
}, "fim"];
const regra = (permissao) => ({ papel: "tocador", permissao, contexto: "ev-voz", escopo: { alcance: "qualquer" } });

function equipamentos(banco) {
  for (const [id, nome, codigo, funcaoAudio] of [["teclado", "Teclado", "SAIDA", "saida"],
    ["amplificador", "Amplificador", "ENTRADA", "entrada"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, nome, tipo: "instrumento",
      portas: [{ codigo, nome: codigo, funcaoAudio }] });
  }
}

function lacoDe(banco) {
  return criarLacoCadastroVoz({ banco, limites: limitesDeVozDoAmbiente(LIMITES), limiteBytes: 65536,
    abrirRegistro: async () => async () => {} });
}

function instrumentarConexoes(banco, alterar) {
  const envolver = (vista) => ({ ...vista, conexoesPortas: { ...vista.conexoesPortas,
    alterar: (transformar) => alterar(transformar, () => vista.conexoesPortas.alterar(transformar)),
  } });
  return { ...envolver(banco), guardado: (...args) => envolver(banco.guardado(...args)) };
}

async function interpretar(laco, pessoa = "operador", roteiro = ROTEIRO) {
  const respostas = [...roteiro];
  return laco.interpretar({ config: CONFIG, pessoa, texto: TEXTO, autorizarJev: true, prazoMs: 5000, pedidoId: "portas" }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), respostas.shift())),
  });
}

test("VOZ-PORTAS: confirma e grava exatamente as extremidades ditas", async (t) => {
  const { banco } = await preparar(t);
  equipamentos(banco);
  const laco = lacoDe(banco);
  const escolha = await interpretar(laco);
  assert.ok(escolha.comando, JSON.stringify(escolha));
  const desafios = [];
  const resultado = await laco.executar(escolha.comando, undefined, undefined, async (desafio) => {
    desafios.push(desafio);
    return true;
  });
  assert.equal(resultado.estado, "concluido", JSON.stringify(resultado));
  assert.equal(desafios.length, 1);
  assert.deepEqual(desafios[0].parametros, { "equipamento-a": "teclado", "porta-a": "SAIDA",
    "equipamento-b": "amplificador", "porta-b": "ENTRADA", sentido: "desconhecido" });
  assert.deepEqual(banco.conexoesPortas.ler().conexoes, [{
    extremidadeA: { equipamento: "teclado", porta: "SAIDA" },
    extremidadeB: { equipamento: "amplificador", porta: "ENTRADA" }, sentidoSinal: "desconhecido",
  }]);
});

test("VOZ-PORTAS: confirmação ausente ou negada não grava", async (t) => {
  const { banco } = await preparar(t);
  equipamentos(banco);
  let tentativas = 0;
  const vigiado = instrumentarConexoes(banco, (_transformar, continuar) => { tentativas += 1; return continuar(); });
  const laco = lacoDe(vigiado);
  for (const confirmar of [undefined, async () => false]) {
    const escolha = await interpretar(laco);
    const resultado = await laco.executar(escolha.comando, undefined, undefined, confirmar);
    assert.equal(resultado.estado, "recusado");
    assert.deepEqual(banco.conexoesPortas.ler().conexoes, []);
  }
  assert.equal(tentativas, 0);
});

test("VOZ-PORTAS: oito pares explícitos são registrados sem valores fixos na aplicação", async (t) => {
  const { banco } = await preparar(t);
  const pares = Array.from({ length: 8 }, (_, indice) => [`AUX${indice + 1}`, `IN${indice + 13}`]);
  for (const [id, nome, tipo, lado] of [["mesa-teste", "Mesa Teste", "mesa_digital", 0],
    ["medusa-teste", "Medusa Teste", "medusa", 1]]) {
    banco.equipamentos.cadastrarEquipamento({ id, nome, tipo, portas: pares.map((par) => ({
      codigo: par[lado], nome: par[lado], funcaoAudio: lado === 0 ? "saida" : "entrada",
    })) });
  }
  const texto = pares.map(([aux, entrada]) =>
    `conecte porta ${aux} do equipamento Mesa Teste com porta ${entrada} do equipamento Medusa Teste`).join(", ");
  const respostas = pares.flatMap(([aux, entrada]) => ["conexao_portas_conectar", {
    "equipamento-a": "Mesa Teste", "porta-a": `${aux} Mesa Teste`,
    "equipamento-b": "Medusa Teste", "porta-b": `${entrada} Medusa Teste`,
  }]);
  respostas.push("fim");
  const laco = lacoDe(banco);
  const escolha = await laco.interpretar({ config: CONFIG, pessoa: "operador", texto, autorizarJev: true,
    prazoMs: 5000, pedidoId: "oito-pares" }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), respostas.shift())),
  });
  assert.ok(escolha.comando, JSON.stringify(escolha));
  const desafios = [];
  const resultado = await laco.executar(escolha.comando, undefined, undefined, async (desafio) => { desafios.push(desafio); return true; });
  assert.equal(resultado.estado, "concluido", JSON.stringify(resultado));
  assert.equal(desafios.length, pares.length);
  assert.deepEqual(desafios.map(({ parametros }) => parametros), pares.map(([aux, entrada]) => ({
    "equipamento-a": "mesa-teste", "porta-a": aux, "equipamento-b": "medusa-teste", "porta-b": entrada,
    sentido: "desconhecido",
  })));
  const conexoes = banco.conexoesPortas.ler().conexoes;
  assert.equal(conexoes.length, pares.length);
  for (const [aux, entrada] of pares) assert.ok(conexoes.some(({ extremidadeA, extremidadeB, sentidoSinal }) =>
    extremidadeA.equipamento === "mesa-teste" && extremidadeA.porta === aux
    && extremidadeB.equipamento === "medusa-teste" && extremidadeB.porta === entrada && sentidoSinal === "desconhecido"));
});

test("VOZ-PORTAS: revogação no limite da gravação impede a conexão", async (t) => {
  const { banco } = await preparar(t);
  equipamentos(banco);
  for (const permissao of ["gestao_conexao_portas_conectar", "ler_equipamento_id", "ler_equipamento_nome",
    "ler_equipamento_ativo", "ler_equipamento_modelo", "ler_porta_codigo", "ler_porta_equipamento"]) banco.acesso.conceder(regra(permissao));
  let tentativas = 0;
  const vigiado = instrumentarConexoes(banco, (_transformar, continuar) => {
    tentativas += 1;
    banco.acesso.revogar(regra("gestao_conexao_portas_conectar"));
    return continuar();
  });
  const laco = lacoDe(vigiado);
  const escolha = await interpretar(laco, "musico");
  assert.ok(escolha.comando, JSON.stringify(escolha));
  const resultado = await laco.executar(escolha.comando, undefined, undefined, async () => true);
  assert.equal(resultado.estado, "recusado", JSON.stringify(resultado));
  assert.equal(tentativas, 1);
  assert.deepEqual(banco.conexoesPortas.ler().conexoes, []);
});

test("VOZ-PORTAS: sem leitura do código não consulta nem oferece portas", async (t) => {
  const { banco } = await preparar(t);
  equipamentos(banco);
  for (const permissao of ["gestao_conexao_portas_conectar", "ler_equipamento_id", "ler_equipamento_nome",
    "ler_equipamento_ativo", "ler_equipamento_modelo", "ler_porta_equipamento"]) banco.acesso.conceder(regra(permissao));
  let leituras = 0;
  const vigiado = { ...banco, equipamentos: { ...banco.equipamentos, consultarEquipamento(...args) {
    leituras += 1;
    return banco.equipamentos.consultarEquipamento(...args);
  } } };
  const laco = lacoDe(vigiado);
  const respostas = ["conexao_portas_conectar", {}];
  const corpos = [];
  const escolha = await laco.interpretar({ config: CONFIG, pessoa: "musico", texto: TEXTO,
    autorizarJev: true, prazoMs: 5000, pedidoId: "porta-sem-leitura" }, {
    obterCredencial: () => "credencial-de-teste",
    fetchImpl: async (_url, { body }) => {
      corpos.push(JSON.parse(body));
      return Response.json(responder(corpos.at(-1), respostas.shift()));
    },
  });
  assert.equal(escolha.comando?.plano.estado, "duvida", JSON.stringify(escolha));
  let confirmacoes = 0;
  const resultado = await laco.executar(escolha.comando, undefined, undefined, () => { confirmacoes += 1; return true; });
  assert.equal(resultado.estado, "duvida");
  assert.equal(confirmacoes, 0);
  const pergunta = corpos.map((corpo) => corpo.questions["porta-a"]).find(Boolean);
  assert.ok(pergunta);
  assert.deepEqual(Object.keys(pergunta.criteria).filter((id) => /^r\d+$/u.test(id)), []);
  assert.equal(leituras, 0);
  assert.deepEqual(banco.conexoesPortas.ler().conexoes, []);
});

test("VOZ-PORTAS: perda da resposta após gravação não repete a conexão", async (t) => {
  const { banco } = await preparar(t);
  equipamentos(banco);
  let tentativas = 0;
  const vigiado = instrumentarConexoes(banco, (_transformar, continuar) => {
    tentativas += 1;
    const gravado = continuar();
    assert.equal(gravado.estado, "portas_conectadas");
    throw new Error("resposta perdida");
  });
  const laco = lacoDe(vigiado);
  const escolha = await interpretar(laco);
  const resultado = await laco.executar(escolha.comando, undefined, undefined, async () => true);
  assert.deepEqual([resultado.estado, resultado.motivo], ["falha", "resultado_desconhecido"]);
  assert.equal(tentativas, 1);
  assert.deepEqual(banco.conexoesPortas.ler().conexoes, [{
    extremidadeA: { equipamento: "teclado", porta: "SAIDA" },
    extremidadeB: { equipamento: "amplificador", porta: "ENTRADA" }, sentidoSinal: "desconhecido",
  }]);
});

test("VOZ-PORTAS: escopo de porta incompatível não chega ao despacho", async () => {
  let envios = 0;
  const referencia = (tipo, id, escopo = null) => ({ tipo, id, escopo });
  const resposta = await executarAcaoCadastro({ acao: { posicao: 1, operacao_id: "conexao_portas_conectar", parametros: {
    "equipamento-a": referencia("modelo.equipamento_consultavel", "teclado"),
    "porta-a": referencia("modelo.porta_equipamento", "SAIDA", "outro"),
    "equipamento-b": referencia("modelo.equipamento_consultavel", "amplificador"),
    "porta-b": referencia("modelo.porta_equipamento", "ENTRADA", "amplificador"),
  } }, criados: new Map() }, { vigente: () => true, permitido: () => true, despachar: () => { envios += 1; } });
  assert.deepEqual(resposta, { estado: "recusado", motivo: "porta_inexistente" });
  assert.equal(envios, 0);
});

test("VOZ-PORTAS: plano cruzado, omitido ou duplicado não confirma nem grava", async (t) => {
  const { banco } = await preparar(t);
  equipamentos(banco);
  for (const [id, nome, codigo] of [["baixo", "Baixo", "SAIDA2"], ["caixa", "Caixa", "ENTRADA2"]]) {
    banco.equipamentos.cadastrarEquipamento({ id, nome, tipo: "instrumento",
      portas: [{ codigo, nome: codigo, funcaoAudio: id === "baixo" ? "saida" : "entrada" }] });
  }
  const texto = `${TEXTO}, conecte porta SAIDA2 do equipamento Baixo com porta ENTRADA2 do equipamento Caixa`;
  const primeira = ROTEIRO[1];
  const segunda = { "equipamento-a": "Baixo", "porta-a": "SAIDA2 Baixo",
    "equipamento-b": "Caixa", "porta-b": "ENTRADA2 Caixa" };
  const cruzada = { ...primeira, "equipamento-b": "Caixa", "porta-b": "ENTRADA2 Caixa" };
  const inversa = { ...segunda, "equipamento-b": "Amplificador", "porta-b": "ENTRADA Amplificador" };
  let gravacoes = 0;
  const vigiado = instrumentarConexoes(banco, (_transformar, continuar) => { gravacoes += 1; return continuar(); });
  const laco = lacoDe(vigiado);
  for (const plano of [[cruzada, inversa], [primeira], [primeira, primeira]]) {
    const respostas = plano.flatMap((parametros) => ["conexao_portas_conectar", parametros]);
    respostas.push("fim");
    const escolha = await laco.interpretar({ config: CONFIG, pessoa: "operador", texto, autorizarJev: true,
      prazoMs: 5000, pedidoId: "pares-invalidos" }, {
      obterCredencial: () => "credencial-de-teste",
      fetchImpl: async (_url, { body }) => Response.json(responder(JSON.parse(body), respostas.shift())),
    });
    assert.equal(escolha.comando?.plano.estado, "duvida", JSON.stringify(escolha));
    let confirmacoes = 0;
    const resultado = await laco.executar(escolha.comando, undefined, undefined, () => { confirmacoes += 1; return true; });
    assert.equal(resultado.estado, "duvida");
    assert.equal(confirmacoes, 0);
    assert.equal(gravacoes, 0);
    assert.deepEqual(banco.conexoesPortas.ler().conexoes, []);
  }
});
