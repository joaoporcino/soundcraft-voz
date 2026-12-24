import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { semearPerfisIniciais } from "../../src/aplicacao/perfis-iniciais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarBancoJsonTeste, descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { TERMINAL } from "../fixtures/terminal.js";

const CLI = fileURLToPath(new URL("../../src/interfaces/soundcraft.js", import.meta.url));
const FRASE = "cadastra a Maria Souza, cadastra o microfone dela, um SM58, e põe na entrada 5";
const LIMITES = {
  SOUNDCRAFT_VOZ_NOUL_SIM: "0.7", SOUNDCRAFT_VOZ_NOUL_NAO: "0.3",
  SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3",
};
const CONFIG = {
  mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
  pessoas: [
    { id: "operador", nome: "Operador", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
    { id: "musico", nome: "Músico", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
  ],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};

/** Escolhas de cada rodada, como em cadastro-perguntas: a opção é apontada pelo texto oferecido. */
const PESSOA = ["pessoa_cadastrar", { nome: "Maria Souza" }];
const EQUIPAMENTO = ["equipamento_cadastrar", { nome: "SM58", tipo: "microfone" }];
const VINCULO = ["vinculo_entrada_definir", { equipamento: { chave: "a2" }, entrada: "5" }];
const ROTEIRO = [...PESSOA, ...EQUIPAMENTO, ...VINCULO, "fim"];

function responder(corpo, rodada) {
  const answers = Object.fromEntries(Object.entries(corpo.questions).map(([id, pergunta]) => {
    if (pergunta.type === "noul") {
      return [id, { type: "noul", noul: rodada[id.split(":")[0]] === undefined ? 0.05 : 0.95 }];
    }
    if (typeof rodada === "string") return [id, { type: "choice", choice: rodada, confidence: 1 }];
    const dado = rodada[id];
    let choice = "nao_informado";
    if (dado?.chave) ({ chave: choice } = dado);
    else if (dado !== undefined) {
      const achada = Object.entries(pergunta.criteria).find(([, descricao]) => descricao === dado);
      assert.ok(achada, `opção ausente: ${dado}`);
      [choice] = achada;
    }
    return [id, { type: "choice", choice, confidence: 1 }];
  }));
  return { model: "jev-fixture", usage: { input_tokens: 10, output_tokens: 2 }, answers };
}

function wav() {
  const audio = Buffer.alloc(44 + 96000);
  audio.write("RIFF", 0);
  audio.writeUInt32LE(36 + 96000, 4);
  audio.write("WAVEfmt ", 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(48000, 24);
  audio.writeUInt32LE(96000, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write("data", 36);
  audio.writeUInt32LE(96000, 40);
  return audio;
}

async function preparar(t) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-voz-cadastro-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const config = join(pasta, "piloto.json");
  const documento = join(pasta, "cadastro.json");
  const historico = join(pasta, "historico.jsonl");
  await writeFile(config, JSON.stringify(CONFIG));
  const banco = criarBancoJsonTeste(documento);
  banco.pessoas.cadastrarPapel({ id: "tocador", codigo: "toc", nome: "Tocador" });
  banco.pessoas.cadastrarPessoa({ id: "operador", nome: "Operador Fictício" });
  banco.pessoas.cadastrarPessoa({ id: "musico", nome: "Músico Fictício" });
  semearPerfisIniciais({ banco, contexto: "ev-voz", envios: [], canais: [] });
  banco.eventos.criarEvento({ id: "ev-voz", nome: "Evento ev-voz", participantes: [
    { id: "p-operador", evento: "ev-voz", pessoa: "operador", papeis: ["administrador"] },
    { id: "p-musico", evento: "ev-voz", pessoa: "musico", papeis: ["tocador"] },
  ] });
  banco.eventos.registrarUltimoEvento("ev-voz");
  descartarTrocasPreparo(banco);

  const falar = async (roteiro = ROTEIRO, {
    frase = FRASE, pessoa = "operador", limites = LIMITES, cadastros = banco, ambiente = {}, vinculada = false,
  } = {}) => {
    const corpos = [];
    let capturas = 0;
    let saida = "";
    const args = {
      config, pessoa, ...(vinculada ? {} : { dispositivo: "Driver USB", api: "ASIO" }),
      "duracao-ms": 1000, "nivel-simulado": 50,
      "autorizar-local": true, "autorizar-jev": true, cadastro: true,
    };
    const codigo = await executarCli([
      "retorno", "testar-voz", ...Object.entries(args).flatMap(([k, v]) => ["--" + k, String(v)]), "--json",
    ], {
      cadastros, terminal: TERMINAL,
      entradasComputador: { listar: async () => ({ estado: "ok", entradas: [
        { identificador: "2|ASIO|Driver USB", nome: "Driver USB", api: "ASIO", canais: 32, taxas: null },
      ] }) },
      ambiente: { SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PARAKEET_MODELO: "modelo-local",
        TYPESAFE_API_KEY: "credencial-de-teste", SOUNDCRAFT_REGISTRO: historico, ...limites, ...ambiente },
      stdout: { write: (linha) => { saida += linha; } },
      stderr: { write() {} },
      vozPiloto: {
        criarSessao: () => ({
          iniciar: async () => ({ estado: "pronto" }),
          motor: async () => ({ estado: "transcrito", texto: frase }),
          encerrar: async () => {},
        }),
        async capturarAudio({ canal }) {
          capturas += 1;
          return {
            resultado: "ok", dispositivo: { indice: 2, nome: "Driver USB", api: "ASIO" },
            canal, taxa_hz: 48000, quadros: 48000, captura_ms: 1000, wav_base64: wav().toString("base64"),
          };
        },
      },
      async fetchJev(_url, { body }) {
        corpos.push(JSON.parse(body));
        const rodada = roteiro[corpos.length - 1];
        assert.ok(rodada !== undefined, "chamada além do roteiro");
        return Response.json(responder(corpos.at(-1), rodada));
      },
    });
    return { codigo, resultado: JSON.parse(saida), corpos, capturas };
  };

  const cadastrado = () => readFile(documento, "utf8").then(JSON.parse)
    .then(({ cadastros, equipamentos, fontesNoMixer }) => ({
      pessoas: cadastros.pessoas, equipamentos, vinculos: fontesNoMixer,
    }));
  const linhas = () => readFile(historico, "utf8").then((texto) => texto.trim().split("\n").map(JSON.parse))
    .then((registros) => registros.filter(({ tipo }) => tipo === "cadastro_voz"));
  return { banco, config, documento, historico, falar, cadastrado, linhas };
}

/** Outro processo, com o mesmo arquivo de cadastro. */
async function consultar(documento, argv, historico = "") {
  const { stdout } = await promisify(execFile)(process.execPath, [CLI, ...argv, "--json"], {
    env: { ...process.env, SOUNDCRAFT_BANCO: documento, SOUNDCRAFT_REGISTRO: historico },
  });
  return JSON.parse(stdout);
}

test("VOZ-CADASTROS C5: a frase de exemplo grava pessoa, equipamento e vínculo, vistos por outro processo", async (t) => {
  const c = await preparar(t);
  const { codigo, resultado, corpos } = await c.falar();

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(resultado.estado, "concluido");
  assert.deepEqual(resultado.acoes.map(({ posicao, operacao, resultado: desfecho }) => [posicao, operacao, desfecho]), [
    [1, "pessoa_cadastrar", "concluido"], [2, "equipamento_cadastrar", "concluido"],
    [3, "vinculo_entrada_definir", "concluido"],
  ]);
  const { pessoa } = await consultar(c.documento, ["pessoa", "consultar", "--id", "maria-souza"]);
  assert.equal(pessoa.nome, "Maria Souza");
  const { equipamento } = await consultar(c.documento, ["equipamento", "consultar", "--id", "sm58"]);
  assert.deepEqual([equipamento.nome, equipamento.tipo, equipamento.portas],
    ["SM58", "microfone", [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }]]);
  const vinculos = await consultar(c.documento, ["instalacao", "vinculo", "consultar", "--mesa", "mesa-topologia"]);
  assert.deepEqual(vinculos.vinculos.map(({ equipamento: id, porta, entradaFisica }) => [id, porta, entradaFisica]),
    [["sm58", "saida", 5]]);

  const [registro] = await c.linhas();
  assert.deepEqual([registro.resultado, registro.pessoa_id, registro.evento_id, registro.pedido_id],
    ["concluido", "operador", "ev-voz", resultado.pedido_id]);
  assert.ok(registro.ciclos.length >= 7);
  assert.doesNotMatch(await readFile(c.historico, "utf8"), /Maria|SM58/);
  // Só o que a frase diz sai do computador: nem nome de quem não foi citado nem ID local.
  assert.doesNotMatch(JSON.stringify(corpos), /Operador|Fictício|operador|mesa-topologia|ev-voz|credencial/);
});

test("VOZ-CADASTROS C5: sem concessão, registro ou limites nada é enviado nem gravado", async (t) => {
  const c = await preparar(t);
  const antes = await c.cadastrado();
  for (const [opcoes, esperado] of [
    [{ pessoa: "musico" }, "nada_concedido"],
    [{ ambiente: { SOUNDCRAFT_REGISTRO: "" } }, "registro_indisponivel"],
    [{ limites: {} }, "limites_de_voz_ausentes"],
    [{ limites: { ...LIMITES, SOUNDCRAFT_VOZ_NOUL_SIM: "0.1" } }, "limites_de_voz_invalidos"],
  ]) {
    const { codigo, resultado, corpos, capturas } = await c.falar(ROTEIRO, opcoes);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", esperado]);
    assert.equal(corpos.length, 0, esperado);
    if (esperado.startsWith("limites")) assert.equal(capturas, 0);
  }
  assert.deepEqual(await c.cadastrado(), antes);
});

test("VOZ-CADASTROS C5: homônimo, entrada ocupada e frase sem o nome não gravam", async (t) => {
  const c = await preparar(t);
  for (const [id, nome] of [["mic-azul", "Microfone azul"], ["mic-preto", "Microfone preto"]]) {
    c.banco.equipamentos.cadastrarEquipamento({
      id, tipo: "microfone", nome, portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }],
    });
  }
  c.banco.vinculosEntrada.definir({
    mesa: "mesa-topologia", equipamento: "mic-azul", porta: "saida", entrada: 5, revisao: 0,
  });
  const antes = await c.cadastrado();

  const homonimo = await c.falar([VINCULO[0], { equipamento: "microfone", entrada: "6" }],
    { frase: "põe o microfone na entrada 6" });
  assert.equal(homonimo.resultado.estado, "duvida");

  const ocupada = await c.falar([VINCULO[0], { equipamento: "preto", entrada: "5" }, "fim"],
    { frase: "põe o preto na entrada 5" });
  assert.deepEqual([ocupada.resultado.estado, ocupada.resultado.motivo], ["recusado", "entrada_ocupada"]);

  const semNome = await c.falar([PESSOA[0], {}], { frase: "cadastra uma pessoa nova" });
  assert.equal(semNome.resultado.estado, "duvida");

  assert.deepEqual(await c.cadastrado(), antes);
  assert.deepEqual((await c.linhas()).map(({ resultado, motivo }) => [resultado, motivo]),
    [["duvida", "duvida"], ["recusado", "entrada_ocupada"], ["duvida", "duvida"]]);
});

test("VOZ-CADASTROS C5: falha no meio do plano mantém o gravado e não tenta o resto", async (t) => {
  const c = await preparar(t);
  c.banco.equipamentos.cadastrarEquipamento({
    id: "outro-id", tipo: "microfone", nome: "sm58",
    portas: [{ codigo: "saida", nome: "saida", funcaoAudio: "saida" }],
  });
  const { resultado } = await c.falar();

  assert.deepEqual([resultado.estado, resultado.motivo], ["recusado", "nome_duplicado"]);
  assert.deepEqual(resultado.acoes.map(({ posicao, resultado: desfecho }) => [posicao, desfecho]),
    [[1, "concluido"], [2, "recusado"]]);
  const { pessoas, vinculos } = await c.cadastrado();
  assert.ok(pessoas.some(({ id }) => id === "maria-souza"));
  assert.deepEqual(vinculos, []);
  assert.deepEqual((await c.linhas()).at(-1).acoes, resultado.acoes);
});

test("VOZ-CADASTROS C5: perda de confirmação vira resultado desconhecido, sem reenvio", async (t) => {
  const c = await preparar(t);
  let gravacoes = 0;
  const equipamentos = { ...c.banco.equipamentos, cadastrarEquipamento(dados) {
    gravacoes += 1;
    c.banco.equipamentos.cadastrarEquipamento(dados);
    throw new Error("conexao_perdida");
  } };
  const { codigo, resultado } = await c.falar(ROTEIRO, { cadastros: { ...c.banco, equipamentos } });

  assert.equal(codigo, 1);
  assert.deepEqual([resultado.estado, resultado.motivo], ["falha", "resultado_desconhecido"]);
  assert.equal(resultado.acoes.length, 2);
  assert.equal(gravacoes, 1);
  assert.deepEqual((await c.cadastrado()).vinculos, []);
});

test("VOZ-CADASTROS PU-33: sem evento atual o cadastro grava e a consulta mostra o contexto do evento padrão", async (t) => {
  const c = await preparar(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  const { codigo, resultado } = await c.falar();

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(resultado.estado, "concluido");
  const [registro] = await c.linhas();
  assert.deepEqual([registro.evento_id, registro.pessoa_id, registro.canal_origem, registro.papeis],
    ["evento-padrao", "operador", 20, undefined]);
  const consulta = await consultar(c.documento, ["registro", "consultar", "--pedido", resultado.pedido_id], c.historico);
  assert.deepEqual(consulta.registros.filter(({ tipo }) => tipo === "cadastro_voz"), [registro]);
  const eventos = await consultar(c.documento, ["evento", "listar"]);
  assert.deepEqual(eventos.eventos.map(({ id }) => id), ["ev-voz"]);
  await assert.rejects(consultar(c.documento, ["evento", "criar", "--id", "evento-padrao", "--nome", "Outro"]),
    ({ stdout }) => JSON.parse(stdout).motivo === "id_reservado");
});

test("VOZ-CADASTROS PU-33: falha ao ler o evento, evento não encontrado e histórico sem escrita negam", async (t) => {
  const c = await preparar(t);
  const antes = await c.cadastrado();
  const semLeitura = { ...c.banco, calendario: { ...c.banco.calendario, ler() { throw new Error("arquivo_ilegivel"); } } };
  const sumido = { ...c.banco, eventos: { ...c.banco.eventos, consultarEvento: () => undefined } };
  const semEscrita = join(c.historico, "..", "pasta-ausente", "historico.jsonl");
  for (const opcoes of [
    { cadastros: semLeitura }, { cadastros: sumido }, { ambiente: { SOUNDCRAFT_REGISTRO: semEscrita } },
  ]) {
    const { codigo, resultado, corpos, capturas } = await c.falar(ROTEIRO, opcoes);
    assert.deepEqual([codigo, resultado], [1, { estado: "recusado", motivo: "registro_indisponivel" }]);
    assert.deepEqual([corpos.length, capturas], [0, 0]);
  }
  assert.deepEqual(await c.cadastrado(), antes);
  await assert.rejects(readFile(c.historico, "utf8"), { code: "ENOENT" });
});

test("ENTRADA-COMPUTADOR-VOZ: no cadastro por voz o ator é a pessoa do vínculo, não o operador do terminal", async (t) => {
  const c = await preparar(t);
  c.banco.calendario.encerrar({});
  descartarTrocasPreparo(c.banco);
  // Sem via nem canal no arquivo do piloto: só o vínculo diz por onde a pessoa fala.
  await writeFile(c.config, JSON.stringify({ ...CONFIG, pessoas: CONFIG.pessoas.map(({ id, nome, aux_retorno }) =>
    ({ id, nome, aux_retorno })) }));
  c.banco.entradasComputador.definir({
    pessoa: "operador", dispositivo: "Driver USB", api: "ASIO", via: 3, canalMesa: 7, revisao: 0,
  });
  const { codigo, resultado, capturas } = await c.falar(ROTEIRO, { vinculada: true });

  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(capturas, 1);
  const [registro] = await c.linhas();
  assert.deepEqual([registro.pessoa_id, registro.canal_origem, registro.resultado], ["operador", 7, "concluido"]);
  assert.equal(c.banco.entradasComputador.consultar().revisao, 1);
});
