import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { criarPilotoVozParakeetSimulado } from "../../src/aplicacao/composicao-retorno-simulado.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarRepositorioRegistroJsonl } from "../../src/integracoes/registro-piloto-jsonl.js";

import { criarFonteCapturaMulticanalSimulada } from "../../src/integracoes/captura-multicanal-simulada.js";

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
  falhaMotorNaSegunda = false, fonteCaptura,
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
    "a.3.stereoIndex": -1, "a.3.matrix": 0, "i.3.aux.3.value": 0.4,
  } });
  const porta = await mesa.listen();
  let acl = true;
  const config = configBase(`127.0.0.1:${porta}`);
  if (fonteCaptura) config.pessoas.push({ id: "bia", nome: "Outra pessoa fictícia", aux_retorno: 4 });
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
      await repositorio.registrar({ ...linha, evento_id: linha.evento_id ?? "e2e-parakeet", iniciado_em: linha.iniciado_em });
    },
  }, {
    fonteCaptura,
    criarSessaoParakeet: () => ({
      async iniciar() { return { estado: "pronto" }; },
      async motor(pedido) {
        chamadasMotor += 1;
        if (falhaMotorNaSegunda && chamadasMotor === 2) return { estado: "falha", motivo: "prazo_excedido" };
        return typeof fala === "function" ? fala(pedido) : fala;
      },
      async encerrar() { return "encerrada"; },
    }),
  });
  t.after(async () => {
    try { await piloto.encerrar(); } finally { await mesa.close(); }
  });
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

const enviarCaptura = (piloto, trecho) => piloto.processarCaptura({
  trecho, consentimento: true, autorizarJev: true, prazoMs: 1000,
  pessoa: "outro", evento: "injetado",
});

test("captura separa duas vias, usa a pessoa vinculada e restaura os dois envios", { timeout: 15000 }, async (t) => {
  const fonteCaptura = criarFonteCapturaMulticanalSimulada({ evento: "evento-sintetico" });
  const captura = fonteCaptura.iniciar([{ via: 29, pessoa: "ana" }, { via: 30, pessoa: "bia" }]);
  const vistos = [];
  const { piloto, mesa, caminhoHistorico } = await abrir(t, { fonteCaptura, fala({ audio }) {
    vistos.push(audio.at(-2));
    return { estado: "transcrito", texto: "aumenta violão" };
  } });
  const wavBia = Buffer.from(wav);
  wavBia[wavBia.length - 2] = 0x20;
  const ana = captura.publicar({ via: 29, sequencia: 1, audio: wav });
  const bia = captura.publicar({ via: 30, sequencia: 1, audio: wavBia });
  wavBia.fill(0);
  assert.equal((await enviarCaptura(piloto, ana)).estado, "observado");
  assert.equal((await enviarCaptura(piloto, bia)).estado, "observado");
  assert.deepEqual(vistos, [0x10, 0x20]);
  assert.deepEqual(mesa.comandos, ["3:::SETD^i.3.aux.2.value^0.55", "3:::SETD^i.3.aux.3.value^0.45"]);
  assert.equal((await piloto.restaurar("ana")).estado, "observado");
  assert.equal((await piloto.restaurar("bia")).estado, "observado");
  assert.deepEqual(mesa.comandos.slice(2), ["3:::SETD^i.3.aux.2.value^0.5", "3:::SETD^i.3.aux.3.value^0.4"]);
  assert.equal(mesa.ler("i.4.aux.2.value"), 0.41);
  const [primeiro, segundo, restauracaoAna, restauracaoBia] = (await readFile(caminhoHistorico, "utf8")).trim().split("\n").map(JSON.parse);
  assert.equal(primeiro.evento_id, "evento-sintetico");
  assert.equal(segundo.evento_id, primeiro.evento_id);
  assert.deepEqual([primeiro.pessoa_id, segundo.pessoa_id], ["ana", "bia"]);
  assert.deepEqual([restauracaoAna.pedido_original_id, restauracaoBia.pedido_original_id], [primeiro.pedido_id, segundo.pedido_id]);
});

test("via incerta, perda e trecho reapresentado são recusados antes de transcrever", { timeout: 15000 }, async (t) => {
  const fonteCaptura = criarFonteCapturaMulticanalSimulada({ evento: "evento-sintetico" });
  const captura = fonteCaptura.iniciar([{ via: 29, pessoa: "ana" }, { via: 30, pessoa: "bia" }, { via: 30, pessoa: "ana" }]);
  const { piloto, mesa, linhas } = await abrir(t, { fonteCaptura, fala() { assert.fail("origem recusada não transcreve"); } });
  const publicar = (via, sequencia) => captura.publicar({ via, sequencia, audio: wav });
  const atrasado = publicar(29, 1);
  for (const [trecho, motivo] of [
    [publicar(31, 1), "origem_de_audio_incerta"],
    [publicar(30, 1), "origem_de_audio_incerta"],
    [publicar(29, 3), "descontinuidade_de_captura"],
    [atrasado, "geracao_de_captura_invalida"],
    [atrasado, "trecho_desconhecido_ou_consumido"],
  ]) {
    assert.deepEqual(await enviarCaptura(piloto, trecho), { estado: "recusado", motivo });
  }
  assert.deepEqual(mesa.comandos, []);
  assert.equal(linhas.length, 5);
  assert.ok(linhas.every(({ ciclos }) => ciclos.every(({ etapa }) => etapa !== "transcricao")));
});

test("reconectar ou remapear descarta resultados pendentes e exige novo trecho para escrever", { timeout: 15000 }, async (t) => {
  const fonteCaptura = criarFonteCapturaMulticanalSimulada({ evento: "evento-sintetico" });
  const captura = fonteCaptura.iniciar([{ via: 29, pessoa: "ana" }]);
  const entrouMotor = Promise.withResolvers();
  const resultadoTardio = Promise.withResolvers();
  let primeiroAudio = true;
  const aprovando = Promise.withResolvers();
  const autorizar = Promise.withResolvers();
  const { piloto, mesa } = await abrir(t, {
    fonteCaptura,
    fala() {
      if (!primeiroAudio) return { estado: "transcrito", texto: "aumenta violão" };
      primeiroAudio = false;
      entrouMotor.resolve();
      return resultadoTardio.promise;
    },
    autorizarAjuste() {
      aprovando.resolve();
      return autorizar.promise;
    },
  });
  const antigo = enviarCaptura(piloto, captura.publicar({ via: 29, sequencia: 1, audio: wav }));
  await entrouMotor.promise;
  captura.interromper();
  const reconectada = fonteCaptura.iniciar([{ via: 29, pessoa: "bia" }]);
  assert.equal((await antigo).estado, "cancelado");
  resultadoTardio.resolve({ estado: "transcrito", texto: "aumenta violão" });
  const aguardandoAcl = enviarCaptura(piloto, reconectada.publicar({ via: 29, sequencia: 1, audio: wav }));
  await aprovando.promise;
  const nova = fonteCaptura.iniciar([{ via: 29, pessoa: "ana" }]);
  autorizar.resolve(true);
  assert.equal((await aguardandoAcl).estado, "cancelado");
  assert.deepEqual(mesa.comandos, []);
  const resultado = await enviarCaptura(piloto, nova.publicar({ via: 29, sequencia: 1, audio: wav }));
  assert.deepEqual(resultado.destino, { pessoa: "ana", canal: 4, aux: 3 });
  assert.deepEqual(mesa.comandos, ["3:::SETD^i.3.aux.2.value^0.55"]);
  assert.equal((await piloto.restaurar("ana")).estado, "observado");
});

test("troca de vínculo durante a notificação mantém só a geração mais recente", () => {
  const fonte = criarFonteCapturaMulticanalSimulada({ evento: "evento-sintetico" });
  const iniciar = (pessoa) => fonte.iniciar([{ via: 29, pessoa }]);
  const publicar = (captura) => captura.publicar({ via: 29, sequencia: 1, audio: wav });
  const anterior = iniciar("ana");
  const { sinal } = fonte.consumir(publicar(anterior));
  let trechoRecente;
  sinal.addEventListener("abort", () => {
    trechoRecente = publicar(iniciar("clara"));
  }, { once: true });

  const intermediaria = iniciar("bia");

  assert.deepEqual(fonte.consumir(publicar(intermediaria)), {
    estado: "recusado", motivo: "geracao_de_captura_invalida",
  });
  const atual = fonte.consumir(trechoRecente);
  assert.equal(atual.estado, "capturado");
  assert.equal(atual.pessoa, "clara");
  assert.equal(atual.sinal.aborted, false);
});

test("captura com origem válida ainda recusa ACL revogada durante a escolha", { timeout: 15000 }, async (t) => {
  const fonteCaptura = criarFonteCapturaMulticanalSimulada({ evento: "evento-sintetico" });
  const captura = fonteCaptura.iniciar([{ via: 29, pessoa: "ana" }]);
  const { piloto, mesa, linhas, quantidadeAutorizacoes } = await abrir(t, { fonteCaptura, escolha: "revogar" });
  const resultado = await enviarCaptura(piloto, captura.publicar({ via: 29, sequencia: 1, audio: wav }));
  assert.equal(resultado.estado, "acesso_negado");
  assert.equal(quantidadeAutorizacoes(), 1);
  assert.deepEqual(mesa.comandos, []);
  assert.equal(linhas[0].evento_id, "evento-sintetico");
  assert.equal(linhas[0].pessoa_id, "ana");
  assert.equal(linhas[0].resultado, "acesso_negado");
});
