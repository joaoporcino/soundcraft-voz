import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarPilotoVozParakeetSimulado } from "../../src/aplicacao/composicao-retorno-simulado.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarRepositorioRegistroJsonl } from "../../src/integracoes/registro-piloto-jsonl.js";

const CAMPO = "SETD^i.3.aux.2.value^";
const CHAVE = "i.3.aux.2.value";
const wav = Buffer.concat([
  Buffer.from("RIFF"), Buffer.from([38, 0, 0, 0]), Buffer.from("WAVEfmt "),
  Buffer.from([16, 0, 0, 0, 1, 0, 1, 0, 0x80, 0x3e, 0, 0, 0, 0x7d, 0, 0, 2, 0, 16, 0]),
  Buffer.from("data"), Buffer.from([2, 0, 0, 0, 0x10, 0x00]),
]);
const configBase = (endereco) => ({
  mesa: { endereco, biblioteca: "fork-fixado" },
  pessoas: [{ id: "ana", nome: "Pessoa de teste", aux_retorno: 3 }],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 10, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
});

async function abrir(t, {
  fala = { estado: "transcrito", texto: "aumenta violão" }, escolha = "aumentar_4",
  autorizarAjuste = () => true,
  falhaMotorNaSegunda = false,
} = {}) {
  const linhas = [];
  let chamadasMotor = 0;
  let quantidadeAutorizacoes = 0;
  const pasta = await mkdtemp(join(tmpdir(), "piloto-parakeet-jsonl-"));
  const caminhoHistorico = join(pasta, "historico.jsonl");
  t.after(() => rm(pasta, { recursive: true, force: true }));
  const repositorio = criarRepositorioRegistroJsonl({ caminho: caminhoHistorico });
  await repositorio.iniciar();
  const mesa = criarMesaUiSimulada({ eco: true, sobrescritas: {
    "i.3.stereoIndex": -1, "a.2.stereoIndex": -1, "a.2.matrix": 0,
    [CHAVE]: 0.5, "i.4.aux.2.value": 0.41,
  } });
  const porta = await mesa.listen();
  t.after(() => mesa.close());
  let acl = true;
  const config = configBase(`127.0.0.1:${porta}`);
  const piloto = criarPilotoVozParakeetSimulado({
    config, python: "python", modelo: "modelo-falso", prazoCargaMs: 1000,
    prazoTranscricaoMs: 1000, prazoMesaMs: 1000,
    autorizarAjuste: (...args) => { quantidadeAutorizacoes += 1; return acl && autorizarAjuste(...args); },
    criarAcessoRestauracao: () => async () => true,
    consultarCapacidades({ canal, aux, geracao }) {
      return [{
        mesa: { tipo: "modelo.equipamento_mesa", id: config.mesa.endereco, escopo: "simulacao" },
        recurso: `envio:${canal}:${aux}`, operacao: { id: "nivel_envio", direcao: "escrita" },
        contextoAvaliacao: { adapter: "soundcraft-ui-fork", geracao },
        suporteMesa: "suportado", suporteAdapter: "suportado",
        restricoes: { unidade: "linear", minimo: 0, maximo: 1 },
        evidencia: [{ origem: "fixture", metodo: "simulacao", afirmacao: "Capacidade fictícia", escopo: {} }],
      }];
    },
    verificarEvidencias: (itens) => itens.every(({ origem }) => origem === "fixture"),
    fetchImpl: async (url, request) => {
      assert.equal(url, "http://127.0.0.1:1/v1/systemone");
      assert.equal(Object.hasOwn(request.headers, "Authorization"), false);
      if (escolha === "revogar") acl = false;
      if (escolha === "falha_provedor") return new Response(null, { status: 503 });
      if (escolha === "resposta_invalida") return Response.json({ answers: { comando: { type: "choice", choice: "nao_catalogada" } } });
      const choice = escolha === "revogar" ? "aumentar_4" : escolha;
      return Response.json({ answers: { comando: { type: "choice", choice } }, model: "jev-latest", usage: {} });
    },
    gravarHistorico: async (linha) => {
      linhas.push(linha);
      await repositorio.registrar({ ...linha, evento_id: "e2e-parakeet", iniciado_em: linha.iniciado_em });
    },
  }, {
    criarSessaoParakeet: () => ({
      async iniciar() { return { estado: "pronto" }; },
      async motor() {
        chamadasMotor += 1;
        if (falhaMotorNaSegunda && chamadasMotor === 2) return { estado: "falha", motivo: "prazo_excedido" };
        return typeof fala === "function" ? fala() : fala;
      },
      async encerrar() { return "encerrada"; },
    }),
  });
  t.after(() => piloto.encerrar());
  assert.deepEqual(await piloto.iniciar(), { estado: "pronto" });
  assert.equal((await piloto.aguardarObservacao({ canal: 4, aux: 3 })).valor, 0.5);
  return { piloto, mesa, linhas, caminhoHistorico, quantidadeAutorizacoes: () => quantidadeAutorizacoes };
}

test("Parakeet simulado pré-carrega, ajusta o par configurado, registra correlação e restaura", { timeout: 15000 }, async (t) => {
  const { piloto, mesa, linhas, caminhoHistorico } = await abrir(t, { falhaMotorNaSegunda: true });
  const resultado = await piloto.processarAudio({
    audio: wav, solicitacao: "audio-1", consentimento: true,
    pessoa: "ana", autorizarJev: true, prazoMs: 1000,
  });
  assert.equal(resultado.estado, "observado");
  assert.equal(resultado.destino.canal, 4);
  assert.equal(resultado.destino.aux, 3);
  assert.equal(resultado.anterior, 50);
  assert.equal(resultado.posterior, 55);
  assert.deepEqual(mesa.comandos, [`3:::${CAMPO}0.55`]);
  assert.equal(mesa.ler(CHAVE), 0.55);
  assert.equal(mesa.ler("i.4.aux.2.value"), 0.41);
  assert.equal(linhas[0].pedido_id.length > 0, true);
  assert.deepEqual(linhas[0].alvo, { canal: 4, aux: 3 });
  assert.ok(linhas[0].ciclos.some(({ etapa }) => etapa === "transcricao"));
  assert.equal((await readFile(caminhoHistorico, "utf8")).trim().split("\n").length, 1);
  const resultadoFalhaMotor = await piloto.processarAudio({
    audio: wav, solicitacao: "audio-motor-falha", consentimento: true,
    pessoa: "ana", autorizarJev: true, prazoMs: 1000,
  });
  assert.deepEqual(resultadoFalhaMotor, { estado: "falha", motivo: "prazo_excedido" });
  assert.equal(mesa.comandos.length, 1);
  const restauracao = await piloto.restaurar("ana");
  assert.equal(restauracao.estado, "observado");
  assert.equal(restauracao.posterior, 50);
  assert.equal(mesa.comandos.at(-1), `3:::${CAMPO}0.5`);
  assert.equal(mesa.comandos.length, 2);
  assert.equal(mesa.ler(CHAVE), 0.5);
  assert.equal(mesa.ler("i.4.aux.2.value"), 0.41);
  const [original, falhaMotor, restaurado] = (await readFile(caminhoHistorico, "utf8")).trim().split("\n").map(JSON.parse);
  assert.equal(falhaMotor.resultado, "falha");
  assert.equal(restaurado.pedido_original_id, original.pedido_id);
  assert.equal((await criarRepositorioRegistroJsonl({ caminho: caminhoHistorico }).consultar({
    evento: "e2e-parakeet", de: -Infinity, ate: Infinity,
  })).length, 3);
  assert.equal((await piloto.consultar({ pessoa: "ana", fonte: 4 })).nivel, 50);
  const encerramento = await piloto.encerrar();
  assert.equal(encerramento.transcricao, "encerrada");
  assert.equal((await piloto.iniciar()).motivo, "sessao_encerrada");
  assert.equal((await piloto.encerrar()).mesa, encerramento.mesa);
});

test("silêncio, negação Jev, escolha ambígua, resposta inválida e ACL revogada não emitem escrita", { timeout: 15000 }, async (t) => {
  for (const caso of [
    { nome: "silêncio", fala: { estado: "sem_fala" }, estado: "sem_fala" },
    { nome: "negação", fala: { estado: "transcrito", texto: "não faça nada" }, escolha: "sem_comando", estado: "sem_comando" },
    { nome: "ambiguidade", fala: { estado: "transcrito", texto: "aumenta aquilo" }, escolha: "duvida", estado: "duvida" },
    { nome: "falha do provedor", escolha: "falha_provedor", estado: "falha_provedor" },
    { nome: "resposta inválida", escolha: "resposta_invalida", estado: "falha_provedor" },
    { nome: "ACL revogada durante interpretação", escolha: "revogar", estado: "acesso_negado", jevPositivo: true },
    { nome: "ACL ausente", autorizarAjuste: async () => false, estado: "acesso_negado" },
  ]) {
    await t.test(caso.nome, async (subteste) => {
      const { piloto, mesa, linhas, quantidadeAutorizacoes } = await abrir(subteste, caso);
      const resultado = await piloto.processarAudio({
        audio: wav, solicitacao: `audio-${caso.nome}`, consentimento: true,
        pessoa: "ana", autorizarJev: true, prazoMs: 1000,
      });
      assert.equal(resultado.estado, caso.estado);
      assert.equal(mesa.comandos.filter((frame) => /^3:::(SETD|SETS)\^/.test(frame)).length, 0);
      if (caso.jevPositivo) {
        assert.equal(quantidadeAutorizacoes(), 1);
        assert.ok(linhas[0].ciclos.some(({ etapa, resultado: estado }) => etapa === "interpretacao" && estado === "comando"));
      }
      assert.equal(linhas.length, 1);
      await piloto.encerrar();
    });
  }
});

test("encerramento concorrente durante pré-carga não inicia mesa nem aceita novos pedidos", async (t) => {
  let finalizarCarga;
  let transcritorEncerrado = false;
  const ws = criarMesaUiSimulada();
  const porta = await ws.listen();
  t.after(() => ws.close());
  const piloto = criarPilotoVozParakeetSimulado({
    config: configBase(`127.0.0.1:${porta}`), python: "python", modelo: "modelo-falso",
    prazoCargaMs: 1000, prazoTranscricaoMs: 1000, prazoMesaMs: 1000,
    autorizarAjuste: async () => true, fetchImpl: async () => Response.json({}),
    gravarHistorico: async () => {}, consultarCapacidades: () => [], verificarEvidencias: () => true,
  }, { criarSessaoParakeet: () => ({
    iniciar: () => new Promise((resolve) => { finalizarCarga = resolve; }),
    motor: async () => ({ estado: "sem_fala" }),
    async encerrar() { transcritorEncerrado = true; return "encerrada"; },
  }) });
  assert.equal((await piloto.processarAudio({ audio: wav, solicitacao: "antes", consentimento: true })).estado, "sessao_nao_iniciada");
  assert.equal((await piloto.restaurar("ana")).estado, "sessao_nao_iniciada");
  assert.equal((await piloto.consultar({ pessoa: "ana", fonte: 4 })).estado, "sessao_nao_iniciada");
  const iniciar = piloto.iniciar();
  const fechar = piloto.encerrar();
  finalizarCarga({ estado: "pronto" });
  assert.equal((await iniciar).motivo, "sessao_encerrada");
  const final = await fechar;
  assert.equal(transcritorEncerrado, true);
  assert.equal(final.mesa, "nao_iniciada");
  assert.equal((await piloto.iniciar()).motivo, "sessao_encerrada");
  assert.equal((await piloto.processarAudio({ audio: wav, solicitacao: "depois", consentimento: true })).estado, "sessao_encerrada");
  assert.equal((await piloto.restaurar("ana")).estado, "sessao_encerrada");
  assert.equal((await piloto.consultar({ pessoa: "ana", fonte: 4 })).estado, "sessao_encerrada");
  assert.equal((await piloto.aguardarObservacao({ canal: 4, aux: 3 })).estado, "sessao_encerrada");
  assert.equal(ws.ws.upgradeCount, 0);
});
