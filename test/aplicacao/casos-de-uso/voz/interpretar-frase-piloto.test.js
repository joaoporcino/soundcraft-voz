import test from "node:test";
import assert from "node:assert/strict";
import {
  interpretarFrasePiloto, montarCatalogoPiloto,
} from "../../../../src/aplicacao/casos-de-uso/voz/interpretar-frase-piloto.js";

function config() {
  return {
    mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Ana Souza", aux_retorno: 3, canal_microfone: 19, canal_usb: 29 }],
    fontes: [{ canal: 4, nomes: ["violão", "viola"] }, { canal: 7, nomes: ["baixo"] }],
    travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
}

/** Provedor Choice simulado que registra as requisições e responde com a escolha indicada. */
function provedor(escolha) {
  const chamadas = [];
  const consultar = async (requisicao, opcoes) => {
    chamadas.push({ requisicao, opcoes });
    return { answers: { comando: { type: "choice", choice: escolha } } };
  };
  return { consultar, chamadas };
}

const entrada = (texto = "aumenta o violão no meu retorno") => ({ config: config(), pessoa: "ana", texto, autorizado: true });

test("o catálogo oferece cada intenção por fonte configurada, desfazer, sem_comando e duvida", () => {
  const { questions, expectativas, comandos } = montarCatalogoPiloto({ fontes: config().fontes, pessoa: "ana" });
  assert.deepEqual(expectativas, [{ id: "comando", opcoes: [
    "aumentar_4", "diminuir_4", "mutar_4", "desmutar_4",
    "aumentar_7", "diminuir_7", "mutar_7", "desmutar_7",
    "desfazer", "sem_comando", "duvida",
  ] }]);
  assert.equal(questions.comando.type, "choice");
  assert.match(questions.comando.criteria.aumentar_4, /violão ou viola/);
  assert.match(questions.comando.criteria.mutar_7, /baixo/);
  assert.deepEqual(comandos.get("mutar_7"), { intencao: "mutar", pessoa: "ana", fonte: 7 });
});

test("envia só a frase e o catálogo, sem nome da pessoa, endereço da mesa, AUX ou canais de captura", async () => {
  const { consultar, chamadas } = provedor("aumentar_4");
  await interpretarFrasePiloto(entrada(), { consultar });
  assert.equal(chamadas.length, 1);
  const { requisicao } = chamadas[0];
  assert.deepEqual(requisicao.state, { pedido: "aumenta o violão no meu retorno" });
  const enviado = JSON.stringify(requisicao);
  for (const proibido of ["Ana", "mesa.invalid", "aux", "29", "19"]) assert.equal(enviado.includes(proibido), false, proibido);
});

test("cada escolha do catálogo vira o comando tipado com pessoa e canal da configuração", async () => {
  const casos = [
    ["aumentar_4", { intencao: "aumentar", pessoa: "ana", fonte: 4 }],
    ["diminuir_7", { intencao: "diminuir", pessoa: "ana", fonte: 7 }],
    ["mutar_4", { intencao: "mutar", pessoa: "ana", fonte: 4 }],
    ["desmutar_7", { intencao: "desmutar", pessoa: "ana", fonte: 7 }],
    ["desfazer", { intencao: "desfazer", pessoa: "ana" }],
  ];
  for (const [escolha, comando] of casos) {
    assert.deepEqual(await interpretarFrasePiloto(entrada(), provedor(escolha)), { estado: "comando", comando }, escolha);
  }
});

test("sem_comando e duvida não produzem comando", async () => {
  assert.deepEqual(await interpretarFrasePiloto(entrada("que música linda"), provedor("sem_comando")), { estado: "sem_comando" });
  assert.deepEqual(await interpretarFrasePiloto(entrada("aumenta aquilo"), provedor("duvida")), { estado: "duvida" });
});

test("frase vazia, pessoa desconhecida e falta de autorização encerram sem chamar o provedor", async () => {
  const { consultar, chamadas } = provedor("aumentar_4");
  assert.deepEqual(await interpretarFrasePiloto(entrada("   "), { consultar }), { estado: "frase_vazia" });
  assert.deepEqual(await interpretarFrasePiloto({ ...entrada(), texto: undefined }, { consultar }), { estado: "frase_vazia" });
  assert.deepEqual(await interpretarFrasePiloto({ ...entrada(), pessoa: "bia" }, { consultar }), { estado: "pessoa_desconhecida" });
  assert.deepEqual(await interpretarFrasePiloto({ ...entrada(), autorizado: "sim" }, { consultar }), { estado: "provedor_nao_autorizado" });
  assert.equal(chamadas.length, 0);
});

test("falha do provedor e escolha fora do catálogo da pessoa resultam em falha_provedor", async () => {
  const falha = { consultar: async () => { throw new Error("jev_transport_error"); } };
  assert.deepEqual(await interpretarFrasePiloto(entrada(), falha), { estado: "falha_provedor" });
  assert.deepEqual(await interpretarFrasePiloto(entrada(), provedor("aumentar_9")), { estado: "falha_provedor" });
  assert.deepEqual(await interpretarFrasePiloto(entrada(), { consultar: async () => ({}) }), { estado: "falha_provedor" });
});

test("cancelamento antes da chamada não consulta e resposta após cancelamento é descartada", async () => {
  const antes = new AbortController();
  antes.abort();
  const { consultar, chamadas } = provedor("aumentar_4");
  assert.deepEqual(await interpretarFrasePiloto(entrada(), { consultar, sinal: antes.signal }), { estado: "cancelado" });
  assert.equal(chamadas.length, 0);

  const durante = new AbortController();
  const tardia = async (requisicao, { signal }) => {
    assert.equal(signal, durante.signal);
    durante.abort();
    return { answers: { comando: { type: "choice", choice: "aumentar_4" } } };
  };
  assert.deepEqual(await interpretarFrasePiloto(entrada(), { consultar: tardia, sinal: durante.signal }), { estado: "cancelado" });
});
