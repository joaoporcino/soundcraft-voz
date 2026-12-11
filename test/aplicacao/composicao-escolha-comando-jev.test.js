import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarPilotoVozSimulado } from "../../src/aplicacao/composicao-retorno-simulado.js";
import { escolherComandoPessoaJev } from "../../src/aplicacao/composicao-escolha-comando-jev.js";

function config(fontes = [{ canal: 4, nomes: ["violão"] }]) {
  return {
    mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
    pessoas: [{ id: "ana", nome: "Ana", aux_retorno: 3 }],
    fontes,
    travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  };
}

const escolha = (choice) => Response.json({ answers: { comando: { type: "choice", choice } }, model: "jev-latest", usage: {} });
const pedido = (extras = {}) => ({
  config: config(), pessoa: "ana", texto: "mais violão", autorizarJev: true, prazoMs: 1000, ...extras,
});
const dependencias = (fetchImpl) => ({ fetchImpl, obterCredencial: async () => "credencial-ficticia" });

test("interpreta pelo transporte Jev com uma chamada autenticada e devolve o comando", async () => {
  const chamadas = [];
  const resultado = await escolherComandoPessoaJev(pedido(), dependencias(async (url, init) => {
    chamadas.push({ url, init });
    return escolha("aumentar_4");
  }));
  assert.deepEqual(resultado, { estado: "comando", comando: { intencao: "aumentar", pessoa: "ana", fonte: 4 } });
  assert.equal(chamadas.length, 1);
  const { url, init } = chamadas[0];
  assert.equal(url, "https://api.typesafe.ai/v1/systemone");
  assert.equal(init.headers.Authorization, "Bearer credencial-ficticia");
  const corpo = JSON.parse(init.body);
  assert.equal(corpo.model, "jev-latest");
  assert.deepEqual(corpo.state, { pedido: "mais violão" });
  assert.deepEqual(Object.keys(corpo.questions), ["comando"]);
  assert.equal(corpo.questions.comando.type, "choice");
  assert.deepEqual(Object.keys(corpo.questions.comando.criteria), [
    "aumentar_4", "diminuir_4", "mutar_4", "desmutar_4", "desfazer", "sem_comando", "duvida",
  ]);
  assert.match(corpo.questions.comando.criteria.aumentar_4, /violão/);
  assert.equal(init.body.includes("credencial-ficticia"), false);
});

test("configuração inválida não chama o provedor", async () => {
  let chamadas = 0;
  const resultado = await escolherComandoPessoaJev(pedido({ config: { ...config(), fontes: [] } }),
    dependencias(async () => { chamadas += 1; return escolha("aumentar_4"); }));
  assert.deepEqual(resultado, { estado: "configuracao_invalida" });
  assert.equal(chamadas, 0);
});

test("HTTP de erro e escolha fora das opções enviadas resultam em falha_provedor", async () => {
  const erro = await escolherComandoPessoaJev(pedido(), dependencias(async () => new Response("{}", { status: 500 })));
  assert.deepEqual(erro, { estado: "falha_provedor" });
  const fora = await escolherComandoPessoaJev(pedido(), dependencias(async () => escolha("aumentar_9")));
  assert.deepEqual(fora, { estado: "falha_provedor" });
});

/**
 * fetch que só termina quando o sinal da requisição é abortado. O intervalo mantém o processo ativo
 * como faria uma conexão real, porque o timer de AbortSignal.timeout não o mantém.
 */
const pendente = async (url, { signal }) => new Promise((_, rejeitar) => {
  const conexao = setInterval(() => {}, 1000);
  signal.addEventListener("abort", () => { clearInterval(conexao); rejeitar(signal.reason); }, { once: true });
});

test("prazo esgotado resulta em falha_provedor e cancelamento do chamador em cancelado", async () => {
  assert.deepEqual(await escolherComandoPessoaJev(pedido({ prazoMs: 20 }), dependencias(pendente)), { estado: "falha_provedor" });
  const controle = new AbortController();
  setTimeout(() => controle.abort(), 10);
  assert.deepEqual(await escolherComandoPessoaJev(pedido({ sinal: controle.signal }), dependencias(pendente)), { estado: "cancelado" });
});

test("o catálogo da configuração máxima cabe no limite do pedido", async () => {
  const fontes = Array.from({ length: 24 }, (_, indice) => ({
    canal: indice + 1, nomes: [`instrumento número ${indice + 1}`, `sinônimo longo ${indice + 1}`],
  }));
  let chamadas = 0;
  const resultado = await escolherComandoPessoaJev(pedido({ config: config(fontes) }),
    dependencias(async () => { chamadas += 1; return escolha("desmutar_24"); }));
  assert.equal(chamadas, 1);
  assert.deepEqual(resultado, { estado: "comando", comando: { intencao: "desmutar", pessoa: "ana", fonte: 24 } });
});

function pilotoSimulado({ fetchImpl, registrar, autorizarAjuste = () => true, nivelSimulado = 50 }) {
  const piloto = criarPilotoVozSimulado({ config: config(), nivelSimulado, autorizarAjuste, fetchImpl, registrar });
  return {
    pedir: (texto, extras = {}) => piloto.processarFrase({
      pessoa: "ana", texto, autorizarJev: true, prazoMs: 1000, ...extras,
    }),
    ler: () => piloto.consultar({ pessoa: "ana", fonte: 4 }),
  };
}

test("voz simulada ajusta pela observação atual e desfaz somente o último ajuste", async () => {
  const eventos = [];
  const respostas = ["aumentar_4", "aumentar_4", "diminuir_4", "desfazer", "desfazer"];
  const piloto = pilotoSimulado({
    fetchImpl: async () => escolha(respostas.shift()),
    registrar: (evento) => eventos.push(evento),
  });
  for (const nivel of [55, 60, 55, 60]) {
    const ajustado = await piloto.pedir("frase fictícia");
    assert.equal(ajustado.estado, "aplicado_simulado");
    assert.equal(ajustado.posterior, nivel);
    assert.deepEqual(ajustado.destino, { pessoa: "ana", canal: 4, aux: 3 });
  }
  assert.equal((await piloto.pedir("frase fictícia")).estado, "sem_ajuste_para_desfazer");
  assert.equal((await piloto.ler()).nivel, 60);
  const [{ data, duracao_ms: duracao, ...evento }] = eventos;
  assert.ok(Number.isFinite(Date.parse(data)) && duracao >= 0);
  assert.deepEqual(evento, {
    origem: "simulacao", pessoa: "ana", intencao: "aumentar", estado: "aplicado_simulado",
    fonte: 4, aux: 3, anterior: 50, posterior: 55,
  });
  assert.equal(eventos.length, 5);
  assert.doesNotMatch(JSON.stringify(eventos), /frase fictícia|answers|credencial/);
});

test("voz simulada registra recusas, falha e cancelamento sem alterar o envio", async () => {
  const eventos = [];
  const resultados = ["duvida", "sem_comando", "aumentar_9", "mutar_4", "desmutar_4", "aumentar_4"];
  let chamadas = 0;
  const piloto = pilotoSimulado({
    fetchImpl: async () => { chamadas += 1; return escolha(resultados.shift()); },
    registrar: (evento) => eventos.push(evento),
    autorizarAjuste: () => false,
  });
  const estados = ["duvida", "sem_comando", "falha_provedor", "operacao_indisponivel", "operacao_indisponivel", "acesso_negado"];
  for (const estado of estados) assert.equal((await piloto.pedir("frase fictícia")).estado, estado);
  assert.equal((await piloto.pedir("frase fictícia", { sinal: AbortSignal.abort() })).estado, "cancelado");
  assert.equal((await piloto.pedir("frase fictícia", { autorizarJev: false })).estado, "provedor_nao_autorizado");
  assert.equal(chamadas, 6);
  assert.equal((await piloto.ler()).nivel, 50);
  assert.deepEqual(eventos.map(({ estado }) => estado), [...estados, "cancelado", "provedor_nao_autorizado"]);
});

test("desfazer por voz simulada revalida autorização e falha de registro não repete efeito", async () => {
  const respostas = ["aumentar_4", "desfazer", "desfazer", "diminuir_4"];
  let autorizado = true;
  const piloto = pilotoSimulado({
    fetchImpl: async () => escolha(respostas.shift()),
    registrar: () => { throw new Error("falha de persistência fictícia"); },
    autorizarAjuste: () => autorizado,
    nivelSimulado: 0,
  });
  const ajuste = await piloto.pedir("frase fictícia");
  assert.equal(ajuste.registro, "falha_registro");
  assert.equal((await piloto.ler()).nivel, 5);
  autorizado = false;
  assert.equal((await piloto.pedir("frase fictícia")).estado, "acesso_negado");
  assert.equal((await piloto.ler()).nivel, 5);
  autorizado = true;
  assert.equal((await piloto.pedir("frase fictícia")).posterior, 0);
  assert.equal((await piloto.pedir("frase fictícia")).estado, "alvo_ou_nivel_invalido");
  assert.equal((await piloto.ler()).nivel, 0);
});

test("piloto simulado encadeia áudio consentido, transcrição, escolha, efeito e registro", async () => {
  const textoSimulado = "mais violão";
  const respostas = [
    { estado: "transcrito", texto: textoSimulado },
    { estado: "sem_fala" },
    { estado: "falha", motivo: "modelo_ausente" },
  ];
  const audio = Buffer.from([0, 2, 5, 1]);
  const solicitacao = "pedido-sintetico";
  const eventos = [];
  let chamadas = 0;
  let transcricoes = 0;
  const piloto = criarPilotoVozSimulado({
    config: config(), nivelSimulado: 50, autorizarAjuste: () => true,
    motorTranscricao: (pedido) => {
      transcricoes += 1;
      assert.equal(pedido.audio, audio);
      return respostas.shift();
    },
    fetchImpl: async (_url, init) => {
      chamadas += 1;
      assert.deepEqual(JSON.parse(init.body).state, { pedido: textoSimulado });
      return escolha("aumentar_4");
    },
    registrar: (evento) => eventos.push(evento),
  });
  const pedido = { solicitacao, audio, pessoa: "ana", prazoMs: 1000, autorizarJev: true, consentimento: true };
  assert.equal((await piloto.processarAudio(pedido)).posterior, 55);
  assert.equal((await piloto.processarAudio(pedido)).estado, "sem_fala");
  assert.deepEqual(await piloto.processarAudio(pedido), { estado: "falha", motivo: "modelo_ausente" });
  assert.equal((await piloto.processarAudio({ ...pedido, consentimento: false })).estado, "recusado");
  assert.equal((await piloto.processarAudio({ ...pedido, sinal: AbortSignal.abort() })).estado, "cancelado");
  assert.equal(chamadas, 1);
  assert.equal(transcricoes, 3);
  assert.equal((await piloto.consultar({ pessoa: "ana", fonte: 4 })).nivel, 55);
  assert.deepEqual(eventos.map(({ estado }) => estado), ["aplicado_simulado", "sem_fala", "falha", "recusado", "cancelado"]);
  assert.equal(eventos[2].motivo, "modelo_ausente");
  assert.doesNotMatch(JSON.stringify(eventos), /mais violão|pedido-sintetico|audio/);
});

test("corpus fictício do piloto valida catálogo e decisão tipada sem chamar o Jev real", async () => {
  const { fontes, casos } = JSON.parse(readFileSync(new URL("../fixtures/piloto-jev-corpus.json", import.meta.url), "utf8"));
  const ids = new Set();
  const configuracao = config(fontes);
  for (const { id, texto, escolha: opcao, esperado } of casos) {
    assert.ok(!ids.has(id), id);
    ids.add(id);
    let chamada = false;
    const resultado = await escolherComandoPessoaJev(pedido({ config: configuracao, texto }), dependencias(async (_url, init) => {
      chamada = true;
      const corpo = JSON.parse(init.body);
      assert.deepEqual(corpo.state, { pedido: texto }, id);
      assert.ok(Object.hasOwn(corpo.questions.comando.criteria, opcao), id);
      return escolha(opcao);
    }));
    assert.equal(chamada, true, id);
    assert.deepEqual(resultado, esperado, id);
  }
});
