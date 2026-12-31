import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { criarLacoVozPiloto } from "../../src/composicao/voz-piloto.js";
import { PERMISSOES_PROCESSAMENTO } from "../../src/dominio/mesa/processamento-canal.js";
import { cadastrarPerfis, concederEnvios } from "../fixtures/perfis.js";
import { criarComposicaoProcessamentos } from "../../src/composicao/processamentos.js";
import { converterParametroProcessamento } from "../../src/integracoes/adapters/soundcraft-ui-processamentos.js";
import { criarBancoLocalSQLite } from "../../src/integracoes/banco-local-sqlite.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { criarPortaMesaPontos } from "../fixtures/porta-mesa-pontos.js";
import { ajuste, criarFala, operacao, resposta } from "../fixtures/fala-pelo-laco.js";

const ENDERECO = "mesa.invalid";
const CONFIG = {
  mesa: { endereco: ENDERECO, biblioteca: "fork-fixado" },
  pessoas: [
    { id: "bia", nome: "Bia Fictícia", aux_retorno: 10, canal_microfone: 20, canal_usb: 30 },
    { id: "davi", nome: "Davi Fictício", aux_retorno: 8, canal_microfone: 18, canal_usb: 28 },
  ],
  fontes: [{ canal: 3, nomes: ["violão"] }, { canal: 5, nomes: ["voz guia"] }, { canal: 6, nomes: ["bumbo"] }],
  travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
  registro: { guardar_texto: false },
};
/** A configuração do piloto aceita duas pessoas; o dirigente entra no lugar do músico. */
const COM_DIRIGENTE = {
  ...CONFIG, pessoas: [CONFIG.pessoas[0], { id: "caio", nome: "Caio Fictício", aux_retorno: 9, canal_microfone: 19, canal_usb: 29 }],
};
const PESSOAS = [...CONFIG.pessoas, COM_DIRIGENTE.pessoas[1]];
const FIM = [operacao("fim")];
const acao = (id, escolhas) => [operacao(id), resposta(escolhas)];
/** A mensagem que a mesa deve receber; `canal` é o número na mesa. */
const setd = (canal, campo, valor) => {
  const conversao = converterParametroProcessamento({ variante: "i", campo, valor });
  assert.equal(conversao.ok, true);
  return `3:::SETD^i.${canal - 1}.${campo}^${conversao.valorNormalizado}`;
};

const FRASE_GATE = "abre o gate do canal 3 com limiar de menos 40 dB";
const GATE = acao("gate_canal_mesa", { canal: "c1", "limiar-db": "v1" });
const FRASE_COMPRESSOR = "desliga o compressor do violão";
const COMPRESSOR = acao("compressor_canal_mesa", { canal: "c1", bypass: "v1" });
const FRASE_EQ = "no canal 5, corta 3 dB em 400 hertz na banda 2";
const EQ = acao("eq_canal_mesa", { canal: "c2", "banda2-frequencia-hz": "v2", "banda2-ganho-db": "v1" });

async function preparar(t, {
  envolver = (porta) => porta, atrasoMs, prazoConfirmacaoMs = 2000, comProcessamentos = true,
  semEvento = false,
} = {}) {
  const pasta = mkdtempSync(path.join(os.tmpdir(), "soundcraft-voz-processamentos-"));
  const banco = criarBancoLocalSQLite(path.join(pasta, "banco.sqlite"), { criar: true });
  t.after(() => {
    banco.fechar();
    try { rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* Windows */ }
  });

  banco.pessoas.cadastrarPapel({ id: "musico-davi", codigo: "musico-davi", nome: "musico-davi" });
  for (const { id, nome } of PESSOAS) banco.pessoas.cadastrarPessoa({ id, nome });
  const canais = ["canal-3", "canal-5"].map((canal) => ({ mesa: ENDERECO, canal }));
  const envios = ["aux-8", "aux-9"].flatMap((saida) => canais.map((alvo) => ({ ...alvo, saida })));
  cadastrarPerfis(banco);
  concederEnvios(banco, "ev", "musico-davi", envios.filter(({ saida }) => saida === "aux-8"));
  banco.pessoas.cadastrarPapel({ id: "tecnico", codigo: "tecnico", nome: "tecnico" });
  banco.acesso.concederLote(canais.flatMap(escopo => PERMISSOES_PROCESSAMENTO.map(permissao => ({
    papel: "tecnico", permissao, contexto: "ev", escopo,
  }))));
  banco.acesso.concederLote(envios.map(escopo => ({
    papel: "tecnico", permissao: "nivel_envio_mesa", contexto: "ev", escopo,
  })));
  const participante = (pessoa, papel) => ({ id: `p-${pessoa}`, evento: "ev", pessoa, papeis: [papel] });
  banco.eventos.criarEvento({
    id: "ev", participantes: [participante("bia", "tecnico"), participante("caio", "dirigente"),
      participante("davi", "musico-davi")],
  });
  if (!semEvento) banco.eventos.registrarUltimoEvento("ev");

  const simulador = criarMesaUiSimulada({ atrasoMs });
  const porta = await simulador.listen();
  const composicao = criarComposicaoProcessamentos({
    consultarConexao: () => ({ endereco: `127.0.0.1:${porta}` }), prazoObservacaoMs: 2000, prazoConfirmacaoMs,
  });
  const chamadas = [];
  const mesa = criarPortaMesaPontos({ porta, chamadas });
  t.after(async () => {
    await mesa.encerrar();
    await composicao.encerrar();
    await simulador.close();
  });
  const processamentos = envolver({
    observar(alvo) { chamadas.push(["observar", alvo.canal]); return composicao.observar(alvo); },
    aplicar(pedido) { chamadas.push(["aplicar", pedido.alvo.canal]); return composicao.aplicar(pedido); },
  }, { banco, simulador });
  const laco = criarLacoVozPiloto({
    banco, mesa, ...(comProcessamentos && { processamentos }),
    registrarUso: () => {}, limiteBytes: 65536, maximoAcoes: 3,
  });
  const falar = criarFala({ arquivo: path.join(pasta, "piloto.json"), laco, config: CONFIG });
  const dizer = (frase, roteiro, opcoes) => falar(roteiro, { frase, ...opcoes });
  const escritas = async () => { await esperar(60); return [...simulador.comandos]; };
  return { banco, simulador, chamadas, dizer, escritas };
}

const semValores = ({ estado, motivo }) => ({ estado, ...(motivo && { motivo }) });

test("sem evento definido o pedido de processamento é recusado sem ler nem escrever a mesa", async (t) => {
  // O SQLite experimental não grava o evento padrão: sem evento o acesso não pode ser lido e nada segue.
  const c = await preparar(t, { semEvento: true });
  for (const frase of [FRASE_GATE, FRASE_COMPRESSOR, FRASE_EQ, "liga o de-esser da voz guia em 6 quilohertz"]) {
    const { resultado, corpos } = await c.dizer(frase, []);
    assert.deepEqual(semValores(resultado), { estado: "recusado", motivo: "indisponivel" }, frase);
    assert.deepEqual([corpos, c.chamadas, await c.escritas()], [[], [], []], frase);
  }
});

test("cada processamento leva à mesa somente o canal, o campo e o valor ditos, e desfaz uma vez", async (t) => {
  const c = await preparar(t);
  const casos = [
    [FRASE_GATE, GATE, [setd(3, "gate.thresh", -40)]],
    ["no compressor do violão, razão 4 para 1", acao("compressor_canal_mesa", { canal: "c1", razao: "v1" }),
      [setd(3, "dyn.ratio", 4)]],
    ["liga o de-esser da voz guia em 6 quilohertz",
      acao("deesser_canal_mesa", { canal: "c2", "frequencia-hz": "v1", ativo: "v2" }),
      [setd(5, "deesser.freq", 6000), setd(5, "deesser.enabled", true)]],
    [FRASE_EQ, EQ, [setd(5, "eq.b2.freq", 400), setd(5, "eq.b2.gain", -3)]],
    ["passa-altas em cem hertz no canal três", acao("eq_canal_mesa", { canal: "c1", "hpf-frequencia-hz": "v1" }),
      [setd(3, "eq.hpf.freq", 100)]],
    [FRASE_COMPRESSOR, COMPRESSOR, [setd(3, "dyn.bypass", true)]],
  ];
  let antes = 0;
  for (const [frase, roteiro, esperadas] of casos) {
    const { resultado, corpos } = await c.dizer(frase, [...roteiro, ...FIM]);
    assert.equal(resultado.estado, "aplicado_simulado", `${frase}: ${JSON.stringify(resultado)}`);
    assert.deepEqual((await c.escritas()).slice(antes), esperadas, frase);
    antes += esperadas.length;
    assert.equal(corpos.length, 3);
    for (const corpo of corpos) {
      assert.doesNotMatch(JSON.stringify(corpo), /bia|Bia|mesa\.invalid|canal-\d|aux-\d|credencial|valoresDitos/);
    }
  }

  const { corpos } = await c.dizer(FRASE_GATE, [...GATE, ...FIM]);
  assert.deepEqual(corpos[0].state.canais, [
    { id: "c1", rotulo: "violão", numero: 3 }, { id: "c2", rotulo: "voz guia", numero: 5 },
  ]);
  assert.deepEqual(corpos[0].state.permitidosNoCanal, [{
    canais: ["c1", "c2"],
    operacoes: ["gate_canal_mesa", "compressor_canal_mesa", "deesser_canal_mesa", "eq_canal_mesa", "desfazer_ajuste"],
  }]);
  assert.deepEqual(Object.keys(corpos[1].questions), ["canal", "limiar-db"]);
  assert.deepEqual(Object.keys(corpos[1].questions["limiar-db"].criteria), ["v1", "nao_informado", "indefinido"]);
});

test("desfaz logo depois restaura o processamento uma única vez", async (t) => {
  const c = await preparar(t);
  const desfazer = [operacao("desfazer_ajuste"), ...FIM];
  assert.equal((await c.dizer(FRASE_GATE, [...GATE, ...FIM])).resultado.estado, "aplicado_simulado");
  assert.equal((await c.dizer("desfaz", desfazer)).resultado.estado, "aplicado_simulado");
  assert.equal((await c.dizer("desfaz", desfazer)).resultado.estado, "sem_ajuste_para_desfazer");
  const escritas = await c.escritas();
  assert.equal(escritas.length, 2);
  assert.equal(escritas[0], setd(3, "gate.thresh", -40));
  assert.match(escritas[1], /^3:::SETD\^i\.2\.gate\.thresh\^/);
  assert.notEqual(escritas[1], escritas[0]);
});

test("desligar o bypass escreve o processamento ligado, e pôr em bypass o desliga", async (t) => {
  const c = await preparar(t);
  const gate = acao("gate_canal_mesa", { canal: "c1", bypass: "v1" });
  const casos = [
    ["coloca o gate do canal 3 em bypass", true], ["desliga o bypass do gate no canal 3", false],
    ["gate do canal 3 desligado", true], ["sem bypass no gate do canal 3", false],
  ];
  for (const [frase] of casos) {
    const { resultado } = await c.dizer(frase, [...gate, ...FIM]);
    assert.equal(resultado.estado, "aplicado_simulado", `${frase}: ${JSON.stringify(resultado)}`);
  }
  assert.deepEqual(await c.escritas(), casos.map(([, bypass]) => setd(3, "gate.bypass", bypass)));
  assert.notEqual(setd(3, "gate.bypass", true), setd(3, "gate.bypass", false));

  // Forma não reconhecida não escreve, qualquer que seja a opção que o modelo escolha.
  const recusada = await c.dizer("cancela o bypass do gate no canal 3", [...gate, ...FIM]);
  assert.equal(recusada.resultado.acoes, undefined);
  assert.equal((await c.escritas()).length, casos.length);
});

test("duas ações do mesmo pedido executam na ordem, inclusive com ajuste de nível", async (t) => {
  const c = await preparar(t);
  const dois = await c.dizer("abre o gate do canal 3 com limiar de menos 40 dB e desliga o compressor da voz guia", [
    ...GATE, ...acao("compressor_canal_mesa", { canal: "c2", bypass: "v2" }), ...FIM,
  ]);
  assert.equal(dois.resultado.estado, "aplicado_simulado", JSON.stringify(dois.resultado));
  assert.deepEqual(await c.escritas(), [setd(3, "gate.thresh", -40), setd(5, "dyn.bypass", true)]);

  // O primeiro já está no valor pedido: a fila segue para o segundo.
  const repetido = await c.dizer("limiar do gate do canal 3 em menos 40 dB e aumenta cinco no violão no retorno 8", [
    ...GATE, operacao("ajustar_nivel"), ajuste(), ...FIM,
  ]);
  assert.equal(repetido.resultado.estado, "aplicado_simulado", JSON.stringify(repetido.resultado));
  assert.deepEqual(repetido.resultado.acoes.map(({ estado }) => estado), ["sem_alteracao", "aplicado_simulado"]);
  assert.equal((await c.escritas()).length, 3);

  const igual = await c.dizer(FRASE_GATE, [...GATE, ...FIM]);
  assert.equal(igual.resultado.estado, "sem_alteracao");
  assert.equal((await c.escritas()).length, 3);
});

test("músico, dirigente e canal sem concessão não recebem a operação nem leem ou escrevem a mesa", async (t) => {
  const c = await preparar(t);
  for (const [pessoa, configuracao] of [["caio", COM_DIRIGENTE], ["davi", CONFIG]]) {
    for (const roteiro of [
      [operacao("duvida")],
      // Trocar por outra ação não passa pela conferência local.
      [operacao("definir_mute"), resposta({ destino: "d1", canal: "c1", estado: "silenciar" }), ...FIM],
      [operacao("compressor_canal_mesa")],
    ]) {
      const { resultado, corpos } = await c.dizer(FRASE_COMPRESSOR, roteiro, { pessoa, configuracao });
      assert.ok(["duvida", "falha", "interpretacao_invalida"].includes(resultado.estado), JSON.stringify(resultado));
      assert.equal(corpos[0].state.permitidosNoCanal, undefined);
      assert.doesNotMatch(JSON.stringify(corpos[0]), /compressor_canal_mesa|"numero"/);
    }
  }
  // O bumbo está em uso, mas sem concessão: não é oferecido e o pedido não cai noutro canal.
  const bumbo = await c.dizer("desliga o compressor do bumbo", [...COMPRESSOR, ...FIM]);
  assert.equal(bumbo.resultado.estado, "duvida");
  assert.doesNotMatch(JSON.stringify(bumbo.corpos[0].state.canais), /bumbo/);
  const comViolao = await c.dizer("desliga o compressor do bumbo e do violão", [...COMPRESSOR, ...FIM]);
  assert.equal(comViolao.resultado.estado, "duvida");
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.escritas(), []);
});

test("sem a porta de processamentos o laço não oferece nem executa as operações", async (t) => {
  const c = await preparar(t, { comProcessamentos: false });
  const { resultado, corpos } = await c.dizer(FRASE_GATE, [operacao("gate_canal_mesa")]);
  assert.equal(resultado.estado, "falha");
  assert.doesNotMatch(JSON.stringify(corpos[0]), /_canal_mesa|permitidosNoCanal|"numero"/);
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.escritas(), []);
});

test("pedido vago, variação, canal trocado, valor omitido ou inventado não leem nem escrevem", async (t) => {
  const c = await preparar(t);
  const eq = (escolhas) => acao("eq_canal_mesa", escolhas);
  for (const [frase, roteiro] of [
    ["tira um pouco de grave do violão", eq({ canal: "c1" })],
    ["tira um pouco de grave do violão", [operacao("ajustar_nivel"), ajuste({ direcao: "diminuir" })]],
    ["abre o gate do canal 3", acao("gate_canal_mesa", { canal: "c1" })],
    ["aumenta o limiar do gate do canal 3 em 3 dB", GATE],
    ["gate do canal 3 em menos 40 dB", acao("gate_canal_mesa", { canal: "c1" })],
    ["não desliga o compressor do violão", COMPRESSOR],
    ["abre o gate do canal 9 com limiar de menos 40 dB", GATE],
    [FRASE_GATE, acao("gate_canal_mesa", { canal: "c2", "limiar-db": "v1" })],
    [FRASE_EQ, eq({ canal: "c2", "banda2-frequencia-hz": "v2", "banda2-ganho-db": "nao_informado" })],
    [FRASE_EQ, eq({ canal: "c2", "banda2-frequencia-hz": "v2", "banda2-ganho-db": "indefinido" })],
    [FRASE_GATE, acao("compressor_canal_mesa", { canal: "c1", "limiar-db": "v1" })],
    [FRASE_GATE, [operacao("ajustar_nivel"), ajuste({ direcao: "diminuir", quantidade: "40" })]],
  ]) {
    const { resultado } = await c.dizer(frase, [...roteiro, ...FIM]);
    assert.notEqual(resultado.estado, "aplicado_simulado", frase);
    assert.equal(resultado.acoes, undefined, frase);
  }
  // Valor fora das opções enviadas é recusado pela porta.
  const inventado = await c.dizer(FRASE_GATE, [...acao("gate_canal_mesa", { canal: "c1", "limiar-db": "-40" }), ...FIM]);
  assert.equal(inventado.resultado.estado, "falha");
  assert.deepEqual(c.chamadas, []);
  assert.deepEqual(await c.escritas(), []);
});

test("valor fora da faixa ou do passo é recusado pelo adapter sem escrita", async (t) => {
  const c = await preparar(t);
  for (const [frase, motivo] of [
    ["limiar do gate do canal 3 em menos 200 dB", "fora_da_faixa"],
    ["limiar do gate do canal 3 em menos 40,55 dB", "fora_do_passo"],
  ]) {
    const { resultado } = await c.dizer(frase, [...GATE, ...FIM]);
    assert.deepEqual(semValores(resultado), { estado: "invalido", motivo });
  }
  assert.deepEqual(c.chamadas.filter(([nome]) => nome === "aplicar"), []);
  assert.deepEqual(await c.escritas(), []);
});

test("revogação entre a interpretação e o efeito ou durante a leitura não escreve", async (t) => {
  let aoObservar;
  const c = await preparar(t, { envolver: (porta) => ({
    ...porta,
    async observar(alvo) {
      const retrato = await porta.observar(alvo);
      await aoObservar?.();
      return retrato;
    },
  }) });
  const revogar = (canal) => c.banco.acesso.revogar({
    papel: "tecnico", permissao: "gate_canal_mesa", contexto: "ev", escopo: { mesa: ENDERECO, canal },
  });

  aoObservar = () => revogar("canal-3");
  const naLeitura = await c.dizer(FRASE_GATE, [...GATE, ...FIM]);
  assert.equal(naLeitura.resultado.estado, "negado", JSON.stringify(naLeitura.resultado));

  aoObservar = undefined;
  const antesDoEfeito = await c.dizer("limiar do gate da voz guia em menos 40 dB", [
    ...acao("gate_canal_mesa", { canal: "c2", "limiar-db": "v1" }), ...FIM,
  ], {
    intervir: (laco) => ({
      interpretar: laco.interpretar,
      executar(comando, sinal) {
        revogar("canal-5");
        return laco.executar(comando, sinal);
      },
    }),
  });
  assert.equal(antesDoEfeito.resultado.estado, "contexto_obsoleto", JSON.stringify(antesDoEfeito.resultado));
  assert.deepEqual(c.chamadas, [["observar", "canal-3"]]);
  assert.deepEqual(await c.escritas(), []);
});

test("mudança na mesa entre a leitura e o efeito é conflito sem escrita", async (t) => {
  const c = await preparar(t, { envolver: (porta, { simulador }) => ({
    ...porta,
    async observar(alvo) {
      const retrato = await porta.observar(alvo);
      simulador.alterar("i.2.gate.thresh", 0.2);
      await esperar(100);
      return retrato;
    },
  }) });
  const { resultado } = await c.dizer(FRASE_GATE, [...GATE, ...FIM]);
  assert.equal(resultado.estado, "conflito", JSON.stringify(resultado));
  assert.deepEqual(await c.escritas(), []);
});

test("perda de confirmação para o plano com uma única emissão, sem reenvio nem desfazer", async (t) => {
  const c = await preparar(t, { atrasoMs: 400, prazoConfirmacaoMs: 50 });
  const { resultado } = await c.dizer("abre o gate do canal 3 com limiar de menos 40 dB e desliga o compressor da voz guia", [
    ...GATE, ...acao("compressor_canal_mesa", { canal: "c2", bypass: "v2" }), ...FIM,
  ]);
  assert.equal(resultado.estado, "resultado_desconhecido", JSON.stringify(resultado));
  assert.equal(resultado.acoes.length, 1);
  c.simulador.derrubarClientes();
  await esperar(2600);
  assert.deepEqual(await c.escritas(), [setd(3, "gate.thresh", -40)]);
  const desfeito = await c.dizer("desfaz", [operacao("desfazer_ajuste"), ...FIM]);
  assert.equal(desfeito.resultado.estado, "sem_ajuste_para_desfazer");
  assert.equal((await c.escritas()).length, 1);
});

test("CORTE-GRAVES-AGUDOS: o corte dito chega à mesa e desfaz, e o plano com o filtro trocado não escreve", async (t) => {
  const c = await preparar(t);
  const corte = (campo) => [...acao("eq_canal_mesa", { canal: "c1", [campo]: "v1" }), ...FIM];
  const frase = "corta os agudos do canal três acima de 8 quilohertz";
  assert.equal((await c.dizer(frase, corte("lpf-frequencia-hz"))).resultado.estado, "aplicado_simulado");
  assert.equal((await c.dizer("corta os graves do violão em cem hertz", corte("hpf-frequencia-hz"))).resultado.estado, "aplicado_simulado");
  assert.deepEqual(await c.escritas(), [setd(3, "eq.lpf.freq", 8000), setd(3, "eq.hpf.freq", 100)]);
  assert.equal((await c.dizer("desfaz", [operacao("desfazer_ajuste"), ...FIM])).resultado.estado, "aplicado_simulado");
  assert.match((await c.escritas()).at(-1), /^3:::SETD\^i\.2\.eq\.hpf\.freq\^/);
  // Sem valor utilizável não há candidato a escolher; com valor, a conferência recusa o plano.
  for (const [recusada, escolhas] of [
    ["corta os agudos do canal 3", {}], ["corta os graves do canal 3 acima de 100 hertz", { "hpf-frequencia-hz": "v1" }],
    ["não corta os graves do canal 3 em 100 hertz", { "hpf-frequencia-hz": "v1" }],
    ["corta os agudos do canal 3 em 8 quilohertz e capricha nos graves", { "lpf-frequencia-hz": "v1" }],
  ]) {
    const { resultado } = await c.dizer(recusada, [...acao("eq_canal_mesa", { canal: "c1", ...escolhas }), ...FIM]);
    assert.equal(resultado.estado, "duvida", `${recusada}: ${JSON.stringify(resultado)}`);
  }
  assert.equal((await c.escritas()).length, 3);
});
