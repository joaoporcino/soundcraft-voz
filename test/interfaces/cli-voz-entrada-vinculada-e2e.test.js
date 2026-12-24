import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { semearPerfisIniciais } from "../../src/aplicacao/operacoes/perfis-iniciais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { criarBancoJsonTeste, descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { TERMINAL } from "../fixtures/terminal.js";

const FRASE = "Mais violão no meu retorno";
const NOME = "Interface Fictícia";
const ENTRADA = { identificador: `7|Windows WASAPI|${NOME}`, nome: NOME, api: "Windows WASAPI", canais: 2, taxas: null };
const PILOTO = {
  mesa: { endereco: "mesa.invalid", biblioteca: "fork-fixado" },
  pessoas: [{ id: "operador", nome: "Operador", aux_retorno: 10 }],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};
const comPessoa = (campos) => ({ ...PILOTO, pessoas: [{ ...PILOTO.pessoas[0], ...campos }] });
const lido = (...entradas) => ({ estado: "ok", entradas });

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

/** Banco temporário com o operador, descoberta, capturador, motor e Jev simulados: nenhum dispositivo real. */
async function preparar(t, { canalMesa = 20, vinculo = true } = {}) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-voz-vinculada-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = join(pasta, "piloto.json");
  const historico = join(pasta, "historico.jsonl");
  const banco = criarBancoJsonTeste(join(pasta, "cadastro.json"));
  for (const id of ["administrador-local", "operador"]) banco.pessoas.cadastrarPessoa({ id, nome: id });
  semearPerfisIniciais({ banco, contexto: "ev-voz", envios: [], canais: [] });
  banco.eventos.criarEvento({ id: "ev-voz", nome: "Evento ev-voz", participantes: [
    { id: "p-admin", evento: "ev-voz", pessoa: "administrador-local", papeis: ["administrador"] },
    { id: "p-musico", evento: "ev-voz", pessoa: "operador", papeis: ["dirigente"] },
  ] });
  banco.eventos.registrarUltimoEvento("ev-voz");
  descartarTrocasPreparo(banco);
  const definir = (extras = {}) => banco.entradasComputador.definir({
    pessoa: "operador", dispositivo: NOME, api: "WASAPI", via: 2, canalMesa: canalMesa ?? undefined,
    revisao: banco.entradasComputador.consultar().revisao, ...extras,
  });
  if (vinculo) assert.equal(definir().revisao, 1);

  async function falar({
    configuracao = PILOTO, respostas = [lido(ENTRADA)], opcoes = {}, aberta = {}, aoCarregar, descoberta,
    cadastros = banco, comando = "testar-voz", escolha = "aumentar_4",
  } = {}) {
    await writeFile(arquivo, JSON.stringify(configuracao));
    const chamadas = { descobertas: 0, capturas: [], transcricoes: 0, jev: 0 };
    let saida = "";
    const args = {
      config: arquivo, pessoa: "operador", "duracao-ms": 1000,
      ...(comando === "testar-voz" ? { "nivel-simulado": 50 } : {}),
      "autorizar-local": true, "autorizar-jev": true, ...opcoes,
    };
    const codigo = await executarCli([
      "retorno", comando, ...Object.entries(args).flatMap(([k, v]) => ["--" + k, String(v)]), "--json",
    ], {
      cadastros, terminal: TERMINAL,
      entradasComputador: descoberta === null ? undefined : {
        async listar() { return respostas[Math.min(chamadas.descobertas++, respostas.length - 1)]; },
      },
      ambiente: { SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PYTHON_CAPTURA: "python-captura",
        SOUNDCRAFT_PARAKEET_MODELO: "modelo-local", TYPESAFE_API_KEY: "credencial-de-teste",
        SOUNDCRAFT_REGISTRO: historico },
      stdout: { write: (linha) => { saida += linha; } },
      stderr: { write() {} },
      vozPiloto: {
        criarSessao: () => ({
          async iniciar() { await aoCarregar?.(); return { estado: "pronto" }; },
          async motor() { chamadas.transcricoes++; return { estado: "transcrito", texto: FRASE }; },
          async encerrar() {},
        }),
        async capturarAudio(pedido) {
          chamadas.capturas.push(pedido);
          return {
            resultado: "ok", dispositivo: { indice: 7, nome: pedido.dispositivo === "7" ? NOME : pedido.dispositivo,
              api: pedido.api, ...aberta },
            canal: pedido.canal, taxa_hz: 48000, quadros: 48000, captura_ms: 1000, wav_base64: wav().toString("base64"),
          };
        },
      },
      async fetchJev() {
        chamadas.jev++;
        return Response.json({ answers: { comando: { type: "choice", choice: escolha } }, model: "jev-latest", usage: {} });
      },
    });
    return { codigo, resultado: JSON.parse(saida), chamadas };
  }
  const registros = async () => (await readFile(historico, "utf8")).trim().split("\n").map(JSON.parse);
  return { banco, definir, falar, registros };
}

const PEDIDO = {
  pythonCaptura: "python-captura", dispositivo: "7", api: "Windows WASAPI", canal: 2, taxa: 48000, duracao: 1000,
  habilitarAsio: true,
};

test("ENTRADA-COMPUTADOR-VOZ: sem dispositivo e API captura na entrada do vínculo e atribui à pessoa dele", async (t) => {
  const c = await preparar(t);
  const { codigo, resultado, chamadas } = await c.falar();
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(chamadas.capturas, [PEDIDO]);
  assert.deepEqual([chamadas.descobertas, chamadas.transcricoes, chamadas.jev], [2, 1, 1]);
  const { pedido_id: pedido, ...publicado } = resultado;
  assert.deepEqual(publicado, {
    estado: "aplicado_simulado", destino: { pessoa: "operador", canal: 4, aux: 10 }, anterior: 50, posterior: 55,
    origem: { vinculo: "entrada_computador", dispositivo: NOME, api: "WASAPI", via: 2, canal_microfone: 20, aux_retorno: 10 },
  });
  const [registro] = await c.registros();
  assert.deepEqual([registro.pedido_id, registro.pessoa_id], [pedido, "operador"]);

  // O arquivo do piloto pode repetir a mesma via e o mesmo canal da mesa.
  const repetido = await c.falar({ configuracao: comPessoa({ canal_usb: 2, canal_microfone: 20 }) });
  assert.deepEqual([repetido.codigo, repetido.chamadas.capturas], [0, [PEDIDO]]);
});

test("ENTRADA-COMPUTADOR-VOZ: microfone fora da mesa não informa canal da mesa", async (t) => {
  const c = await preparar(t, { canalMesa: null });
  const { codigo, resultado, chamadas } = await c.falar();
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(chamadas.capturas, [PEDIDO]);
  assert.deepEqual(resultado.origem,
    { vinculo: "entrada_computador", dispositivo: NOME, api: "WASAPI", via: 2, aux_retorno: 10 });
});

test("ENTRADA-COMPUTADOR-VOZ: cada recusa termina sem captura e sem Jev", async (t) => {
  const c = await preparar(t);
  const semVinculo = await preparar(t, { vinculo: false });
  const semCanal = await preparar(t, { canalMesa: null });
  const falhaDescoberta = { estado: "falha", motivo: "backend_indisponivel" };
  const semEntradas = { ...c.banco, entradasComputador: undefined };
  const ilegivel = { ...c.banco, entradasComputador: { consultar() { throw new Error("arquivo_ilegivel"); } } };
  for (const [banco, entrada, motivo, descobertas] of [
    [c, { opcoes: { dispositivo: "Driver USB" } }, "informe_dispositivo_e_api_ou_nenhum", 0],
    [c, { opcoes: { api: "ASIO" } }, "informe_dispositivo_e_api_ou_nenhum", 0],
    [semVinculo, {}, "entrada_computador_nao_definida", 0],
    [c, { configuracao: { ...PILOTO, pessoas: [{ id: "outra", nome: "Outra", aux_retorno: 9 }] } }, "pessoa_fora_do_piloto", 0],
    [c, { cadastros: semEntradas }, "cadastros_indisponiveis", 0],
    [c, { cadastros: ilegivel }, "cadastros_indisponiveis", 0],
    [c, { configuracao: comPessoa({ canal_usb: 30 }) }, "entrada_computador_divergente_do_piloto", 0],
    [c, { configuracao: comPessoa({ canal_microfone: 19 }) }, "entrada_computador_divergente_do_piloto", 0],
    [semCanal, { configuracao: comPessoa({ canal_microfone: 20 }) }, "entrada_computador_divergente_do_piloto", 0],
    [c, { respostas: [lido({ ...ENTRADA, identificador: "3|MME|Parecido", nome: `${NOME} 2` })] }, "entrada_computador_ausente", 1],
    [c, { respostas: [lido(ENTRADA, { ...ENTRADA, identificador: `8|Windows WASAPI|${NOME}` })] }, "entrada_computador_ambiguo", 1],
    [c, { respostas: [lido({ ...ENTRADA, canais: 1 })] }, "entrada_computador_via_indisponivel", 1],
    [c, { respostas: [falhaDescoberta] }, "entrada_computador_nao_verificado", 1],
    [c, { descoberta: null }, "entrada_computador_nao_verificado", 0],
    [c, { respostas: [lido({ ...ENTRADA, identificador: "sem-indice" })] }, "entrada_computador_nao_verificado", 1],
    // Desconectado durante a carga do modelo.
    [c, { respostas: [lido(ENTRADA), lido()] }, "entrada_computador_ausente", 2],
  ]) {
    const { codigo, resultado, chamadas } = await banco.falar(entrada);
    assert.deepEqual([codigo, resultado.estado, resultado.motivo], [1, "recusado", motivo]);
    assert.deepEqual([chamadas.capturas, chamadas.transcricoes, chamadas.jev, chamadas.descobertas],
      [[], 0, 0, descobertas], motivo);
  }
  const orientada = await semVinculo.falar();
  assert.match(orientada.resultado.orientacao, /entrada-computador definir.*--dispositivo e --api/);
  const falha = await c.falar({ respostas: [falhaDescoberta] });
  assert.equal(falha.resultado.descoberta.motivo, "backend_indisponivel");

  c.banco.pessoas.inativarPessoa("operador");
  const inativa = await c.falar();
  assert.deepEqual([inativa.resultado.motivo, inativa.chamadas.capturas, inativa.chamadas.jev, inativa.chamadas.descobertas],
    ["pessoa_inativa", [], 0, 0]);
});

test("ENTRADA-COMPUTADOR-VOZ: vínculo mudado na carga ou outro dispositivo aberto não chega ao Jev", async (t) => {
  const c = await preparar(t);
  const alterado = await c.falar({ aoCarregar: () => c.definir({ via: 1 }) });
  assert.deepEqual([alterado.resultado.motivo, alterado.chamadas.capturas, alterado.chamadas.jev],
    ["entrada_computador_alterada", [], 0]);

  for (const aberta of [{ nome: "Outro microfone" }, { indice: 8 }]) {
    const { codigo, resultado, chamadas } = await c.falar({ aberta });
    assert.deepEqual([codigo, resultado.motivo], [1, "entrada_computador_trocada_na_captura"]);
    assert.deepEqual([chamadas.capturas.length, chamadas.transcricoes, chamadas.jev], [1, 0, 0]);
  }
});

test("ENTRADA-COMPUTADOR-VOZ: com dispositivo e API o vínculo não é lido e a via é a do piloto", async (t) => {
  const c = await preparar(t);
  const lancar = { ...c.banco, entradasComputador: { consultar() { assert.fail("vínculo lido"); } } };
  const { codigo, resultado, chamadas } = await c.falar({
    cadastros: lancar, configuracao: comPessoa({ canal_usb: 30, canal_microfone: 19 }),
    opcoes: { dispositivo: "Driver USB", api: "ASIO" },
  });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual(chamadas.capturas, [{
    pythonCaptura: "python-captura", dispositivo: "Driver USB", api: "ASIO", canal: 30, taxa: 48000, duracao: 1000,
  }]);
  assert.equal(chamadas.descobertas, 0);
  assert.deepEqual(resultado.origem, { canal_microfone: 19, canal_usb: 30, aux_retorno: 10 });
});

test("ENTRADA-COMPUTADOR-VOZ: a ajuda mostra dispositivo e API opcionais no teste e no comissionamento", async () => {
  const ajuda = async (comando) => {
    let saida = "";
    await executarCli(["retorno", comando, "--help"], {
      stdout: { write: (parte) => { saida += parte; } }, stderr: { write() {} },
    });
    return saida;
  };
  const linhas = (texto) => texto.split("\n").filter((linha) => /--(dispositivo|api) /.test(linha));
  const teste = linhas(await ajuda("testar-voz"));
  const comissionamento = linhas(await ajuda("comissionar-voz"));
  assert.deepEqual([teste.length, comissionamento.length], [2, 2]);
  for (const linha of [...teste, ...comissionamento]) assert.match(linha, /omita os dois.+\(texto\)/);
});

/** Comissionamento de voz sobre a mesa simulada: canal 20 para o AUX 10, um ponto, ida e volta. */
async function prepararComissionamento(t, opcoes) {
  const c = await preparar(t, opcoes);
  const campo = "i.19.aux.9.value";
  const mesa = criarMesaUiSimulada({ sobrescritas: { model: "ui24", firmware: "3.4.8318", [campo]: 0 }, eco: true });
  t.after(() => mesa.close());
  c.banco.conexaoMesa.salvar({
    mesa: "mesa-topologia", endereco: `127.0.0.1:${await mesa.listen()}`, adapter: "fork-fixado", revisao: 0,
  });
  const configuracao = {
    ...PILOTO, fontes: [{ canal: 20, nomes: ["meu microfone"] }],
    travas: { ...PILOTO.travas, passo: 1, passo_maximo: 1, teto: 1 },
  };
  const rodar = ({ opcoes: extras, ...demais } = {}) => c.falar({
    comando: "comissionar-voz", escolha: "aumentar_20", configuracao, ...demais,
    opcoes: {
      mesa: "mesa-topologia", "revisao-conexao": 1, canal: 20, aux: 10, firmware: "3.4.8318-ui24",
      "autorizar-teste": true, "prazo-ms": 5000, ...extras,
    },
  });
  return { ...c, campo, mesa, rodar, configuracao };
}

test("ENTRADA-COMPUTADOR-COMISSIONAMENTO: sem dispositivo e API usa o vínculo e comprova o ajuste", async (t) => {
  const c = await prepararComissionamento(t);
  const { codigo, resultado, chamadas } = await c.rodar();
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.equal(resultado.estado, "comprovado");
  assert.deepEqual(chamadas.capturas, [PEDIDO]);
  assert.deepEqual(resultado.origem,
    { vinculo: "entrada_computador", dispositivo: NOME, api: "WASAPI", via: 2, canal_microfone: 20, aux_retorno: 10 });
  assert.deepEqual(c.mesa.comandos, [`3:::SETD^${c.campo}^0.01`, `3:::SETD^${c.campo}^0`]);
});

test("ENTRADA-COMPUTADOR-COMISSIONAMENTO: vínculo ausente ou dispositivo ambíguo não captura nem conecta", async (t) => {
  for (const [preparo, extras, motivo] of [
    [{ vinculo: false }, {}, "entrada_computador_nao_definida"],
    [{}, { respostas: [lido(ENTRADA, { ...ENTRADA, identificador: `8|Windows WASAPI|${NOME}` })] },
      "entrada_computador_ambiguo"],
    [{}, { opcoes: { api: "ASIO" } }, "informe_dispositivo_e_api_ou_nenhum"],
  ]) {
    const c = await prepararComissionamento(t, preparo);
    const { codigo, resultado, chamadas } = await c.rodar(extras);
    assert.deepEqual([codigo, resultado.motivo], [1, motivo]);
    assert.deepEqual([chamadas.capturas, chamadas.transcricoes, chamadas.jev, c.mesa.ws.upgradeCount], [[], 0, 0, 0]);
    assert.deepEqual(c.mesa.comandos, []);
  }
});

test("ENTRADA-COMPUTADOR-COMISSIONAMENTO: com dispositivo e API o vínculo não é lido", async (t) => {
  const c = await prepararComissionamento(t);
  const semLeitura = { ...c.banco, entradasComputador: { consultar() { assert.fail("vínculo lido"); } } };
  const { codigo, resultado, chamadas } = await c.rodar({
    cadastros: semLeitura, opcoes: { dispositivo: "Driver USB", api: "ASIO" },
    configuracao: { ...c.configuracao, pessoas: [{ ...PILOTO.pessoas[0], canal_usb: 30, canal_microfone: 20 }] },
  });
  assert.equal(codigo, 0, JSON.stringify(resultado));
  assert.deepEqual([chamadas.descobertas, chamadas.capturas], [0, [{
    pythonCaptura: "python-captura", dispositivo: "Driver USB", api: "ASIO", canal: 30, taxa: 48000, duracao: 1000,
  }]]);
  assert.deepEqual(resultado.origem, { canal_microfone: 20, canal_usb: 30, aux_retorno: 10 });
});
