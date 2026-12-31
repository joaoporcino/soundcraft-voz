import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { comissionarVozPiloto, criarLacoVozPiloto } from "../../src/composicao/voz-piloto.js";
import { cadastrarPerfis, concederEnvios } from "../fixtures/perfis.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarPortaMesaPontos } from "../fixtures/porta-mesa-pontos.js";
import { ajuste, criarFala, operacao, resposta } from "../fixtures/fala-pelo-laco.js";
import { TERMINAL } from "../fixtures/terminal.js";

const ENDERECO = "mesa.invalid";
const NIVEL = "i.3.aux.9.value";
const MUTE = "i.3.aux.9.mute";
const CONFIG = {
  mesa: { endereco: ENDERECO, biblioteca: "fork-fixado" },
  pessoas: [
    { id: "bia", nome: "Bia Fictícia", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
    { id: "caio", nome: "Caio Fictício", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 },
  ],
  fontes: [{ canal: 4, nomes: ["violão"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};

const AUMENTAR = [operacao("ajustar_nivel"), ajuste()];
const MUTAR = [operacao("definir_mute"), resposta({ destino: "d1", canal: "c1", estado: "silenciar" })];
const FIM = [operacao("fim")];

async function preparar(t, { envolverMesa = (porta) => porta } = {}) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-voz-laco-"));
  const banco = criarBancoLocalSQLite(path.join(pasta, "banco.sqlite"), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ }
  });
  const arquivo = path.join(pasta, "piloto.json");

  banco.pessoas.cadastrarPapel({ id: "musico-bia", codigo: "musico-bia", nome: "musico-bia" });
  for (const { id, nome } of CONFIG.pessoas) banco.pessoas.cadastrarPessoa({ id, nome });
  const envios = [{ mesa: ENDERECO, canal: "canal-4", saida: "aux-10" }];
  cadastrarPerfis(banco);
  concederEnvios(banco, "ev", "musico-bia", envios);
  banco.eventos.criarEvento({
    id: "ev", participantes: [{ id: "p-bia", evento: "ev", pessoa: "bia", papeis: ["musico-bia"] }],
  });
  banco.eventos.registrarUltimoEvento("ev");

  const simulador = criarMesaUiSimulada({ sobrescritas: { [NIVEL]: 0.5, [MUTE]: 0 } });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  const chamadas = [];
  const portaMesa = criarPortaMesaPontos({ porta, chamadas });
  t.after(() => portaMesa.encerrar());
  const mesa = envolverMesa(portaMesa);
  const usos = [];
  const laco = criarLacoVozPiloto({
    banco, mesa, registrarUso: (uso) => { usos.push(uso); }, limiteBytes: 65536, maximoAcoes: 3,
  });

  const falar = criarFala({ arquivo, laco, config: CONFIG });
  return { banco, simulador, chamadas, usos, falar, arquivo, laco };
}

const escritas = (c) => c.chamadas.filter(([nome]) => nome !== "observar");

test("o pedido da via vinculada ajusta e desfaz no próprio AUX, sem dados locais no envio", async (t) => {
  const c = await preparar(t);
  const { resultado, corpos } = await c.falar([...AUMENTAR, ...FIM]);
  assert.deepEqual(resultado, {
    estado: "aplicado_simulado", acoes: [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "aplicado_simulado" }],
    origem: { canal_microfone: 20, canal_usb: 30, aux_retorno: 10 },
  });
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`]);
  assert.deepEqual(escritas(c), [["aplicarNivel",
    { mesa: ENDERECO, canal: "canal-4", saida: "aux-10" }, { valor: 55, unidade: "pontos" }]]);
  assert.deepEqual(corpos[0].state, {
    pedido: "aumenta cinco no violão",
    destinos: [{ id: "d1", rotulo: "meu retorno", proprio: true }],
    canais: [{ id: "c1", rotulo: "violão" }],
    permitidos: [{ destino: "d1", canais: ["c1"], operacoes: ["ajustar_nivel", "definir_mute", "desfazer_ajuste"] }],
    plano: [],
  });
  for (const corpo of corpos) {
    assert.doesNotMatch(JSON.stringify(corpo), /bia|Bia|mesa\.invalid|canal-4|aux-10|principal|master|credencial/);
  }
  assert.equal(c.usos.length, 3);

  const desfeito = await c.falar([operacao("desfazer_ajuste"), ...FIM], { frase: "desfaz" });
  assert.equal(desfeito.resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`, `3:::SETD^${NIVEL}^0.5`]);
  const repetido = await c.falar([operacao("desfazer_ajuste"), ...FIM], { frase: "desfaz" });
  assert.equal(repetido.resultado.estado, "sem_ajuste_para_desfazer");
  assert.equal(c.simulador.comandos.length, 2);
});

test("duas ações do plano executam na ordem", async (t) => {
  const c = await preparar(t);
  const { resultado, corpos } = await c.falar([...AUMENTAR, ...MUTAR, ...FIM], { frase: "aumenta cinco no violão e muta ele" });
  assert.equal(resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`, `3:::SETD^${MUTE}^1`]);
  assert.equal(corpos.length, 5);
});

test("NIVEL-MUTE-CONFERIDO: plano trocado pelo intérprete termina em dúvida sem ler nem escrever na mesa", async (t) => {
  const c = await preparar(t);
  const nivel = (extra) => [operacao("ajustar_nivel"), ajuste(extra), ...FIM];
  const mute = (estado) => [operacao("definir_mute"), resposta({ destino: "d1", canal: "c1", estado }), ...FIM];
  for (const [frase, roteiro] of [
    ["coloca o violão em 40", nivel({ direcao: "definir", quantidade: "90" })],
    ["aumenta cinco no violão", nivel({ direcao: "diminuir" })],
    ["não aumenta o violão", nivel()],
    ["aumenta cinco no teclado", nivel()],
    ["aumenta cinco no violão no master", nivel()],
    ["muta o violão", mute("liberar")],
    ["silencia tudo menos o violão", mute("silenciar")],
    ["aumenta cinco no violão e muta ele", nivel()],
    ["aumenta cinco no violão", [operacao("desfazer_ajuste"), ...FIM]],
  ]) {
    const { resultado } = await c.falar(roteiro, { frase });
    assert.equal(resultado.estado, "duvida", frase);
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);
  const certo = await c.falar(nivel({ direcao: "definir", quantidade: "40" }), { frase: "coloca o violão em 40" });
  assert.equal(certo.resultado.estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.4`]);
});

test("via sem vínculo, falta de autorização e pessoa sem concessão não chamam o Jev nem a mesa", async (t) => {
  const c = await preparar(t);
  const semVia = structuredClone(CONFIG);
  delete semVia.pessoas[0].canal_usb;
  for (const [entrada, esperado] of [
    [{ configuracao: semVia }, { estado: "recusado", motivo: "vinculo_microfone_usb_ausente" }],
    [{ pessoa: "desconhecida" }, { estado: "recusado", motivo: "vinculo_microfone_usb_ausente" }],
    [{ autorizarJev: false }, { estado: "recusado", motivo: "provedor_nao_autorizado" }],
    [{ pessoa: "caio" }, { estado: "recusado", motivo: "nada_concedido" }],
  ]) {
    const { resultado, corpos } = await c.falar([...AUMENTAR, ...FIM], entrada);
    delete resultado.origem;
    assert.deepEqual(resultado, esperado);
    assert.equal(corpos.length, 0);
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);
});

test("dúvida, resposta inválida, comentário e revogação durante a interpretação não escrevem", async (t) => {
  const c = await preparar(t);
  for (const [roteiro, estado, rodadas] of [
    [[...AUMENTAR, operacao("duvida")], "duvida", 3],
    [[...AUMENTAR, operacao("definir_mute"), resposta({ destino: "indefinido", canal: "c1", estado: "silenciar" })], "duvida", 4],
    [[operacao("ajustar_nivel"), ajuste({ destino: "dm" })], "falha", 2],
    [FIM, "sem_comando", 1],
    [[...AUMENTAR, () => {
      c.banco.acesso.revogar({
        papel: "musico-bia", permissao: "nivel_envio_mesa", contexto: "ev",
        escopo: { mesa: ENDERECO, canal: "canal-4", saida: "aux-10" },
      });
      return operacao("fim");
    }], "contexto_obsoleto", 3],
  ]) {
    const { resultado, corpos } = await c.falar(roteiro);
    assert.equal(resultado.estado, estado);
    assert.equal(corpos.length, rodadas, estado);
  }
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(c.simulador.comandos, []);
});

test("perda de confirmação interrompe o plano com uma única emissão", async (t) => {
  const c = await preparar(t, { envolverMesa: (porta) => ({
    ...porta,
    async aplicarNivel(pedido) { await porta.aplicarNivel(pedido); return "resultado_desconhecido"; },
  }) });
  const { resultado, corpos } = await c.falar([...AUMENTAR, ...MUTAR, ...FIM], { frase: "aumenta cinco no violão e muta ele" });
  assert.equal(resultado.estado, "resultado_desconhecido");
  assert.deepEqual(resultado.acoes, [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "resultado_desconhecido" }]);
  assert.equal(corpos.length, 5);
  assert.deepEqual(escritas(c).map(([nome]) => nome), ["aplicarNivel"]);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL}^0.55`]);
});

test("comissionar-voz ignora o laço e mantém o catálogo da pessoa", async (t) => {
  const c = await preparar(t);
  const arquivo = path.join(path.dirname(c.arquivo), "comissionar.json");
  writeFileSync(arquivo, JSON.stringify({
    ...CONFIG, fontes: [{ canal: 20, nomes: ["meu microfone"] }],
    travas: { ...CONFIG.travas, passo: 1, passo_maximo: 1, teto: 1 },
  }));
  const usoDoLaco = () => assert.fail("o laço não pode ser usado");
  const corpos = [];
  const resultado = await comissionarVozPiloto({
    arquivo, pessoa: "bia", dispositivo: "Driver USB", api: "ASIO", duracao: 1000, taxa: 48000, prazoMs: 5000,
    python: "p", modelo: "m", autorizarLocal: true, autorizarJev: true,
    alvo: { mesa: "m", revisao: 1, canal: 20, aux: 10, firmware: "3.4.8318-ui24", autorizarTeste: true, prazoMs: 1000 },
  }, {
    laco: { interpretar: usoDoLaco, executar: usoDoLaco },
    terminal: TERMINAL,
    cadastros: { conexaoMesa: { consultar: () => ({ mesa: "m", revisao: 1, adapter: "fork-fixado", endereco: "127.0.0.1:1" }) } },
    obterCredencial: () => "credencial-falsa",
    criarSessao: () => ({
      iniciar: async () => ({ estado: "falha", motivo: "motor_indisponivel" }),
      encerrar: async () => {},
    }),
    fetchImpl: async (...args) => { corpos.push(args); },
  });
  assert.deepEqual(resultado, { estado: "falha", motivo: "motor_indisponivel" });
  assert.equal(corpos.length, 0);
});
