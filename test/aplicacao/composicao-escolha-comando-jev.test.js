import test from "node:test";
import assert from "node:assert/strict";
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
