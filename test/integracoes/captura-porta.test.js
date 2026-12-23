import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import test from "node:test";
import { criarCapturadorAudio } from "../../src/integracoes/captura-porta.js";
import { criarFonteAudioSimulada } from "../fixtures/fonte-audio-simulada.js";

const pedido = { entrada: "usb-ficticia", canais: [29, 30], formato: { taxa: 48000, representacao: "int16", quadrosPorBloco: 4 } };
const silencio = [[0, 0, 0, 0], [0, 0, 0, 0]];
const amostras = (dados) => Array.from({ length: dados.length / 2 }, (_, indice) => dados.readInt16LE(indice * 2));

async function capturando(opcoesDaFonte, opcoes = {}) {
  const fonte = criarFonteAudioSimulada(opcoesDaFonte);
  const capturador = criarCapturadorAudio({ backend: fonte.backend });
  const blocos = [];
  const fins = [];
  const inicio = await capturador.iniciarCaptura(pedido, {
    aoBloco: (bloco) => blocos.push(bloco), aoEncerrar: (fim) => fins.push(fim), ...opcoes,
  });
  assert.equal(inicio.estado, "capturando");
  return { fonte, capturador, blocos, fins, inicio };
}

test("descoberta distingue lista vazia, falta de suporte, resposta inválida e erro do backend", async () => {
  const listar = (backend) => criarCapturadorAudio({ backend: { abrir() {}, ...backend } }).listarEntradas();
  assert.deepEqual(await listar({ listar: () => [] }), { estado: "ok", entradas: [] });
  assert.deepEqual(await listar({ listar: () => [{ identificador: "a" }] }), {
    estado: "ok", entradas: [{ identificador: "a", nome: null, api: null, canais: null, taxas: null }],
  });
  assert.deepEqual(await listar({}), { estado: "falha", motivo: "descoberta_nao_suportada" });
  assert.deepEqual(await listar({ listar: () => [{ nome: "sem identificador" }] }), { estado: "falha", motivo: "descoberta_invalida" });
  assert.deepEqual(await listar({ listar() { throw new Error("segredo"); } }), { estado: "falha", motivo: "falha_descoberta" });
  assert.deepEqual(await listar({ listar() { throw Object.assign(new Error(), { motivo: "backend_indisponivel" }); } }),
    { estado: "falha", motivo: "backend_indisponivel" });
});

test("configuração inválida é recusada antes da descoberta e da abertura", async () => {
  const fonte = criarFonteAudioSimulada();
  const capturador = criarCapturadorAudio({ backend: fonte.backend });
  const casos = [
    [{ entrada: "" }, "entrada_invalida"],
    [{ entrada: 0 }, "entrada_invalida"],
    [{ canais: [] }, "canais_invalidos"],
    [{ canais: [0] }, "canais_invalidos"],
    [{ canais: [65] }, "canais_invalidos"],
    [{ canais: [29, 29] }, "canais_invalidos"],
    [{ formato: undefined }, "formato_invalido"],
    [{ formato: { ...pedido.formato, taxa: 7999 } }, "formato_invalido"],
    [{ formato: { ...pedido.formato, representacao: "int24" } }, "formato_invalido"],
    [{ formato: { ...pedido.formato, quadrosPorBloco: 48001 } }, "formato_invalido"],
  ];
  for (const [troca, motivo] of casos) {
    assert.deepEqual(await capturador.iniciarCaptura({ ...pedido, ...troca }, { aoBloco() {} }), { estado: "recusado", motivo });
  }
  assert.deepEqual(await capturador.iniciarCaptura(pedido), { estado: "recusado", motivo: "consumidor_invalido" });
  assert.equal(fonte.listagens, 0);
  assert.equal(fonte.aberturas.length, 0);
  assert.equal(capturador.estado(), "inativa");
});

test("entrada, via ou taxa que a descoberta não confirma é recusada sem substituto", async () => {
  const entrada = { identificador: "usb-ficticia", canais: 32, taxas: [48000] };
  const casos = [
    [[], "entrada_nao_encontrada"],
    [[{ ...entrada, identificador: "outra" }], "entrada_nao_encontrada"],
    [[entrada, entrada], "entrada_ambigua"],
    [[{ ...entrada, canais: null }], "canais_desconhecidos"],
    [[{ ...entrada, canais: 29 }], "canal_fora_da_faixa"],
    [[{ ...entrada, taxas: [44100] }], "formato_nao_suportado"],
  ];
  for (const [entradas, motivo] of casos) {
    const fonte = criarFonteAudioSimulada({ entradas });
    const capturador = criarCapturadorAudio({ backend: fonte.backend });
    assert.deepEqual(await capturador.iniciarCaptura(pedido, { aoBloco() {} }), { estado: "recusado", motivo });
    assert.equal(fonte.aberturas.length, 0);
    assert.equal(capturador.estado(), "inativa");
  }
});

test("falha de abertura ou formato divergente não entrega áudio e libera o fluxo aberto", async () => {
  for (const [ajustar, motivo, abertos] of [
    [(fonte) => { fonte.abrirFalha = "permissao_negada"; }, "permissao_negada", 0],
    [(fonte) => { fonte.abrirFalha = "texto bruto do driver"; }, "falha_abertura", 0],
    [(fonte) => { fonte.negociar = (formato) => ({ ...formato, taxa: 44100 }); }, "formato_negociado_divergente", 1],
    [(fonte) => { fonte.negociar = (formato) => ({ ...formato, canais: 1 }); }, "formato_negociado_divergente", 1],
  ]) {
    const fonte = criarFonteAudioSimulada();
    ajustar(fonte);
    const capturador = criarCapturadorAudio({ backend: fonte.backend });
    const fins = [];
    assert.deepEqual(await capturador.iniciarCaptura(pedido, { aoBloco: assert.fail, aoEncerrar: (fim) => fins.push(fim) }),
      { estado: "falha", motivo });
    assert.equal(capturador.estado(), "falhou");
    assert.equal(fonte.aberturas.length, abertos);
    assert.deepEqual(fonte.aberturas.map(({ iniciado, fechado }) => [iniciado, fechado]), abertos ? [[0, 1]] : []);
    assert.deepEqual(fins, []);
  }
});

test("duas vias simultâneas chegam separadas, na ordem pedida e em cópias próprias", async () => {
  const { fonte, blocos, inicio } = await capturando();
  assert.deepEqual(inicio.formato, { ...pedido.formato, canais: [29, 30], organizacao: "separada" });
  const origem = fonte.emitir([[1, 2, 3, 4], [-1, -2, -3, -4]]);
  origem.fill(0);
  fonte.emitir(silencio);
  assert.deepEqual(blocos.map(({ execucao, sequencia, canal, dados }) => [execucao, sequencia, canal, amostras(dados)]), [
    [inicio.execucao, 1, 29, [1, 2, 3, 4]],
    [inicio.execucao, 1, 30, [-1, -2, -3, -4]],
    [inicio.execucao, 2, 29, [0, 0, 0, 0]],
    [inicio.execucao, 2, 30, [0, 0, 0, 0]],
  ]);
});

test("perda, salto, bloco incompleto e desconexão interrompem, liberam uma vez e descartam o tardio", async () => {
  for (const [provocar, motivo] of [
    [(fonte) => fonte.emitir(silencio, { perda: true }), "descontinuidade_de_captura"],
    [(fonte) => fonte.emitir(silencio, { sequencia: 3 }), "descontinuidade_de_captura"],
    [(fonte) => fonte.emitir(silencio, { sequencia: 1 }), "descontinuidade_de_captura"],
    [(fonte) => fonte.emitir([[0], [0]]), "bloco_de_captura_incompleto"],
    [(fonte) => fonte.aberturas[0].eventos.aoFalha("desconexao"), "desconexao"],
    [(fonte) => fonte.aberturas[0].eventos.aoFalha("texto bruto"), "falha_dispositivo_audio"],
  ]) {
    const { fonte, capturador, blocos, fins, inicio } = await capturando();
    fonte.emitir(silencio);
    provocar(fonte);
    fonte.emitir(silencio);
    fonte.aberturas[0].eventos.aoFalha("desconexao");
    assert.equal(blocos.length, 2);
    assert.equal(capturador.estado(), "interrompida");
    assert.deepEqual(fins, [{ execucao: inicio.execucao, estado: "interrompida", motivo }]);
    assert.equal(fonte.aberturas[0].fechado, 1);
    assert.deepEqual(await capturador.encerrarCaptura(inicio.execucao), { estado: "encerrada" });
    assert.equal(fonte.aberturas[0].fechado, 1);
    assert.equal(fonte.aberturas.length, 1);
  }
});

test("falha do consumidor interrompe a captura, inclusive quando é uma promessa rejeitada", async () => {
  for (const aoBloco of [() => { throw new Error("consumidor"); }, async () => { throw new Error("consumidor"); }]) {
    const { fonte, capturador, fins } = await capturando(undefined, { aoBloco });
    fonte.emitir(silencio);
    await new Promise(setImmediate);
    assert.equal(capturador.estado(), "interrompida");
    assert.equal(fins[0].motivo, "falha_consumidor");
    assert.equal(fonte.aberturas[0].fechado, 1);
  }
});

test("encerramento é idempotente, descarta vias restantes e não afeta a execução seguinte", async () => {
  const fonte = criarFonteAudioSimulada();
  const capturador = criarCapturadorAudio({ backend: fonte.backend });
  const vias = [];
  const fins = [];
  const primeira = await capturador.iniciarCaptura(pedido, {
    aoBloco: (bloco) => { vias.push(bloco.canal); void capturador.encerrarCaptura(bloco.execucao); },
    aoEncerrar: (fim) => fins.push(fim),
  });
  fonte.emitir(silencio);
  assert.deepEqual(vias, [29]);
  assert.deepEqual(await capturador.encerrarCaptura(primeira.execucao), { estado: "encerrada" });
  assert.deepEqual(fins, [{ execucao: primeira.execucao, estado: "encerrada", motivo: "solicitado" }]);

  const blocos = [];
  const segunda = await capturador.iniciarCaptura(pedido, { aoBloco: (bloco) => blocos.push(bloco) });
  assert.notEqual(segunda.execucao, primeira.execucao);
  assert.deepEqual(await capturador.encerrarCaptura(primeira.execucao), { estado: "encerrada" });
  fonte.emitir(silencio, { abertura: fonte.aberturas[0] });
  fonte.aberturas[0].eventos.aoFalha("desconexao");
  fonte.emitir(silencio);
  assert.equal(capturador.estado(), "capturando");
  assert.deepEqual(blocos.map((bloco) => bloco.sequencia), [1, 1]);
  assert.deepEqual(fonte.aberturas.map(({ fechado }) => fechado), [1, 0]);
  assert.deepEqual(await capturador.encerrarCaptura("inexistente"), { estado: "recusado", motivo: "execucao_desconhecida" });
});

test("segunda captura simultânea é recusada sem abrir outro fluxo", async () => {
  const { fonte, capturador } = await capturando();
  assert.deepEqual(await capturador.iniciarCaptura(pedido, { aoBloco() {} }),
    { estado: "recusado", motivo: "captura_em_andamento" });
  assert.equal(fonte.aberturas.length, 1);
  assert.equal(capturador.estado(), "capturando");
});

test("cancelamento antes, durante a abertura e durante a captura não deixa fluxo nem ouvinte", async () => {
  const fonte = criarFonteAudioSimulada();
  const capturador = criarCapturadorAudio({ backend: fonte.backend });
  const antes = AbortSignal.abort();
  assert.deepEqual(await capturador.iniciarCaptura(pedido, { aoBloco: assert.fail, sinal: antes }), { estado: "cancelado" });
  assert.equal(fonte.listagens, 0);

  const durante = new AbortController();
  let concluirAbertura;
  fonte.aguardarAbertura = new Promise((resolver) => { concluirAbertura = resolver; });
  const pendente = capturador.iniciarCaptura(pedido, { aoBloco: assert.fail, sinal: durante.signal });
  await new Promise(setImmediate);
  durante.abort();
  assert.deepEqual(await pendente, { estado: "cancelado" });
  assert.equal(fonte.aberturas[0].eventos.sinal.aborted, true);
  concluirAbertura();
  await new Promise(setImmediate);
  assert.deepEqual([fonte.aberturas[0].iniciado, fonte.aberturas[0].fechado], [0, 1]);
  assert.equal(getEventListeners(durante.signal, "abort").length, 0);

  fonte.aguardarAbertura = undefined;
  const captura = new AbortController();
  const blocos = [];
  const inicio = await capturador.iniciarCaptura(pedido, { aoBloco: (bloco) => blocos.push(bloco), sinal: captura.signal });
  captura.abort();
  fonte.emitir(silencio);
  assert.deepEqual(await capturador.encerrarCaptura(inicio.execucao), { estado: "encerrada" });
  assert.equal(blocos.length, 0);
  assert.equal(fonte.aberturas[1].fechado, 1);
  assert.equal(getEventListeners(captura.signal, "abort").length, 0);
});

test("recusa, falha e encerramento removem o ouvinte do sinal externo", async () => {
  const { signal } = new AbortController();
  const fonte = criarFonteAudioSimulada();
  const capturador = criarCapturadorAudio({ backend: fonte.backend });
  const iniciar = (troca) => capturador.iniciarCaptura({ ...pedido, ...troca }, { aoBloco() {}, sinal: signal });
  await iniciar({ entrada: "ausente" });
  fonte.abrirFalha = "dispositivo_ausente";
  await iniciar();
  fonte.abrirFalha = undefined;
  await capturador.encerrarCaptura((await iniciar()).execucao);
  assert.equal(getEventListeners(signal, "abort").length, 0);
});

test("falha ao liberar o fluxo fica observável no encerramento", async () => {
  const { fonte, capturador, inicio } = await capturando();
  fonte.fecharFalha = true;
  assert.deepEqual(await capturador.encerrarCaptura(inicio.execucao), { estado: "falha", motivo: "falha_ao_liberar" });
  assert.equal(capturador.estado(), "falhou");
});
