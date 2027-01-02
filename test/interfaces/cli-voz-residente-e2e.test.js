import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { cadastrarPerfis, concederEnvios } from "../fixtures/perfis.js";
import { criarArmazemGravacoes } from "../../src/integracoes/gravacoes-voz-locais.js";
import { executarCli } from "../../src/interfaces/cli-leitura.js";
import { executarEscutaTui } from "../../src/interfaces/tui-entrada.js";
import { criarPortasDaEscuta, criarPortasDaSimulacao } from "../../src/composicao/portas-mesa.js";
import { criarBackendSounddevice } from "../../src/integracoes/adapters/captura-continua-sounddevice.js";
import { amplitudeDe, fala, pcm, wav } from "../fixtures/audio-sintetico.js";
import { criarBancoJsonTeste, descartarTrocasPreparo } from "../fixtures/banco-local-json.js";
import { ajuste, operacao, resposta } from "../fixtures/fala-pelo-laco.js";
import { criarMesaUiSimulada } from "../fixtures/mesa-ui-simulada.js";
import { TERMINAL } from "../fixtures/terminal.js";
import { PESSOA, responder } from "../fixtures/voz-cadastro-cli.js";

const NIVEL_BIA = "i.3.aux.9.value";
const NIVEL_CAIO = "i.3.aux.8.value";
const FRASES = { 1000: "Mesa de som, aumenta cinco no violão no meu retorno", 2000: "o violão do caio está alto demais" };

/** O residente exige confiança mínima: cada escolha falsa informa a sua. */
const comConfianca = (resposta) => resposta && {
  ...resposta, answers: Object.fromEntries(Object.entries(resposta.answers)
    .map(([id, escolha]) => [id, { confidence: 1, ...escolha }])),
};

async function preparar(t, {
  semArquivo = false, endereco, papelBia = "musico", perfilRestrito = false, sobrescritas = {}, listas, mesaCadastrada = false,
} = {}) {
  const pasta = await mkdtemp(join(tmpdir(), "soundcraft-residente-"));
  t.after(() => rm(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const arquivo = (nome) => join(pasta, nome);
  const simulador = criarMesaUiSimulada({
    sobrescritas: { [NIVEL_BIA]: 0.5, [NIVEL_CAIO]: 0.5, ...sobrescritas }, listas,
  });
  const porta = await simulador.listen();
  t.after(() => simulador.close());
  const conexao = endereco ?? `127.0.0.1:${porta}`;
  // Sem mesa cadastrada no endereço do piloto, o ID dela nas concessões é o próprio endereço.
  const mesa = mesaCadastrada ? "mesa-residente" : conexao;
  if (!semArquivo) await writeFile(arquivo("piloto.json"), JSON.stringify({
    mesa: { endereco: conexao, biblioteca: "fork-fixado" },
    pessoas: [{ id: "bia", nome: "Bia Fictícia", aux_retorno: 10 }, { id: "caio", nome: "Caio Fictício", aux_retorno: 9 }],
    fontes: [{ canal: 4, nomes: ["violão"] }],
    travas: { passo: 5, passo_maximo: 5, teto: 70, comandos_por_minuto: 6, duracao_maxima_fala_ms: 8000 },
    registro: { guardar_texto: false },
  }));
  await writeFile(arquivo("bia.wav"), wav(fala(1000)));
  await writeFile(arquivo("caio.wav"), wav(fala(2000)));

  const banco = criarBancoJsonTeste(arquivo("cadastro.json"));
  banco.pessoas.cadastrarPapel({ id: "musico", codigo: "musico", nome: "musico" });
  banco.pessoas.cadastrarPessoa({ id: "bia", nome: "Bia Fictícia" });
  banco.pessoas.cadastrarPessoa({ id: "caio", nome: "Caio Fictício" });
  if (mesaCadastrada) {
    banco.equipamentos.cadastrarEquipamento({
      id: mesa, nome: "Mesa", tipo: "mesa_digital", portas: [{ codigo: "AUX1", nome: "AUX1", funcaoAudio: "saida" }],
    });
    banco.conexaoMesa.salvar({ mesa, endereco: conexao, adapter: "fork-fixado", revisao: 0 });
  }
  const envio = (saida) => [{ mesa, canal: "canal-4", saida }];
  cadastrarPerfis(banco);
  if (!semArquivo) concederEnvios(banco, "ev", "musico", [...envio("aux-10"), ...envio("aux-9")]);
  banco.eventos.criarEvento({ id: "ev", nome: "Culto", participantes: ["bia", "caio"].map((pessoa) => (
    { id: `p-${pessoa}`, evento: "ev", pessoa, papeis: [pessoa === "bia" ? papelBia : "musico"] })) });
  banco.eventos.registrarUltimoEvento("ev");
  for (const [via, pessoa] of [[1, "bia"], [2, "caio"]]) {
    banco.entradasComputador.definir({ pessoa, dispositivo: semArquivo ? "Microfone do notebook" : "Interface Fictícia", api: "ASIO", via,
      revisao: banco.entradasComputador.consultar().revisao });
  }
  if (perfilRestrito) {
    // No coral o músico vale como `ouvinte`, um perfil sem concessão.
    banco.pessoas.cadastrarPapel({ id: "ouvinte", codigo: "ouvinte", nome: "Ouvinte" });
    const executar = (acao, pedido) => {
      const { encarnacao, contador: revisao } = banco.etapas.executar("listar", { evento: "ev" }, () => true).revisao;
      return banco.etapas.executar(acao, { evento: "ev", id: "coral", ...pedido, encarnacao, revisao }, () => true);
    };
    executar("criar", { nome: "Coral" });
    executar("definir_perfil", { papel: "musico", perfil: "ouvinte" });
    assert.equal(banco.etapas.executar("trocar", { id: "coral" }, () => true).estado, "etapa_trocada");
  }
  descartarTrocasPreparo(banco);

  async function rodar({
    banco: cadastros = banco, aoTranscrever, aoInterpretar, audios, extras = [], autorizarJev = "true", frases = FRASES, ambiente = {}, roteiro = [operacao("ajustar_nivel"), ajuste(), operacao("fim")],
  } = {}) {
    const corpos = [];
    const transcritos = [];
    let cargas = 0;
    const saida = { stdout: "", stderr: "" };
    const piloto = semArquivo ? [] : ["--config", arquivo("piloto.json")];
    const codigo = await executarCli(["voz", "residente", "simular", ...piloto,
      "--audios", audios ?? `bia=${arquivo("bia.wav")},caio=${arquivo("caio.wav")}`, "--prazo-ms", "5000",
      "--autorizar-local", "true", "--autorizar-jev", autorizarJev, ...extras, "--json"], {
      cadastros, terminal: TERMINAL,
      stdout: { write: (parte) => { saida.stdout += parte; } },
      stderr: { write: (parte) => { saida.stderr += parte; } },
      ambiente: {
        SOUNDCRAFT_PYTHON: "python-modelo", SOUNDCRAFT_PARAKEET_MODELO: "modelo-local",
        TYPESAFE_API_KEY: "credencial-falsa", SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3",
        SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0", SOUNDCRAFT_REGISTRO: arquivo("historico.jsonl"), ...ambiente,
      },
      async fetchJev(_url, { body }) {
        corpos.push(JSON.parse(body));
        await aoInterpretar?.(corpos.length);
        // Pedidos sobrepostos chamam o provedor em qualquer ordem: aí o roteiro é separado pela frase.
        const rodada = Array.isArray(roteiro) ? roteiro[corpos.length - 1] : roteiro[corpos.at(-1).state.pedido]?.shift();
        if (rodada === undefined) throw new Error("chamada além do roteiro");
        // Uma resposta pronta vem com `answers`; as demais rodadas são as do cadastro por voz.
        return Response.json(rodada.answers ? comConfianca(rodada) : responder(corpos.at(-1), rodada));
      },
      vozResidente: {
        intervaloMs: 1,
        criarSessao: () => ({
          iniciar: async () => { cargas += 1; return { estado: "pronto" }; },
          encerrar: async () => {},
          async motor({ audio }) {
            const texto = frases[amplitudeDe(audio.subarray(44))];
            transcritos.push(texto);
            await aoTranscrever?.(transcritos.length);
            return texto ? { estado: "transcrito", texto } : { estado: "sem_fala" };
          },
        }),
      },
    });
    // Um comando ainda em trânsito apareceria aqui antes da conferência.
    await esperar(50);
    const linhas = saida.stdout.trim().split("\n").filter(Boolean).map((linha) => JSON.parse(linha));
    return { codigo, corpos, transcritos, saida, linhas, cargas };
  }
  return { rodar, simulador, arquivo, banco, conexao };
}

test("PALAVRA-SIMULACAO: o pedido com a palavra altera só o retorno da pessoa daquela via", async (t) => {
  const c = await preparar(t);
  const { codigo, corpos, transcritos, saida, linhas } = await c.rodar();
  assert.equal(codigo, 0, saida.stdout + saida.stderr);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.deepEqual(transcritos.sort(), Object.values(FRASES).sort());
  assert.equal(corpos.length, 3);
  for (const corpo of corpos) assert.equal(corpo.state.pedido, "aumenta cinco no violão no meu retorno");
  // Sem --cadastro a pergunta do tipo não existe: as chamadas são só as do laço de som.
  assert.equal(corpos.some(({ questions }) => "tipo" in questions), false);

  assert.deepEqual(linhas.map(({ tipo, estado, pessoa }) => [tipo, estado, pessoa]), [
    ["escutando", undefined, undefined], ["pedido", "aplicado_simulado", "bia"], [undefined, "concluido", undefined],
  ]);
  assert.equal(linhas.at(-1).contadores.pedidos, 1);
  assert.equal(linhas.at(-1).contadores.sem_palavra, 1);

  const historico = await readFile(c.arquivo("historico.jsonl"), "utf8");
  assert.deepEqual(historico.trim().split("\n").map((linha) => JSON.parse(linha).tipo), [undefined, "comando_voz", "sessao_voz"]);
  assert.match(historico, /"bia"/);
  for (const onde of [saida.stdout, saida.stderr, historico, JSON.stringify(corpos)]) {
    assert.doesNotMatch(onde, /alto demais|do caio/);
  }
});

test("PALAVRA-CONTINUACAO: na simulação, o pedido em partes que termina junto do arquivo vira um só envio", async (t) => {
  const c = await preparar(t);
  // A segunda parte acaba no último byte: o silêncio depois do arquivo precisa fechar o trecho e o pedido.
  await writeFile(c.arquivo("bia.wav"), wav(Buffer.concat([fala(1000), pcm(500, 3000)])));
  const { linhas, corpos, saida } = await c.rodar({
    audios: `bia=${c.arquivo("bia.wav")}`, frases: { 1000: "Mesa de som, aumenta cinco no violão no", 3000: "meu retorno" },
  });
  assert.deepEqual(corpos.map(({ state }) => state.pedido), Array(3).fill("aumenta cinco no violão no meu retorno"), saida.stdout);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.equal(linhas.at(-1).contadores.pedidos, 1);
});

test("PALAVRA-SIMULACAO: os filtros e os controles do laço também valem, e o perfil da etapa não limita o operador", async (t) => {
  const pedidos = [
    ["liga o solo do canal 4", [operacao("solo_canal_mesa"), resposta({ canal: "c1", solo: "k1" }), operacao("fim")], "solo^1"],
    ["desliga o compressor do violão",
      [operacao("compressor_canal_mesa"), resposta({ canal: "c1", bypass: "v1" }), operacao("fim")], "dyn.bypass^1"],
  ];
  for (const [frase, roteiro, quadro] of pedidos) {
    const c = await preparar(t, { papelBia: "administrador", perfilRestrito: true });
    const { linhas } = await c.rodar({ frases: { ...FRASES, 1000: `Mesa de som, ${frase}` }, roteiro });
    assert.deepEqual([linhas[1].estado, c.simulador.comandos], ["aplicado_simulado", [`3:::SETD^i.3.${quadro}`]], frase);
  }
  const musico = await preparar(t, { perfilRestrito: true });
  const { corpos, linhas } = await musico.rodar();
  assert.deepEqual([linhas[1].estado, linhas[1].motivo], ["recusado", "perfil_da_etapa"]);
  assert.deepEqual([corpos, musico.simulador.comandos], [[], []]);
});

test("PALAVRA-SIMULACAO: sem evento definido e sem perfil habitual o residente recusa ganho, grupo de mute e filtro antes do Jev", async (t) => {
  for (const frase of [
    "coloca o ganho do canal 4 em 20 dB", "liga o grupo de mute 2", "desliga o compressor do violão",
  ]) {
    const c = await preparar(t, { papelBia: "administrador" });
    c.banco.calendario.encerrar({});
    descartarTrocasPreparo(c.banco);
    const { corpos, linhas } = await c.rodar({ frases: { ...FRASES, 1000: `Mesa de som, ${frase}` }, roteiro: [] });
    assert.deepEqual([linhas[1].estado, linhas[1].motivo], ["recusado", "nada_concedido"], frase);
    assert.deepEqual([corpos, c.simulador.comandos], [[], []], frase);
  }
});

test("ACL-VOZ: o serviço esvazia o evento padrão ao iniciar, e a simulação não", async (t) => {
  const c = await prepararEscuta(t);
  c.banco.eventos.adicionarParticipante("evento-padrao", { id: "evento-padrao-bia", pessoa: "bia", papeis: ["musico"] });
  const participantes = () => c.banco.eventos.consultarEvento("evento-padrao").participantes.length;
  await c.rodar({ audios: "bia=" + c.arquivo("bia.wav") });
  assert.equal(participantes(), 1);
  const e = escuta(t, c, { aoAbrir: (parar) => setImmediate(parar) });
  assert.equal(await e.execucao, 0);
  assert.equal(participantes(), 0);
});

test("PALAVRA-SIMULACAO: mesa fora do loopback, áudio inválido e falta de autorização não produzem efeito", async (t) => {
  for (const [preparo, opcoes, esperado] of [
    [{}, { autorizarJev: "false" }, { estado: "recusado", motivo: "provedor_nao_autorizado" }],
    [{}, { audios: "ana=nada.wav" }, { estado: "recusado", motivo: "entrada_computador_nao_definida", pessoa: "ana" }],
    [{}, { audios: "bia=nada.wav" }, { estado: "recusado", motivo: "audio_simulado_ilegivel" }],
    [{}, { audios: "sem-igual" }, { estado: "recusado", motivo: "audios_invalidos" }],
  ]) {
    const c = await preparar(t, preparo);
    const { codigo, corpos, transcritos, linhas } = await c.rodar(opcoes);
    assert.equal(codigo, 1);
    assert.deepEqual(linhas, [esperado]);
    assert.deepEqual([corpos, transcritos, c.simulador.comandos], [[], [], []]);
    assert.equal(existsSync(c.arquivo("historico.jsonl")), false);
  }
  const fisica = await preparar(t, { endereco: "192.168.0.10" });
  const { corpos, transcritos, linhas } = await fisica.rodar();
  assert.deepEqual(linhas, [{ estado: "recusado", motivo: "mesa_fora_da_simulacao" }]);
  assert.deepEqual([corpos, transcritos, fisica.simulador.comandos], [[], [], []]);
});

const MESA = "mesa-topologia";
const AUMENTAR = [operacao("ajustar_nivel"), ajuste(), operacao("fim")];

function conectar(banco, endereco, mesa = MESA) {
  banco.conexaoMesa.salvar({ mesa, endereco, adapter: "fork-fixado", revisao: 0 });
}

async function comVinculos(t, { semRetorno = false, ...opcoes } = {}) {
  const c = await preparar(t, { semArquivo: true, ...opcoes });
  const { banco } = c;
  conectar(banco, c.conexao);
  const revisao = () => banco.vinculosEntrada.consultar(MESA).revisao;
  function equipamento(id, nome, funcaoAudio) {
    banco.equipamentos.cadastrarEquipamento({
      id, nome, tipo: "equipamento", portas: [{ codigo: "p", nome: "p", funcaoAudio }],
    });
  }
  const usar = (equipamento, pessoa) => banco.eventos.adicionarUsoEquipamento("ev", {
    id: "uso-" + equipamento, equipamento, participante: "p-" + pessoa,
  });
  equipamento("instrumento", "Violão", "saida");
  banco.vinculosEntrada.definir({ mesa: MESA, equipamento: "instrumento", porta: "p", entrada: 5, canal: 4, revisao: revisao() });
  usar("instrumento", "caio");
  for (const [id, nome, auxiliar] of [["verde", "Fone verde", 10], ["azul", "Fone azul", 9]]) {
    equipamento(id, nome, "entrada");
    banco.vinculosRetorno.definir({ mesa: MESA, equipamento: id, auxiliares: [auxiliar], revisao: revisao() });
  }
  if (!semRetorno) usar("verde", "bia");
  usar("azul", "caio");
  return { ...c, usar, equipamento };
}

async function instalarMicrofone(c, dispositivo = "USB Fictício") {
  const { banco } = c;
  const arquivo = c.arquivo("cadastro.json");
  const documento = JSON.parse(await readFile(arquivo, "utf8"));
  documento.mesa.modelo = "Ui24R";
  await writeFile(arquivo, JSON.stringify(documento));
  banco.equipamentos.cadastrarEquipamento({
    id: "mic", nome: "Microfone", tipo: "microfone_sem_fio", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }],
  });
  banco.vinculosEntrada.definir({ mesa: MESA, equipamento: "mic", porta: "p", entrada: 19, canal: 6,
    revisao: banco.vinculosEntrada.consultar(MESA).revisao });
  banco.eventos.adicionarUsoEquipamento("ev", { id: "uso-mic", equipamento: "mic", participante: "p-bia" });
  banco.entradasComputador.definirUsbMesa({ mesa: MESA, dispositivo, api: "ASIO",
    revisao: banco.entradasComputador.consultar().revisao });
}

test("ORIGEM-SEGUE-MICROFONE: a troca durante a interpretação cancela o efeito e o próximo trecho usa o novo AUX", async (t) => {
  const c = await comVinculos(t);
  const { banco, simulador } = c;
  await instalarMicrofone(c, "Microfone do notebook");
  await writeFile(c.arquivo("bia.wav"), wav(Buffer.concat([fala(1000), Buffer.alloc(160000), fala(1000)])));
  const { linhas, cargas, saida } = await c.rodar({
    audios: "bia=" + c.arquivo("bia.wav"), roteiro: [...AUMENTAR, ...AUMENTAR],
    aoInterpretar(n) {
      if (n !== 3) return;
      banco.eventos.removerUsoEquipamento("ev", "uso-mic");
      c.usar("mic", "caio");
    },
  });
  assert.equal(cargas, 1);
  assert.deepEqual(linhas[0].vias, [{ pessoa: "bia", microfone: "mic", via: 29, estado: "escutando" }]);
  assert.deepEqual(linhas.slice(1, -1).map(({ pessoa, estado, motivo }) => [pessoa, estado, motivo]),
    [["bia", "recusado", "origem_alterada"], ["caio", "aplicado_simulado", undefined]], saida.stdout);
  assert.deepEqual(simulador.comandos, [`3:::SETD^${NIVEL_CAIO}^0.55`]);
});

async function conferirColisao(c, vias) {
  const cadastro = async () => {
    const doc = await documento(c);
    delete doc.cadastros.trocasEvento;
    delete doc.cadastros.selecaoEvento.ultimoPedidoEm;
    return doc;
  };
  const antes = await cadastro();
  const consultar = async grupo => {
    let saida = "";
    const codigo = await executarCli(["audio", grupo, "consultar", "--json"], {
      cadastros: c.banco, terminal: TERMINAL, ambiente: {},
      entradasComputador: { listar: async () => ({ estado: "ok", entradas: [
        { identificador: "usb", nome: "Microfone do notebook", api: "ASIO", canais: 30 },
      ] }) },
      stdout: { write: parte => { saida += parte; } }, stderr: { write() {} },
    });
    assert.equal(codigo, 0);
    return JSON.parse(saida);
  };
  const { origens } = await consultar("entrada-usb-mesa");
  assert.deepEqual(origens.map(({ microfone, via, situacao, pessoa }) => [microfone, via, situacao, pessoa]),
    vias.filter(v => v.microfone).map(v => [v.microfone, 29, "via_repetida", undefined]));
  if (vias[0].pessoa) {
    const { vinculos } = await consultar("entrada-computador");
    assert.equal(vinculos.find(v => v.pessoa === vias[0].pessoa).situacao, "via_repetida");
  }
  const { codigo, linhas, corpos, transcritos } = await c.rodar(porVoz({ frases: frases("cadastre a pessoa Dora") }));
  assert.equal(codigo, 1);
  assert.deepEqual(linhas, [{ estado: "recusado", motivo: "nenhuma_via_escutada", vias }]);
  assert.deepEqual([transcritos, corpos, c.simulador.comandos], [[], [], []]);
  assert.deepEqual(await cadastro(), antes);
}

test("ORIGEM-SEM-PESSOA: duas origens na mesma via bloqueiam a fala, o cadastro e o envio", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador" });
  const { banco } = c;
  await instalarMicrofone(c, "Microfone do notebook");
  banco.equipamentos.cadastrarEquipamento({ id: "azul-mic", nome: "Azul", tipo: "microfone",
    portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }] });
  banco.vinculosEntrada.definir({ mesa: MESA, equipamento: "azul-mic", porta: "p", canal: 6,
    revisao: banco.vinculosEntrada.consultar(MESA).revisao });
  banco.patchMesa.salvar({ mesa: MESA, revisao: 0, revisaoConexao: 1,
    rotas: [{ tipo: "entrada", origem: 19, destino: 6 }] });
  c.usar("azul-mic", "caio");
  const vias = ["mic", "azul-mic"].map(microfone => ({ microfone, via: 29, estado: "recusada", motivo: "via_repetida" }));
  await conferirColisao(c, vias);
});

test("ORIGEM-FIXA: a colisão com vínculo fixo fecha a via para as duas pessoas", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador" });
  c.banco.entradasComputador.definir({ pessoa: "caio", via: 29, dispositivo: "Microfone do notebook", api: "Windows ASIO", revisao: 2 });
  await instalarMicrofone(c, "Microfone do notebook");
  await conferirColisao(c, [
    { pessoa: "caio", via: 29, estado: "recusada", motivo: "via_repetida" },
    { microfone: "mic", via: 29, estado: "recusada", motivo: "via_repetida" },
  ]);
});

test("PALAVRA-SIMULACAO: o piloto confere pessoa, via e canal do USB antes de transcrever", async (t) => {
  const c = await preparar(t);
  await instalarMicrofone(c);
  const arquivo = c.arquivo("piloto.json");
  const piloto = JSON.parse(await readFile(arquivo, "utf8"));
  const [bia, caio] = piloto.pessoas;
  const correta = { ...bia, canal_usb: 29, canal_microfone: 6 };
  for (const [pessoas, motivo] of [
    [[caio], "pessoa_fora_do_piloto"],
    [[{ ...correta, canal_usb: 1 }, caio], "entrada_computador_divergente_do_piloto"],
    [[{ ...correta, canal_microfone: 7 }, caio], "entrada_computador_divergente_do_piloto"],
  ]) {
    await writeFile(arquivo, JSON.stringify({ ...piloto, pessoas }));
    const { linhas, transcritos, corpos } = await c.rodar({ audios: "bia=" + c.arquivo("bia.wav") });
    assert.deepEqual(linhas[0].vias.find(via => via.microfone), { microfone: "mic", via: 29, estado: "recusada", motivo });
    assert.deepEqual([transcritos, corpos, c.simulador.comandos], [[], [], []]);
  }
  await writeFile(arquivo, JSON.stringify({ ...piloto, pessoas: [correta, caio] }));
  const { linhas, transcritos } = await c.rodar({ audios: "bia=" + c.arquivo("bia.wav") });
  assert.deepEqual(transcritos, [FRASES[1000]]);
  assert.equal(linhas[1].estado, "aplicado_simulado");
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
});

test("PALAVRA-SIMULACAO: o WAV da pessoa com duas entradas chega só ao microfone do evento", async (t) => {
  const c = await comVinculos(t);
  await instalarMicrofone(c);
  const { linhas, transcritos, corpos } = await c.rodar({ audios: "bia=" + c.arquivo("bia.wav") });
  assert.deepEqual(linhas[0].vias.filter(via => via.pessoa === "bia"), [
    { pessoa: "bia", via: 1, estado: "escutando" },
    { pessoa: "bia", microfone: "mic", via: 29, estado: "escutando" },
  ]);
  assert.deepEqual(transcritos, [FRASES[1000]]);
  assert.equal(corpos.length, 3);
  assert.deepEqual([linhas[1].via, linhas[1].estado], [29, "aplicado_simulado"]);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
});

test("PALAVRA-SIMULACAO: a conexão alterada antes da interpretação ou da escrita recusa o pedido nas duas mesas", async (t) => {
  for (const momento of ["transcricao", "interpretacao", "emissao", "revisao", "inativa"]) {
    const c = await comVinculos(t);
    const outra = criarMesaUiSimulada({ sobrescritas: { [NIVEL_BIA]: 0.5 } });
    const endereco = "127.0.0.1:" + await outra.listen();
    t.after(() => outra.close());
    const trocar = () => momento === "inativa" ? c.banco.equipamentos.inativarEquipamento(MESA)
      : c.banco.conexaoMesa.salvar({ mesa: MESA, endereco: momento === "revisao" ? c.conexao : endereco,
        adapter: "fork-fixado", revisao: 1 });
    const consultar = c.banco.conexaoMesa.consultar;
    const banco = { ...c.banco, conexaoMesa: { ...c.banco.conexaoMesa, consultar(mesa) {
      if (momento === "emissao" && c.simulador.conexoes && consultar(mesa).revisao === 1) trocar();
      return consultar(mesa);
    } } };
    const { corpos, linhas } = await c.rodar({
      banco, aoTranscrever: () => momento === "transcricao" && trocar(),
      aoInterpretar: n => n === 3 && ["interpretacao", "revisao", "inativa"].includes(momento) && trocar(),
    });
    assert.deepEqual([c.simulador.comandos, outra.comandos], [[], []], momento);
    assert.equal(corpos.length, momento === "transcricao" ? 0 : 3);
    if (momento === "inativa") assert.equal(consultar(MESA), undefined);
    else assert.equal(consultar(MESA).endereco, momento === "revisao" ? c.conexao : endereco);
    assert.deepEqual([linhas[1].estado, linhas[1].motivo], ["recusado", "conexao_alterada"], momento);
    assert.equal(outra.conexoes, 0);
  }
});

test("ORIGEM-FIXA: o USB antigo da segunda mesa não toma a via do vínculo fixo", async (t) => {
  const c = await comVinculos(t);
  await instalarMicrofone(c, "Microfone do notebook");
  c.banco.equipamentos.cadastrarEquipamento({ id: "outra", nome: "Outra", tipo: "mesa", modelo: "Ui24R",
    portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }] });
  const antigo = await documento(c);
  antigo.cadastros.entradaUsbMesa.mesa = "outra";
  await writeFile(c.arquivo("cadastro.json"), JSON.stringify(antigo));
  const { linhas, transcritos, corpos } = await c.rodar();
  assert.deepEqual(linhas[0].vias, [
    { pessoa: "bia", via: 1, estado: "escutando" }, { pessoa: "caio", via: 2, estado: "escutando" },
  ]);
  assert.deepEqual(transcritos.sort(), Object.values(FRASES).sort());
  assert.equal(corpos.length, 3);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
});

test("VOZ-CADASTRO: duas vias do notebook ajustam cada uma o próprio AUX sem piloto nem canal de origem", async (t) => {
  const c = await comVinculos(t);
  assert.equal(existsSync(c.arquivo("piloto.json")), false);
  const { linhas, corpos, saida } = await c.rodar({
    frases: frases("aumenta cinco no violão no meu retorno", "Mesa de som, aumenta cinco no violão no meu retorno"),
    roteiro: [...AUMENTAR, ...AUMENTAR],
  });
  assert.deepEqual(linhas.slice(1, -1).map(({ pessoa, estado }) => [pessoa, estado]).sort(),
    [["bia", "aplicado_simulado"], ["caio", "aplicado_simulado"]], saida.stdout);
  const niveis = { bia: NIVEL_BIA, caio: NIVEL_CAIO };
  assert.deepEqual(c.simulador.comandos, linhas.slice(1, -1).map(({ pessoa }) => `3:::SETD^${niveis[pessoa]}^0.55`));
  assert.equal(corpos.length, 6);
  for (const { state } of corpos) {
    assert.deepEqual(state.destinos, [{ id: "d1", rotulo: "meu retorno", proprio: true }]);
    assert.deepEqual(state.canais, [{ id: "c1", rotulo: "Violão ou Caio Fictício" }]);
  }
  assert.doesNotMatch(JSON.stringify(corpos), /mesa-topologia|instrumento|canal-4|aux-\d|127\.0\.0\.1|"bia"|"caio"/);
});

/** Dois pedidos além do prazo da continuação: o primeiro é enviado antes de o segundo ser transcrito. */
const entreOsDois = () => Buffer.concat([fala(1000), pcm(1000), fala(1000)]);

test("VOZ-CADASTRO: trocar o fone muda o AUX do pedido seguinte na mesma escuta", async (t) => {
  const c = await comVinculos(t, { sobrescritas: { "i.3.aux.7.value": 0.5 } });
  await writeFile(c.arquivo("bia.wav"), wav(entreOsDois()));
  const trocar = (n) => {
    if (n !== 2) return;
    c.banco.eventos.removerUsoEquipamento("ev", "uso-verde");
    c.equipamento("novo", "Fone novo", "entrada");
    c.banco.vinculosRetorno.definir({
      mesa: MESA, equipamento: "novo", auxiliares: [8], revisao: c.banco.vinculosRetorno.consultar(MESA).revisao,
    });
    c.usar("novo", "bia");
  };
  // Só o áudio da Bia: a segunda transcrição é a do segundo pedido.
  const { linhas, cargas, saida } = await c.rodar({
    audios: `bia=${c.arquivo("bia.wav")}`, roteiro: [...AUMENTAR, ...AUMENTAR], aoTranscrever: trocar,
  });
  assert.equal(cargas, 1);
  assert.deepEqual(linhas.slice(1, -1).map(({ estado }) => estado), ["aplicado_simulado", "aplicado_simulado"], saida.stdout);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`, "3:::SETD^i.3.aux.7.value^0.55"]);
});

test("VOZ-CADASTRO: sem fone próprio, meu retorno não escolhe outro AUX mesmo com acesso a todos", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador", semRetorno: true });
  const { linhas, corpos } = await c.rodar({ roteiro: AUMENTAR });
  assert.deepEqual([linhas[1].estado, linhas[1].motivo], ["recusado", "retorno_nao_vinculado"]);
  assert.match(linhas[1].explicacao, /Vincule/);
  assert.deepEqual([corpos, c.simulador.comandos], [[], []]);
});

/** Uma fonte em dois canais, como um computador em estéreo, e um AUX a mais no fone de quem toca. */
async function comFonteRepetida(t) {
  const c = await comVinculos(t, { papelBia: "administrador", sobrescritas: { "i.21.aux.9.value": 0.5 } });
  const revisao = () => c.banco.vinculosEntrada.consultar(MESA).revisao;
  for (const [id, canal] of [["pc-esquerdo", 21], ["pc-direito", 22]]) {
    c.equipamento(id, "Computador", "saida");
    c.banco.vinculosEntrada.definir({ mesa: MESA, equipamento: id, porta: "p", entrada: canal - 4, canal, revisao: revisao() });
  }
  return c;
}

test("VOZ-CADASTRO: fonte em dois canais ganha o número e não impede pedido sobre outro canal", async (t) => {
  const c = await comFonteRepetida(t);
  const { linhas, corpos, saida } = await c.rodar({ audios: "bia=" + c.arquivo("bia.wav"), roteiro: AUMENTAR });
  assert.equal(linhas[1].estado, "aplicado_simulado", saida.stdout);
  assert.deepEqual(corpos[0].state.canais.map(({ rotulo }) => rotulo),
    ["Violão ou Caio Fictício", "Computador (canal 21)", "Computador (canal 22)"]);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
});

test("VOZ-CADASTRO: pedido sobre um dos dois canais da fonte emite no canal e no destino ditos", async (t) => {
  const c = await comFonteRepetida(t);
  const { linhas, saida } = await c.rodar({
    audios: "bia=" + c.arquivo("bia.wav"),
    frases: { ...FRASES, 1000: "Mesa de som, aumenta cinco no computador canal 22 no meu retorno" },
    roteiro: [operacao("ajustar_nivel"), ajuste({ canal: "c3" }), operacao("fim")],
  });
  assert.equal(linhas[1].estado, "aplicado_simulado", saida.stdout);
  assert.deepEqual(c.simulador.comandos, ["3:::SETD^i.21.aux.9.value^0.55"]);
});

test("VOZ-CADASTRO: AUX com o mesmo nome ganham o número do auxiliar", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador" });
  c.equipamento("par", "Fone par", "entrada");
  c.banco.vinculosRetorno.definir({
    mesa: MESA, equipamento: "par", auxiliares: [3, 4], revisao: c.banco.vinculosRetorno.consultar(MESA).revisao,
  });
  const { linhas, corpos, saida } = await c.rodar({ audios: "bia=" + c.arquivo("bia.wav"), roteiro: AUMENTAR });
  assert.equal(linhas[1].estado, "aplicado_simulado", saida.stdout);
  const rotulos = corpos[0].state.destinos.map(({ rotulo }) => rotulo);
  assert.deepEqual(rotulos.filter((rotulo) => rotulo.startsWith("Fone par")),
    ["Fone par (auxiliar 3)", "Fone par (auxiliar 4)"]);
});

test("VOZ-CADASTRO: dois retornos próprios seguem em dúvida, sem escolher AUX", async (t) => {
  const c = await comVinculos(t);
  c.equipamento("extra", "Fone extra", "entrada");
  c.banco.vinculosRetorno.definir({
    mesa: MESA, equipamento: "extra", auxiliares: [7], revisao: c.banco.vinculosRetorno.consultar(MESA).revisao,
  });
  c.usar("extra", "bia");
  const { linhas, corpos } = await c.rodar({ audios: "bia=" + c.arquivo("bia.wav"), roteiro: AUMENTAR });
  assert.deepEqual([linhas[1].estado, linhas[1].motivo], ["duvida", "rotulo_ambiguo"]);
  assert.deepEqual([corpos, c.simulador.comandos], [[], []]);
});

test("VOZ-CADASTRO: mesa ausente, ambígua ou fora do loopback recusa antes da captura e --mesa escolhe a conexão", async (t) => {
  const c = await preparar(t, { semArquivo: true });
  const recusar = async (motivo, extras = []) => {
    const { codigo, linhas, cargas, corpos, transcritos } = await c.rodar({ extras });
    assert.deepEqual([codigo, linhas, cargas, corpos, transcritos], [1, [{ estado: "recusado", motivo }], 0, [], []]);
    assert.equal(c.simulador.conexoes, 0);
  };
  await recusar("mesa_sem_conexao");
  conectar(c.banco, c.conexao);
  c.banco.equipamentos.cadastrarEquipamento({
    id: "outra", tipo: "mesa_digital", nome: "Outra", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }],
  });
  conectar(c.banco, "192.168.0.10", "outra");
  await recusar("mesa_ambigua");
  await recusar("mesa_fora_da_simulacao", ["--mesa", "outra"]);
  await recusar("mesa_sem_conexao", ["--mesa", "inexistente"]);
  await recusar("escolha_config_ou_mesa", ["--mesa", MESA, "--config", c.arquivo("piloto.json")]);
  c.banco.equipamentos.inativarEquipamento("outra");
  const { codigo, cargas, linhas } = await c.rodar();
  assert.deepEqual([codigo, cargas, linhas[0].tipo], [0, 1, "escutando"]);
});

test("VOZ-CADASTRO: --mesa usa o patch confirmado e descarta a entrada divergente", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador" });
  c.banco.equipamentos.cadastrarEquipamento({
    id: "outra", tipo: "mesa", nome: "Outra", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }],
  });
  conectar(c.banco, "192.168.0.10", "outra");
  c.banco.vinculosEntrada.definir({
    mesa: MESA, equipamento: "instrumento", porta: "p", entrada: 5, revisao: c.banco.vinculosEntrada.consultar(MESA).revisao,
  });
  c.equipamento("mic", "Microfone", "saida");
  c.banco.vinculosEntrada.definir({
    mesa: MESA, equipamento: "mic", porta: "p", entrada: 6, canal: 3, revisao: c.banco.vinculosEntrada.consultar(MESA).revisao,
  });
  c.banco.patchMesa.salvar({ mesa: MESA, revisao: 0, revisaoConexao: 1, rotas: [
    { tipo: "entrada", origem: 5, destino: 4 }, { tipo: "entrada", origem: 6, destino: 2 },
  ] });
  const { linhas, corpos, saida } = await c.rodar({ extras: ["--mesa", MESA] });
  assert.equal(linhas[1].estado, "aplicado_simulado", saida.stdout);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.deepEqual(corpos[0].state.canais, [{ id: "c1", rotulo: "Violão ou Caio Fictício", numero: 4 }]);
  assert.deepEqual(corpos[0].state.destinos.map(({ rotulo }) => rotulo),
    ["meu retorno", "Caio Fictício ou Fone azul", "master"]);
});

test("VOZ-CADASTRO: sem piloto o cadastro dito grava com a pessoa da via", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador" });
  const { linhas } = await c.rodar(porVoz({
    frases: frases("cadastra a Maria Souza"), roteiro: ["cadastro", ...PESSOA, "fim"],
  }));
  assert.deepEqual([linhas[1].estado, linhas[1].pessoa], ["concluido", "bia"]);
  assert.ok((await documento(c)).cadastros.pessoas.some(({ nome }) => nome === "Maria Souza"));
  assert.deepEqual((await desfechos(c)).map(({ tipo, pessoa_id }) => [tipo, pessoa_id]), [["cadastro_voz", "bia"]]);
  assert.deepEqual(c.simulador.comandos, []);
});

test("ACL-VOZ: acl revogar nega o próximo pedido sem reiniciar o residente", async (t) => {
  const c = await comVinculos(t, { papelBia: "administrador" });
  await writeFile(c.arquivo("bia.wav"), wav(entreOsDois()));
  let revogacao;
  const revogar = async () => {
    const revisao = String(c.banco.acesso.revisaoAtual());
    revogacao = await executarCli(["acl", "revogar", "--papel", "administrador", "--permissao", "todas",
      "--alcance", "qualquer", "--revisao", revisao, "--json"], {
      cadastros: c.banco, terminal: TERMINAL, stdout: { write() {} }, stderr: { write() {} },
    });
  };
  const { linhas, corpos, cargas, saida } = await c.rodar({
    audios: `bia=${c.arquivo("bia.wav")}`, roteiro: [...AUMENTAR, ...AUMENTAR], aoTranscrever: (n) => n === 2 && revogar(),
  });
  assert.equal(revogacao, 0);
  assert.equal(cargas, 1);
  assert.deepEqual(linhas.slice(1, -1).map(({ estado, motivo }) => [estado, motivo]),
    [["aplicado_simulado", undefined], ["recusado", "nada_concedido"]], saida.stdout);
  assert.equal(corpos.length, 3);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
});

const LIMITES_NOUL = { SOUNDCRAFT_VOZ_NOUL_SIM: "0.7", SOUNDCRAFT_VOZ_NOUL_NAO: "0.3" };
const COM_CADASTRO = ["--cadastro", "true"];
const frases = (bia, caio = FRASES[2000]) => ({ 1000: `Mesa de som, ${bia}`, 2000: caio });
const porVoz = (extras) => ({ extras: COM_CADASTRO, ambiente: LIMITES_NOUL, ...extras });
const documento = async (c) => JSON.parse(await readFile(c.arquivo("cadastro.json"), "utf8"));
/** O que foi cadastrado, sem a marca de uso do evento, que o próprio comando renova. */
const gravado = async (c) => {
  const { pessoas, papeis, equipes, eventos, acl } = (await documento(c)).cadastros;
  return { pessoas, papeis, equipes, eventos, acl };
};
/** Desfechos de pedido do histórico, sem trocas de evento nem o registro de comandos. */
const desfechos = async (c) => (await readFile(c.arquivo("historico.jsonl"), "utf8")).trim().split("\n")
  .map((linha) => JSON.parse(linha)).filter(({ tipo }) => !["troca_evento", "comando_voz", "sessao_voz"].includes(tipo));

test("PALAVRA-CADASTRO: o cadastro dito grava com o ator da via e um só desfecho no histórico", async (t) => {
  const c = await preparar(t, { papelBia: "administrador" });
  const { codigo, corpos, saida, linhas } = await c.rodar(porVoz({
    frases: frases("cadastra a Maria Souza"), roteiro: ["cadastro", ...PESSOA, "fim"],
  }));
  assert.equal(codigo, 0, saida.stdout + saida.stderr);
  assert.deepEqual([linhas[1].pessoa, linhas[1].estado], ["bia", "concluido"], saida.stdout);
  assert.equal("desfechoGravado" in linhas[1], false);
  assert.ok((await documento(c)).cadastros.pessoas.some(({ nome }) => nome === "Maria Souza"));
  assert.deepEqual(corpos[0].state, { pedido: "cadastra a Maria Souza" });
  assert.deepEqual(Object.keys(corpos[0].questions), ["tipo"]);
  assert.doesNotMatch(JSON.stringify(corpos[0]), /Bia|Caio|127\.0\.0\.1/);
  const registrados = await desfechos(c);
  assert.deepEqual(registrados.map(({ tipo, pessoa_id, resultado, pedido_id }) => [tipo, pessoa_id, resultado, pedido_id]),
    [["cadastro_voz", "bia", "concluido", linhas[1].pedido_id]]);
  assert.doesNotMatch(await readFile(c.arquivo("historico.jsonl"), "utf8"), /cadastra a/);
  assert.deepEqual(c.simulador.comandos, []);
});

test("PALAVRA-CADASTRO: sem concessão, com negação ou com perfil de etapa que não concede, a pergunta do tipo não é feita e nada é gravado", async (t) => {
  // Sem cadastro possível, o pedido segue o laço de som como sem a opção, com as mesmas chamadas.
  for (const [preparo, frase, roteiro, estado, motivo] of [
    [{}, "cadastra a Maria Souza", [operacao("duvida")], "duvida"],
    [{ papelBia: "administrador" }, "não cadastra a Maria Souza", [operacao("duvida")], "duvida"],
    [{ perfilRestrito: true }, "cadastra a Maria Souza", [], "recusado", "perfil_da_etapa"],
  ]) {
    const c = await preparar(t, preparo);
    const antes = await gravado(c);
    const { corpos, saida, linhas } = await c.rodar(porVoz({ frases: frases(frase), roteiro }));
    assert.equal(linhas[1].estado, estado, saida.stdout);
    if (motivo) assert.equal(linhas[1].motivo, motivo);
    assert.equal(corpos.length, roteiro.length, saida.stdout);
    assert.equal(corpos.some(({ questions }) => "tipo" in questions), false);
    assert.deepEqual(await gravado(c), antes);
    assert.deepEqual((await desfechos(c)).map(({ resultado }) => resultado), [estado]);
    assert.deepEqual(c.simulador.comandos, []);
  }
});

test("PALAVRA-CADASTRO: a recusa do laço escolhido não tenta o outro", async (t) => {
  const c = await preparar(t, { papelBia: "administrador" });
  const antes = await gravado(c);
  const { corpos, linhas } = await c.rodar(porVoz({
    frases: frases("cadastra a Maria Souza"), roteiro: ["som", operacao("duvida")],
  }));
  assert.deepEqual([linhas[1].estado, corpos.length], ["duvida", 2]);
  assert.deepEqual([await gravado(c), c.simulador.comandos], [antes, []]);
});

test("PALAVRA-TIPO-DE-PEDIDO: com cadastro ligado o pedido de som continua chegando à mesa simulada", async (t) => {
  const c = await preparar(t, { papelBia: "administrador" });
  const { codigo, saida, linhas } = await c.rodar(porVoz({
    roteiro: ["som", operacao("ajustar_nivel"), ajuste(), operacao("fim")],
  }));
  assert.equal(codigo, 0, saida.stdout + saida.stderr);
  assert.equal(linhas[1].estado, "aplicado_simulado", saida.stdout);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.equal((await desfechos(c)).length, 1);
});

test("PALAVRA-TIPO-DE-PEDIDO: dúvida, confiança baixa e resposta fora das opções não gravam nem enviam", async (t) => {
  const tipo = (choice, confidence) => ({ model: "jev-fixture", answers: { tipo: { type: "choice", choice, confidence } } });
  for (const [rodada, estado, motivo] of [
    ["duvida", "duvida", "tipo_do_pedido_indefinido"],
    [tipo("cadastro", 0.2), "duvida", "tipo_do_pedido_indefinido"],
    ["qualquer", "falha_provedor", "tipo_do_pedido_sem_resposta"],
  ]) {
    const c = await preparar(t, { papelBia: "administrador" });
    const antes = await gravado(c);
    const { corpos, saida, linhas } = await c.rodar(porVoz({
      frases: frases("cadastra a Maria Souza e aumenta cinco no violão no meu retorno"), roteiro: [rodada],
      ambiente: { ...LIMITES_NOUL, SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0.5" },
    }));
    assert.deepEqual([linhas[1].estado, linhas[1].motivo, corpos.length], [estado, motivo, 1], saida.stdout);
    assert.deepEqual(await gravado(c), antes);
    assert.deepEqual((await desfechos(c)).map(({ resultado }) => resultado), [estado]);
    assert.deepEqual(c.simulador.comandos, []);
  }
});

test("PALAVRA-CADASTRO: evento mudado por voz invalida o trecho que já estava na fila", async (t) => {
  for (const [frase, roteiro, confere] of [
    ["seleciona o Ensaio geral", ["cadastro", "evento_selecionar", { id: "Ensaio geral" }, "fim"],
      (dados) => assert.equal(dados.cadastros.selecaoEvento.evento, "ensaio")],
  ]) {
    const c = await preparar(t, { papelBia: "administrador" });
    c.banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio geral", participantes: [
      { id: "ensaio-bia", evento: "ensaio", pessoa: "bia", papeis: ["administrador"] },
    ] });
    descartarTrocasPreparo(c.banco);
    const { codigo, saida, linhas, transcritos } = await c.rodar(porVoz({
      frases: frases(frase, "Mesa de som, aumenta cinco no violão no meu retorno"), roteiro,
    }));
    assert.equal(codigo, 0, saida.stdout + saida.stderr);
    assert.deepEqual(linhas.map(({ tipo, estado, pessoa }) => [tipo, estado, pessoa]), [
      ["escutando", undefined, undefined], ["pedido", "concluido", "bia"], [undefined, "concluido", undefined],
    ], saida.stdout);
    assert.deepEqual([linhas.at(-1).contadores.invalidado, linhas.at(-1).contadores.pedidos, transcritos.length], [1, 1, 2]);
    confere(await documento(c));
    assert.deepEqual((await desfechos(c)).map(({ tipo, pessoa_id, resultado }) => [tipo, pessoa_id, resultado]),
      [["cadastro_voz", "bia", "concluido"]]);
    assert.deepEqual(c.simulador.comandos, []);
  }
});

/** O Ensaio geral tem a Bia como administradora; com `caio`, é ele quem usa o microfone da mesa lá. */
function criarEnsaio({ banco }, { caio = false } = {}) {
  banco.eventos.criarEvento({ id: "ensaio", nome: "Ensaio geral", participantes: [
    { id: "ensaio-bia", evento: "ensaio", pessoa: "bia", papeis: ["administrador"] },
    ...(caio ? [{ id: "ensaio-caio", evento: "ensaio", pessoa: "caio", papeis: ["musico"] }] : []),
  ] });
  if (caio) banco.eventos.adicionarUsoEquipamento("ensaio", { id: "ensaio-mic", equipamento: "mic", participante: "ensaio-caio" });
  descartarTrocasPreparo(banco);
}

test("PALAVRA-CADASTRO: o pedido que troca o evento segue com a ação seguinte, pela mesma pessoa", async (t) => {
  for (const usb of [false, true]) {
    const c = await (usb ? comVinculos : preparar)(t, { papelBia: "administrador" });
    if (usb) await instalarMicrofone(c, "Microfone do notebook");
    criarEnsaio(c, { caio: usb });
    const { linhas, saida } = await c.rodar(porVoz({ audios: "bia=" + c.arquivo("bia.wav"),
      frases: frases("seleciona o Ensaio geral e cadastra a Maria Souza"), roteiro: ["cadastro", "evento_selecionar", { id: "Ensaio geral" }, ...PESSOA, "fim"] }));
    assert.deepEqual([linhas[1].pessoa, linhas[1].estado], ["bia", "concluido"], saida.stdout + saida.stderr);
    const { cadastros } = await documento(c);
    assert.deepEqual([cadastros.selecaoEvento.evento, cadastros.pessoas.some(({ nome }) => nome === "Maria Souza")],
      ["ensaio", true]);
    assert.deepEqual((await desfechos(c)).map(({ pessoa_id, resultado }) => [pessoa_id, resultado]), [["bia", "concluido"]]);
  }
});

test("PALAVRA-CADASTRO: sem os limites do cadastro a opção é recusada antes de capturar e do Jev", async (t) => {
  const c = await preparar(t);
  const { codigo, corpos, transcritos, linhas } = await c.rodar({ extras: COM_CADASTRO });
  assert.deepEqual([codigo, linhas], [1, [{ estado: "recusado", motivo: "limites_de_voz_ausentes" }]]);
  assert.deepEqual([corpos, transcritos, c.simulador.comandos], [[], [], []]);
});

/** Etapa `louvor` com uma cue e um snapshot, na mesma mesa do pedido de som. */
async function comEtapaComCue(t) {
  const c = await preparar(t, {
    papelBia: "administrador", mesaCadastrada: true,
    listas: { shows: { Culto: { snapshots: ["Louvor"], cues: ["Palavra"] } } },
  });
  const revisao = () => {
    const { encarnacao, contador } = c.banco.etapas.executar("listar", { evento: "ev" }, () => true).revisao;
    return { encarnacao, revisao: contador };
  };
  c.banco.etapas.executar("criar", { evento: "ev", id: "louvor", nome: "Louvor", ...revisao() },
    () => true);
  for (const [posicao, tipo, nome] of [[1, "cue", "Palavra"], [2, "snapshot", "Louvor"]]) {
    const vinculada = c.banco.etapas.executar("vincular_configuracao", {
      evento: "ev", id: "louvor", posicao, mesa: "mesa-residente", tipo, show: "Culto", nome, ...revisao(),
    }, () => true);
    assert.equal(vinculada.estado, "alterada", JSON.stringify(vinculada));
  }
  return c;
}

test("PALAVRA-CADASTRO: a troca de etapa dita carrega cue e snapshot pela mesma conexão do pedido de som", async (t) => {
  const c = await comEtapaComCue(t);
  const { codigo, saida, linhas } = await c.rodar(porVoz({
    frases: frases("troca para o louvor", "Mesa de som, aumenta cinco no violão no meu retorno"),
    roteiro: {
      "troca para o louvor": ["cadastro", "evento_etapa_trocar", { id: "louvor" }, "fim"],
      // Para o caio, o próprio retorno é o segundo destino oferecido.
      "aumenta cinco no violão no meu retorno": [operacao("ajustar_nivel"), ajuste({ destino: "d2" }), operacao("fim")],
    },
  }));
  assert.equal(codigo, 0, saida.stdout + saida.stderr);
  assert.deepEqual(linhas.filter(({ tipo }) => tipo === "pedido").map(({ estado, pessoa }) => [estado, pessoa]),
    [["concluido", "bia"], ["aplicado_simulado", "caio"]], saida.stdout);
  assert.deepEqual(c.simulador.comandos,
    ["3:::LOADCUE^Culto^Palavra", "3:::LOADSNAPSHOT^Culto^Louvor", `3:::SETD^${NIVEL_CAIO}^0.55`]);
  assert.equal(c.banco.etapas.executar("atual", {}, () => true).etapa?.id, "louvor");
  // Um só par de conexões para os dois laços, encerrado com o residente.
  assert.equal(c.simulador.conexoes, 2);
  await esperar(100);
  assert.equal(c.simulador.clientes, 0);
});

test("PALAVRA-CADASTRO: carregar a etapa descarta o desfaz de quem trocou", async (t) => {
  const c = await comEtapaComCue(t);
  await writeFile(c.arquivo("bia.wav"), wav(Buffer.concat([fala(1000), fala(3000), fala(4000)])));
  const { saida, linhas } = await c.rodar(porVoz({
    frases: { ...FRASES, 3000: "Mesa de som, troca para o louvor", 4000: "Mesa de som, desfaz" },
    roteiro: {
      "aumenta cinco no violão no meu retorno": ["som", operacao("ajustar_nivel"), ajuste(), operacao("fim")],
      "troca para o louvor": ["cadastro", "evento_etapa_trocar", { id: "louvor" }, "fim"],
      desfaz: ["som", operacao("desfazer_ajuste"), operacao("fim")],
    },
  }));
  assert.deepEqual(linhas.filter(({ tipo }) => tipo === "pedido").map(({ estado }) => estado),
    ["aplicado_simulado", "concluido", "sem_ajuste_para_desfazer"], saida.stdout + saida.stderr);
  assert.deepEqual(c.simulador.comandos,
    [`3:::SETD^${NIVEL_BIA}^0.55`, "3:::LOADCUE^Culto^Palavra", "3:::LOADSNAPSHOT^Culto^Louvor"]);
});

test("PALAVRA-SIMULACAO: um pedido dos controles de mesa passa pelo laço do residente", async (t) => {
  const c = await preparar(t, { papelBia: "administrador", sobrescritas: { "var.currentState": 0 } });
  const { codigo, saida, linhas, corpos } = await c.rodar({
    audios: `bia=${c.arquivo("bia.wav")}`, frases: { 1000: "Mesa de som, toca o player" },
    roteiro: [operacao("player_mesa"), resposta({ estado: "k1" }), operacao("fim")],
  });
  assert.equal(codigo, 0, saida.stdout + saida.stderr);
  assert.deepEqual(linhas.filter(({ tipo }) => tipo === "pedido").map(({ estado, pessoa }) => [estado, pessoa]),
    [["aplicado_simulado", "bia"]]);
  assert.deepEqual(c.simulador.comandos, ["3:::MEDIA_PLAY"]);
  assert.equal(corpos.length, 3);
});

const SERVICO = {
  revisao: 0, python: "python-salvo", modelo: "modelo-salvo", confiancaMinima: 0.5, maximoAcoes: 3,
  passo: 5, limiarSim: 0.8, limiarNao: 0.2,
  nivelMaster: 75, passoMaster: 5, nivelAuxiliares: 70, passoAuxiliares: 10,
};
const COFRE = { presente: () => true, ler: (nome) => nome === "jev" ? "chave-ficticia" : null };

function escuta(t, c, { extras = [], ambiente = {}, segredos = COFRE, roteiro = [...AUMENTAR],
  aoInterpretar, aoAbrir, carga = { estado: "pronto" }, falharAbertura = [], comHistorico = false, frases = FRASES,
  json = true, criarBackend, aoEscutar, comando = "escutar", montarPortas = criarPortasDaSimulacao, limiteMs = 5000,
  iniciarObservacaoPatch, tui, conferenciaPatch } = {}) {
  const controle = new AbortController();
  if (comHistorico) ambiente.SOUNDCRAFT_REGISTRO = c.arquivo("historico.jsonl");
  const linhas = [];
  const chamadas = [];
  const abertos = new Map();
  const transcritos = [];
  const pedidos = [];
  const autorizacoes = [];
  const sessoes = new Set();
  const entradas = [
    { identificador: "usb", nome: "USB Fictício", api: "ASIO", canais: 32 },
    { identificador: "mic", nome: "Microfone do notebook", api: "ASIO", canais: 2 },
  ];
  const terminar = () => controle.abort();
  t.after(terminar);
  const pronto = Promise.withResolvers();
  const limite = setTimeout(terminar, limiteMs);
  t.after(() => clearTimeout(limite));
  // Com `tui`, a mesma escuta entra pelo terminal administrativo, com as opções do painel.
  const executar = tui
    ? async ({ stdout, ...portas }) => (await executarEscutaTui(tui, { ...portas, publicar(evento) {
      stdout.write(JSON.stringify(evento));
      return true;
    } })).estado === "cancelado" ? 0 : 1
    : (portas) => executarCli(["voz", comando, ...extras, ...(json ? ["--json"] : [])], portas);
  const execucao = executar({
    terminal: TERMINAL, conferenciaPatch, cadastros: c.banco, sinalAbortar: controle.signal,
    ambiente,
    instalacao: { caminhoPadrao: c.arquivo("cadastro.json") }, segredos,
    stdout: { write(parte) {
      linhas.push(parte);
      if (parte.includes('"tipo":"aviso"')) chamadas.push("aviso");
      if (parte.includes('"tipo":"pedido"')) terminar();
      if (parte.includes('"tipo":"escutando"')) aoEscutar?.(terminar);
    } },
    stderr: { write(parte) { linhas.push(parte); } },
    async fetchJev(_url, { body, headers, signal }) {
      autorizacoes.push(headers.Authorization);
      const corpo = JSON.parse(body);
      pedidos.push(corpo.state.pedido);
      await aoInterpretar?.(signal);
      const rodada = roteiro.shift();
      return Response.json(rodada.answers ? comConfianca(rodada) : responder(corpo, rodada));
    },
    vozResidente: {
      ...(montarPortas && { montarPortas }),
      ...(iniciarObservacaoPatch && { iniciarObservacaoPatch }),
      criarSessao(opcoes) {
        chamadas.push(opcoes);
        const sessao = {
          async iniciar() { sessoes.add(sessao); return carga; },
          async encerrar() { sessoes.delete(sessao); },
          async motor({ audio }) {
            const texto = frases[amplitudeDe(audio.subarray(44))];
            transcritos.push(texto);
            return { estado: "transcrito", texto };
          },
        };
        return sessao;
      },
      criarBackend: criarBackend ?? ((opcoes) => {
        return {
          async listar() { chamadas.push(["listar", opcoes]); return entradas; },
          async abrir({ entrada, canais, formato }, { aoQuadros, aoFalha }) {
            chamadas.push(["abrir", opcoes, entrada, canais]);
            if (falharAbertura.includes(entrada)) throw Object.assign(new Error("x"), { motivo: "permissao_negada" });
            return {
              formato: { ...formato, canais: canais.length },
              iniciar() {
                abertos.set(entrada, { aoQuadros, aoFalha });
                if (abertos.size === 2) pronto.resolve();
                aoAbrir?.(terminar);
              },
              async fechar() { abertos.delete(entrada); },
            };
          },
        };
      }),
    },
  });
  const sequencias = new Map();
  // O silêncio depois da fala passa do prazo da continuação e fecha o pedido.
  const falar = (entrada, amplitude, ms) => enviar(entrada, Buffer.concat([fala(amplitude, ms), pcm(900)]));
  function enviar(entrada, audio) {
    const { aoQuadros } = abertos.get(entrada);
    for (let i = 0; i < audio.length; i += 3200) {
      sequencias.set(entrada, (sequencias.get(entrada) ?? 0) + 1);
      aoQuadros({ sequencia: sequencias.get(entrada), dados: audio.subarray(i, i + 3200) });
    }
  }
  return {
    pronto: () => Promise.race([pronto.promise, execucao.then(() => assert.fail(linhas.join("")))]), execucao, chamadas, pedidos, transcritos, autorizacoes, abertos, sessoes, terminar, falar, enviar,
    linhas: () => linhas.map((parte) => json ? JSON.parse(parte) : parte.trim()),
  };
}

async function prepararEscuta(t, opcoes) {
  const c = await comVinculos(t, opcoes);
  await instalarMicrofone(c);
  c.banco.entradasComputador.remover({ pessoa: "bia", revisao: c.banco.entradasComputador.consultar().revisao });
  c.banco.servicoVoz.definir(SERVICO);
  return c;
}

test("VOZ-ESCUTA-REAL: anuncia antes de abrir, descarta sem palavra e ajusta só o AUX da pessoa após uma queda", async (t) => {
  const c = await prepararEscuta(t);
  const e = escuta(t, c, { comHistorico: true, ambiente: {
    SOUNDCRAFT_PYTHON: "python-efetivo", SOUNDCRAFT_PYTHON_CAPTURA: "python-captura", get TYPESAFE_API_KEY() { throw Error("leu o ambiente"); },
  } });
  await e.pronto();
  const opcoes = { python: "python-captura", asio: true };
  assert.deepEqual(e.chamadas, [
    { python: "python-efetivo", modelo: "modelo-salvo" }, ["listar", opcoes], "aviso",
    ["listar", opcoes], ["abrir", opcoes, "mic", [2]], ["listar", opcoes], ["abrir", opcoes, "usb", [29]],
  ]);
  assert.deepEqual(e.linhas()[0], {
    tipo: "aviso", palavra: "mesa de som", endereco: c.conexao, envio: "Só o texto depois da palavra de aviso vai ao intérprete.",
    vias: [
      { dispositivo: "Microfone do notebook", api: "ASIO", via: 2, pessoa: "caio" },
      { dispositivo: "USB Fictício", api: "ASIO", via: 29, pessoa: "bia", microfone: "mic" },
    ],
  });
  assert.ok((await documento(c)).cadastros.sessaoServico);
  e.falar("mic", 2000);
  await esperar(0);
  assert.deepEqual([e.transcritos, e.pedidos], [[FRASES[2000]], []]);
  e.abertos.get("mic").aoFalha("desconexao");
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  assert.deepEqual(e.pedidos, Array(3).fill("aumenta cinco no violão no meu retorno"));
  assert.deepEqual(e.autorizacoes, Array(3).fill("Bearer chave-ficticia"));
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  const [, aberta, descarte, queda, entendido, pedido, fim] = e.linhas();
  assert.deepEqual(entendido, { tipo: "pedido_entendido", pessoa: "bia", via: 29 });
  assert.deepEqual(aberta, { tipo: "escutando", palavra: "mesa de som" });
  assert.deepEqual(descarte, { tipo: "descarte", motivo: "sem_palavra" });
  assert.deepEqual(queda, { tipo: "via_encerrada", pessoa: "caio", via: 2, motivo: "desconexao" });
  assert.deepEqual(pedido, {
    tipo: "pedido", pessoa: "bia", via: 29, estado: "aplicado_simulado",
    acoes: [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "aplicado_simulado" }],
  });
  assert.deepEqual([fim.estado, fim.contadores.pedidos, fim.contadores.sem_palavra], ["cancelado", 1, 1]);
  assert.deepEqual([e.abertos.size, e.sessoes.size, c.simulador.clientes], [0, 0, 0]);
  assert.equal((await documento(c)).cadastros.sessaoServico, null);
  const historico = await desfechos(c);
  assert.deepEqual(historico.map(({ pessoa_id, origem }) => [pessoa_id, origem]), [["bia", "cli"]]);
  assert.doesNotMatch(JSON.stringify([historico, e.linhas()]), /aumenta cinco no violão no meu retorno|alto demais|chave-ficticia/);
});

test("VOZ-FIM-CONFIGURADO: CLI espera a expressão escolhida antes de enviar o pedido", async (t) => {
  const c = await prepararEscuta(t);
  c.banco.palavraDeAviso.definir({ fim: "encerrar agora", revisao: 0 });
  const e = escuta(t, c, { extras: ["--encerramento", "explicito"], comHistorico: true,
    frases: { 1000: "mesa de som aumenta cinco no violão no meu retorno", 2000: "encerrar agora" } });
  await e.pronto();
  e.falar("usb", 1000);
  for (let i = 0; i < 500 && e.transcritos.length < 1; i += 1) await esperar(2);
  assert.deepEqual(e.pedidos, []);
  assert.deepEqual(c.simulador.comandos, []);
  e.falar("usb", 2000);
  assert.equal(await e.execucao, 0);
  assert.deepEqual(e.pedidos, Array(3).fill("aumenta cinco no violão no meu retorno"));
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.equal(e.linhas().find(({ tipo }) => tipo === "escutando").fim, "encerrar agora");
});

test("PALAVRA-PAUSA: depois de ouvir só a palavra, o pedido seguinte ajusta o AUX da pessoa no simulador", async (t) => {
  const c = await prepararEscuta(t);
  const e = escuta(t, c, { json: false, frases: { 1000: "mesa de som", 2000: "aumenta cinco no violão no meu retorno" } });
  await e.pronto();
  await esperar(0);
  e.falar("usb", 1000);
  for (let i = 0; i < 500 && !e.linhas().some((linha) => linha.startsWith("Ouvi ")); i += 1) await esperar(2);
  e.falar("usb", 2000, 500);
  for (let i = 0; i < 500 && !e.linhas().some((linha) => linha.startsWith("pedido")); i += 1) await esperar(2);
  e.terminar();
  assert.equal(await e.execucao, 0);
  const linhas = e.linhas();
  assert.ok(linhas.includes("Ouvi “mesa de som”. Diga o pedido."));
  assert.deepEqual(e.pedidos, Array(3).fill("aumenta cinco no violão no meu retorno"));
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.match(linhas.at(-1), /palavra_sem_pedido=0 /);
  const entendido = linhas.indexOf("Pedido de bia: “aumenta cinco no violão no meu retorno”.");
  assert.ok(entendido > 0 && linhas[entendido + 1].startsWith("pedido · bia"), linhas.join("\n"));
  assert.ok(linhas.some((linha) => /1\. ajustar_nivel: aplicado_simulado/.test(linha)), linhas.join("\n"));
  assert.equal(linhas.filter((linha) => linha.includes("aumenta cinco no violão no meu retorno")).length, 1);
});

test("DUVIDA-MOTIVO: a escuta diz o motivo de cada dúvida, sem escrita nem transcrição", async (t) => {
  const baixa = { ...ajuste(), answers: Object.fromEntries(Object.entries(ajuste().answers)
    .map(([id, escolha]) => [id, { ...escolha, confidence: 0.1 }])) };
  const casos = [
    [[operacao("duvida")], "Não identifiquei o que fazer; diga a ação, por exemplo aumentar, diminuir ou silenciar."],
    [[operacao("ajustar_nivel"), ajuste({ canal: "indefinido" })], "Não identifiquei o canal ou a saída; use o nome que está no cadastro."],
    [[operacao("ajustar_nivel"), ajuste({ quantidade: "incerta" })], "Aumentar ou diminuir quanto? Diga o valor."],
    [[operacao("ajustar_nivel"), baixa], "Não entendi com segurança; repita dizendo a ação, o canal e o valor."],
    [[operacao("ajustar_nivel"), ajuste(), operacao("ajustar_nivel"), ajuste()], "O que entendi não bateu com o que foi dito; repita com uma ação por vez."],
  ];
  const c = await prepararEscuta(t);
  const e = escuta(t, c, { json: false, comHistorico: true, roteiro: casos.flatMap(([roteiro]) => roteiro) });
  await e.pronto();
  await esperar(0);
  const dos = () => e.linhas().filter((linha) => linha.startsWith("Pedido de bia: dúvida."));
  for (let posicao = 0; posicao < casos.length; posicao += 1) {
    e.falar("usb", 1000);
    for (let i = 0; i < 500 && dos().length <= posicao; i += 1) await esperar(2);
  }
  e.terminar();
  assert.equal(await e.execucao, 0);
  assert.deepEqual(dos(), casos.map(([, frase]) => `Pedido de bia: dúvida. ${frase}`));
  assert.deepEqual(c.simulador.comandos, []);
  const historico = await desfechos(c);
  assert.deepEqual(historico.map(({ resultado, motivo }) => [resultado, motivo]), [
    ["duvida", "acao_indefinida"], ["duvida", "alvo_indefinido"], ["duvida", "valor_indefinido"],
    ["duvida", "confianca_baixa"], ["duvida", "pedido_ambiguo"],
  ]);
  assert.doesNotMatch(JSON.stringify(historico), /aumenta cinco no violão no meu retorno/);

  // Com --json o evento ganha só o motivo.
  const outro = await prepararEscuta(t);
  const json = escuta(t, outro, { roteiro: [operacao("duvida")] });
  await json.pronto();
  await esperar(0);
  json.falar("usb", 1000);
  assert.equal(await json.execucao, 0);
  assert.deepEqual(json.linhas().find(({ tipo }) => tipo === "pedido"),
    { tipo: "pedido", pessoa: "bia", via: 29, estado: "duvida", motivo: "acao_indefinida" });
});

test("VOZ-ESCUTA-PEDIDO: o pedido entendido aparece só na saída legível, sem controles, e nunca no que foi descartado", async (t) => {
  const frases = {
    1000: "mesa de som, silencia\u001b[2J o\u202e violão", 2000: "o violão está alto", 3000: "mesa de som, aumenta",
    4000: "meu retorno",
  };
  const retrato = async (c) => (await Promise.all((await readdir(dirname(c.arquivo("cadastro.json")), {
    recursive: true, withFileTypes: true,
  })).filter((item) => item.isFile()).map((item) => readFile(join(item.parentPath, item.name), "latin1")))).join("\n");
  for (const json of [false, true]) {
    const c = await prepararEscuta(t);
    const e = escuta(t, c, { json, comHistorico: true, frases, roteiro: [operacao("duvida")] });
    await e.pronto();
    await esperar(0);
    e.falar("usb", 2000);
    e.falar("usb", 1000);
    for (let i = 0; i < 500 && e.pedidos.length < 1; i += 1) await esperar(2);
    await esperar(20);
    e.terminar();
    assert.equal(await e.execucao, 0);
    const saida = JSON.stringify(e.linhas());
    assert.doesNotMatch(saida, /violão está alto/);
    if (json) assert.doesNotMatch(saida, /silencia|violão/);
    else assert.ok(e.linhas().includes("Pedido de bia: “silencia [2J o  violão”."), saida);
    assert.doesNotMatch(await retrato(c), /silencia|violao|viol.{1,2}o está/);
  }

  // Incompleto e invalidado: nada do texto, nem na saída legível.
  for (const [motivo, partes, preparo] of [
    ["pedido_incompleto", [[3000], [5000]], () => {}],
    ["invalidado", [[3000]], (c) => c.banco.entradasComputador.definirUsbMesa({
      mesa: MESA, dispositivo: "Outro", api: "ASIO", revisao: c.banco.entradasComputador.consultar().revisao,
    })],
  ]) {
    const c = await prepararEscuta(t);
    const e = escuta(t, c, { json: false, frases: { ...frases, 5000: undefined }, roteiro: [] });
    await e.pronto();
    await esperar(0);
    // Sem o silêncio que fecha o pedido: a parte seguinte chega dentro do prazo.
    const enviar = (amplitude, ms = 500) => e.enviar("usb", fala(amplitude, ms));
    for (const [posicao, [amplitude, ms]] of partes.entries()) {
      enviar(amplitude, ms);
      for (let i = 0; i < 500 && e.transcritos.length <= posicao; i += 1) await esperar(2);
    }
    await esperar(5);
    preparo(c);
    e.enviar("usb", pcm(2000));
    await esperar(30);
    e.terminar();
    assert.equal(await e.execucao, 0);
    const linhas = e.linhas();
    assert.match(linhas.at(-1), new RegExp(`${motivo}=[1-9]`), linhas.join("\n"));
    assert.doesNotMatch(linhas.join("\n"), /aumenta|meu retorno|Pedido de/);
    assert.deepEqual(e.pedidos, []);
  }
});

test("VOZ-SENSIBILIDADE: teste e escuta aceitam a fala baixa só com limiar local e recusam valor inválido", async (t) => {
  const c = await prepararEscuta(t);
  for (const comando of ["testar", "escutar"]) {
    const opcoes = { comando, json: comando === "escutar", limiteMs: 60_000,
      frases: { 104: FRASES[1000], 2000: FRASES[2000] } };
    const invalidos = [
      ...["5", "-4000", ""].map((valor) => [{ SOUNDCRAFT_VOZ_LIMIAR_DBFS: valor }, /limiar_dbfs_invalido/]),
      [{ SOUNDCRAFT_VOZ_PERFIL_AUDIO: "desconhecido" }, /perfil_audio_invalido/],
      [{ SOUNDCRAFT_VOZ_FILTRO_DETECTOR: "desconhecido" }, /filtro_detector_invalido/],
    ];
    for (const [ambiente, motivo] of invalidos) {
      const invalida = escuta(t, c, { ...opcoes, ambiente });
      assert.equal(await invalida.execucao, 1);
      assert.match(JSON.stringify(invalida.linhas()), motivo);
      assert.deepEqual(invalida.chamadas, []);
    }
    for (const limiar of [undefined, "-60"]) {
      // Cada escuta real encerra a seleção manual ao terminar; não reaproveitar o evento de uma sessão anterior.
      const sessao = await prepararEscuta(t);
      const ambiente = limiar ? { SOUNDCRAFT_VOZ_LIMIAR_DBFS: limiar, SOUNDCRAFT_VOZ_PERFIL_AUDIO: "ganho-compressao" } : {};
      const e = escuta(t, sessao, { ...opcoes, ambiente });
      await e.pronto();
      assert.equal(e.chamadas[0].perfilAudio, ambiente.SOUNDCRAFT_VOZ_PERFIL_AUDIO);
      await esperar(0);
      // 104 em PCM16 equivale a aproximadamente −50 dBFS.
      e.falar("usb", 104);
      if (!limiar) e.falar("usb", 2000);
      for (let i = 0; i < 5000 && !e.transcritos.length; i += 1) await esperar(2);
      e.terminar();
      assert.equal(await e.execucao, 0);
      assert.deepEqual(e.transcritos, [limiar ? FRASES[1000] : FRASES[2000]], JSON.stringify({ comando, limiar }));
      if (comando === "testar") assert.deepEqual(e.pedidos, []);
    }
  }
});

test("VOZ-SENSIBILIDADE: opções da sessão prevalecem sobre o ambiente sem alterá-lo", async (t) => {
  for (const comando of ["testar", "escutar"]) {
    const c = await prepararEscuta(t);
    const ambiente = { SOUNDCRAFT_VOZ_LIMIAR_DBFS: "-45", SOUNDCRAFT_VOZ_PERFIL_AUDIO: "original",
      SOUNDCRAFT_VOZ_FILTRO_DETECTOR: "invalido" };
    const anterior = { ...ambiente };
    let leituras = 0;
    Object.defineProperty(ambiente, "TYPESAFE_API_KEY", { get() { leituras += 1; throw new Error("credencial lida"); } });
    const e = escuta(t, c, { comando, json: comando === "escutar", ambiente, limiteMs: 60_000,
      extras: ["--limiar-dbfs", "-60", "--perfil-audio", "ganho", "--filtro-detector", "nenhum"],
      frases: { 104: FRASES[1000] } });
    await e.pronto();
    assert.equal(e.chamadas[0].perfilAudio, "ganho");
    e.falar("usb", 104);
    for (let i = 0; i < 5000 && !e.transcritos.length; i += 1) await esperar(2);
    e.terminar();
    assert.equal(await e.execucao, 0);
    assert.deepEqual(e.transcritos, [FRASES[1000]]);
    assert.deepEqual(ambiente, anterior);
    assert.equal(leituras, 0);
  }
});

test("VOZ-SENSIBILIDADE: as opções do painel da TUI chegam à escuta e não valem para a seguinte", async (t) => {
  const frases = { 104: FRASES[1000], 2000: FRASES[2000] };
  const conflito = escuta(t, await prepararEscuta(t), { tui: { "limiar-automatico": true, "limiar-dbfs": -60 } });
  assert.equal(await conflito.execucao, 1);
  const ambiente = { SOUNDCRAFT_VOZ_LIMIAR_DBFS: "-45", SOUNDCRAFT_VOZ_PERFIL_AUDIO: "original" };
  assert.deepEqual([conflito.linhas(), conflito.chamadas], [[{ estado: "recusado", motivo: "limiar_conflitante" }], []]);
  for (const [tui, perfil, ouvido] of [
    [{ "limiar-dbfs": -60, "perfil-audio": "ganho", "filtro-detector": "nenhum" }, "ganho", FRASES[1000]],
    [{}, "original", FRASES[2000]],
  ]) {
    const e = escuta(t, await prepararEscuta(t), { tui, ambiente, limiteMs: 60_000, frases });
    await e.pronto();
    assert.equal(e.chamadas[0].perfilAudio, perfil);
    e.enviar("usb", Buffer.concat([fala(104), pcm(900), fala(2000), pcm(900)]));
    for (let i = 0; i < 5000 && !e.transcritos.length; i += 1) await esperar(2);
    e.terminar();
    assert.equal(await e.execucao, 0);
    assert.equal(e.transcritos[0], ouvido);
  }
});

test("VOZ-LIMIAR-AUTOMATICO: teste e escuta aceitam a fala baixa, e limiar fixo junto é recusado antes da captura", async (t) => {
  for (const comando of ["testar", "escutar"]) {
    const c = await prepararEscuta(t);
    const opcoes = { comando, json: comando === "escutar", limiteMs: 60_000, frases: { 104: FRASES[1000] } };
    const conflito = escuta(t, c, { ...opcoes, extras: ["--limiar-automatico", "true", "--limiar-dbfs", "-60"] });
    assert.equal(await conflito.execucao, 1);
    assert.match(JSON.stringify(conflito.linhas()), /limiar_conflitante/);
    assert.deepEqual(conflito.chamadas, []);
    const e = escuta(t, c, { ...opcoes, ambiente: { SOUNDCRAFT_VOZ_LIMIAR_DBFS: "-45" }, extras: ["--limiar-automatico", "true"] });
    await e.pronto();
    e.enviar("usb", Buffer.concat([pcm(1000), fala(104), pcm(900)]));
    for (let i = 0; i < 5000 && !e.transcritos.length; i += 1) await esperar(2);
    e.terminar();
    assert.equal(await e.execucao, 0);
    assert.deepEqual(e.transcritos, [FRASES[1000]]);
    const desligado = await prepararEscuta(t);
    const fixo = escuta(t, desligado, { ...opcoes, frases: { 104: "baixa", 2000: FRASES[2000] },
      ambiente: { SOUNDCRAFT_VOZ_LIMIAR_DBFS: "automatico" }, extras: ["--limiar-automatico", "false"] });
    await fixo.pronto();
    fixo.enviar("usb", Buffer.concat([pcm(1000), fala(104), pcm(900), fala(2000), pcm(900)]));
    for (let i = 0; i < 5000 && !fixo.transcritos.length; i += 1) await esperar(2);
    fixo.terminar();
    assert.equal(await fixo.execucao, 0);
    assert.deepEqual(fixo.transcritos, [FRASES[2000]]);
  }
});

test("VOZ-TESTE-SINAL: mostra o ruído e orienta quando a voz está perto dele ou satura", async (t) => {
  const c = await prepararEscuta(t);
  const e = escuta(t, c, { comando: "testar", json: false, limiteMs: 60_000, frases: { 1000: "perto", 32767: "saturado" } });
  await e.pronto();
  e.enviar("usb", Buffer.concat([pcm(4000, 150), pcm(600, 1000), pcm(4000, 150), pcm(4000), fala(32767), pcm(900)]));
  for (let i = 0; i < 5000 && e.transcritos.length < 2; i += 1) await esperar(2);
  e.terminar();
  assert.equal(await e.execucao, 0);
  const linhas = e.linhas().join("\n").split("\n").filter((linha) => linha.startsWith("Entendi"));
  assert.match(linhas[0], /-30 dBFS · ruído -47 dBFS · bia, via 29$/);
  assert.match(linhas[1], /Sinal saturado: reduza o ganho de entrada ou afaste o microfone\.$/);
});

test("VOZ-FILTRO: teste e escuta aplicam o filtro escolhido antes da transcrição", async (t) => {
  const grave = Buffer.alloc(16_000 * 2);
  for (let i = 0; i < 16_000; i += 1) grave.writeInt16LE(Math.round(1200 * Math.sin(2 * Math.PI * 25 * i / 16_000)), i * 2);
  for (const comando of ["testar", "escutar"]) {
    for (const filtro of ["nenhum", "passa-altas"]) {
      const c = await prepararEscuta(t);
      const e = escuta(t, c, { comando, json: comando === "escutar", limiteMs: 60_000,
        ambiente: { SOUNDCRAFT_VOZ_FILTRO_DETECTOR: filtro === "nenhum" ? "passa-altas" : "nenhum" },
        extras: ["--limiar-dbfs", "-40", "--filtro-detector", filtro],
        frases: { 1200: "ruido grave", 2000: "som de teste" } });
      await e.pronto();
      e.enviar("usb", Buffer.concat([grave, pcm(1000), fala(2000), pcm(900)]));
      const esperados = filtro === "nenhum" ? 2 : 1;
      for (let i = 0; i < 5000 && e.transcritos.length < esperados; i += 1) await esperar(2);
      e.terminar();
      assert.equal(await e.execucao, 0);
      assert.deepEqual(e.transcritos, filtro === "nenhum" ? ["ruido grave", "som de teste"] : ["som de teste"]);
    }
  }
});

test("VOZ-TESTE-MICROFONE: mostra o que entendeu sem rede, mesa, credencial, histórico, calendário nem gravação", async (t) => {
  const c = await prepararEscuta(t);
  const pasta = dirname(c.arquivo("cadastro.json"));
  const retrato = async () => Promise.all((await readdir(pasta, { recursive: true, withFileTypes: true }))
    .filter((item) => item.isFile()).map(async (item) => {
      const caminho = join(item.parentPath, item.name);
      return [caminho, await readFile(caminho, "latin1")];
    }));
  const antes = await retrato();
  const consultas = [];
  const proibido = () => { consultas.push(1); throw Error("não deveria consultar"); };
  const e = escuta(t, c, {
    comando: "testar", json: false, comHistorico: true, aoInterpretar: proibido,
    segredos: { presente: proibido, ler: proibido },
    ambiente: { get TYPESAFE_API_KEY() { return proibido(); }, get JEV_API_KEY() { return proibido(); } },
    frases: { 1000: "mesa de som, silencia\u001b[2J o violão", 2000: "o violão está alto", 3000: "mesa de som", 4000: "aumenta" },
  });
  await e.pronto();
  await esperar(0);
  const linhas = () => e.linhas().join("\n").split("\n");
  const ate = async (quantas) => {
    for (let i = 0; i < 500 && linhas().filter((linha) => /^(Entendi|Descartado)/.test(linha)).length < quantas; i += 1) {
      await esperar(2);
    }
  };
  for (const [posicao, amplitude] of [1000, 2000, 3000, 4000].entries()) {
    e.falar("usb", amplitude);
    await ate(posicao + 1);
  }
  e.falar("usb", 2000, 100);
  await ate(5);
  const concorrente = escuta(t, c, { json: false });
  assert.equal(await concorrente.execucao, 1);
  assert.match(concorrente.linhas().join(), /residente_ja_iniciado/);
  e.terminar();
  assert.equal(await e.execucao, 0);
  const saida = linhas();
  assert.equal(saida[0], "Teste do microfone. Nada é gravado nem enviado. Fale; Ctrl+C encerra.");
  assert.match(saida[1], /^Escuta de .*via 29.* · bia/);

  assert.match(saida[2], /^Entendi “mesa de som, silencia \[2J o violão” · palavra reconhecida · pedido “silencia \[2J o violão” · parte do pedido · 1,\d s · -30 dBFS · bia, via 29$/);
  assert.equal(saida[3], "Pedido completo: “silencia [2J o violão”");
  assert.match(saida[4], /^Entendi “o violão está alto” · palavra não reconhecida · 1,\d s · -24 dBFS/);
  assert.match(saida[5], /^Entendi “mesa de som” · palavra reconhecida · aguardando o pedido · /);
  assert.match(saida[6], /^Entendi “aumenta” · depois da palavra · pedido “aumenta” · parte do pedido · /);
  assert.equal(saida[7], "Pedido completo: “aumenta”");
  assert.equal(saida[8], "Descartado: som curto demais.");
  assert.match(saida.at(-1), /^cancelado · .*sem_palavra=1 .*pedidos=2/);
  assert.ok(!saida.join("").includes("\u001b"));
  assert.deepEqual([e.pedidos, e.autorizacoes, c.simulador.conexoes, c.simulador.comandos], [[], [], 0, []]);
  assert.deepEqual(await retrato(), antes);
  assert.ok(!(await documento(c)).cadastros.sessaoServico);
  assert.deepEqual(consultas, []);
});

test("VOZ-TESTE-MICROFONE: recusa --json, faltas orientadas e terminal que não é local", async (t) => {
  const c = await comVinculos(t);
  const comJson = escuta(t, c, { comando: "testar" });
  assert.equal(await comJson.execucao, 2);
  const semModelo = escuta(t, c, { comando: "testar", json: false });
  assert.equal(await semModelo.execucao, 1);
  assert.match(semModelo.linhas().join(), /configuracao_voz_incompleta/);
  assert.deepEqual([comJson.chamadas, semModelo.chamadas], [[], []]);
});

test("VOZ-ESCUTA-RETORNO: anuncia a escuta aberta e cada motivo de descarte uma vez, sem o que foi dito", async (t) => {
  const c = await prepararEscuta(t);
  const e = escuta(t, c, { json: false });
  await e.pronto();
  await esperar(0);
  for (const [amplitude, ms] of [[2000], [2000], [2000, 100], [2000, 100]]) e.falar("usb", amplitude, ms);
  for (let i = 0; i < 500 && e.transcritos.length < 2; i += 1) await esperar(2);
  await esperar(20);
  e.terminar();
  assert.equal(await e.execucao, 0);
  const linhas = e.linhas();
  assert.deepEqual(linhas.slice(1, -1).toSorted(), [
    "Descartado: a frase não começou com a palavra de aviso.", "Descartado: som curto demais.",
    "Escutando. Diga “mesa de som” e o pedido. Se fizer uma pausa, comece o pedido em até 5 segundos.",
  ].toSorted());
  assert.match(linhas[0], /^Escuta de /);
  assert.match(linhas[1], /^Escutando\. /);
  assert.match(linhas.at(-1), /^cancelado · .*sem_palavra=2 .*trecho_curto=2 /);
  assert.doesNotMatch(linhas.join("\n"), /violão|alto demais|caio está/);
});

test("CAPTURA-TEMPO-REAL: o Ctrl+C da escuta é atendido enquanto o processo de captura inunda a saída", async (t) => {
  const c = await prepararEscuta(t);
  const processos = [];
  const ambiente = {
    ...process.env, CENARIO_CAPTURA: "normal", NOME_SIMULADO: "Microfone do notebook", API_SIMULADA: "ASIO",
  };
  t.after(() => processos.forEach((processo) => processo.kill("SIGKILL")));
  let pediu;
  const e = escuta(t, c, {
    aoEscutar: (parar) => setTimeout(() => { pediu = performance.now(); parar(); }, 100),
    criarBackend: () => criarBackendSounddevice({
      python: process.platform === "win32" ? "python" : "python3",
      script: fileURLToPath(new URL("../fixtures/fonte_captura_simulada.py", import.meta.url)), ambiente,
      // Relógio acelerado: a defesa não encerra a via antes do Ctrl+C.
      relogio: () => performance.now() * 1000,
      spawn: (...args) => { const processo = spawn(...args); processos.push(processo); return processo; },
    }),
  });
  assert.equal(await e.execucao, 0);
  assert.equal(e.linhas().at(-1).estado, "cancelado");
  assert.ok(performance.now() - pediu < 4000);
  assert.ok(processos.every((processo) => processo.exitCode !== null || processo.signalCode !== null));
});

test("VOZ-ESCUTA-REAL: faltas, limites misturados e falha do cofre recusam antes de descobrir ou capturar", async (t) => {
  const c = await comVinculos(t);
  const recusar = async (opcoes, motivo, campos) => {
    const e = escuta(t, c, opcoes);
    assert.equal(await e.execucao, 1);
    assert.deepEqual(e.linhas(), [{ estado: "recusado", motivo, ...campos, preencherEm: "Configurações da instalação" }]);
    assert.deepEqual([e.chamadas, e.pedidos, e.abertos.size, e.sessoes.size, c.simulador.conexoes], [[], [], 0, 0, 0]);
  };
  await recusar({}, "configuracao_voz_incompleta", { faltam: ["python", "modelo", "confiancaMinima", "passo"] });
  c.banco.servicoVoz.definir(SERVICO);
  await recusar({ ambiente: { SOUNDCRAFT_VOZ_NOUL_SIM: "0.1" } }, "configuracao_voz_invalida", { invalidos: ["limiarSim", "limiarNao"] });
  await recusar({ segredos: null }, "credencial_jev_ausente", { faltam: ["credencialJev"] });
  await recusar({ segredos: { ...COFRE, ler() { throw Error("segredo"); } },
    ambiente: { TYPESAFE_API_KEY: "ficticia" } }, "cofre_indisponivel");
  await recusar({ segredos: { presente() { throw Error("segredo"); } },
    ambiente: { TYPESAFE_API_KEY: "ficticia" } }, "cofre_indisponivel");
});

test("VOZ-ESCUTA-REAL: sem mesa, com duas ou em loopback recusa antes da captura e --mesa escolhe pelo ID", async (t) => {
  const c = await preparar(t, { semArquivo: true });
  c.banco.servicoVoz.definir(SERVICO);
  const recusar = async (motivo, extras) => {
    const e = escuta(t, c, { extras, montarPortas: null });
    assert.equal(await e.execucao, 1);
    assert.deepEqual(e.linhas(), [{ estado: "recusado", motivo }]);
    assert.deepEqual([e.chamadas, e.pedidos, c.simulador.conexoes], [[], [], 0]);
  };
  await recusar("mesa_sem_conexao");
  conectar(c.banco, c.conexao);
  c.banco.equipamentos.cadastrarEquipamento({
    id: "outra", tipo: "mesa_digital", nome: "Outra", portas: [{ codigo: "p", nome: "p", funcaoAudio: "saida" }],
  });
  conectar(c.banco, "192.168.0.10", "outra");
  await recusar("mesa_ambigua");
  await recusar("mesa_simulada_na_escuta", ["--mesa", MESA]);
  const e = escuta(t, c, { extras: ["--mesa", "outra"], aoAbrir: (parar) => parar(), json: false, montarPortas: null });
  assert.equal(await e.execucao, 0);
  assert.ok(e.linhas()[0].includes("192.168.0.10"));
  assert.match(e.linhas()[0], /Palavra de aviso.*mesa de som.*Só o texto/);
  assert.deepEqual([e.abertos.size, e.sessoes.size, (await documento(c)).cadastros.sessaoServico], [0, 0, null]);
});

test("VOZ-ENSAIO: o pedido falado muda só o retorno da pessoa no simulador, marcado como simulação e sem sessão do calendário", async (t) => {
  for (const tui of [undefined, { ensaio: true }]) {
    const c = await prepararEscuta(t);
    // O simulador aceita ajuste sem limite definido.
    c.banco.servicoVoz.definir({ revisao: 1, limpar: ["nivelMaster", "passoMaster", "nivelAuxiliares", "passoAuxiliares"] });
    const patches = [];
    const conferenciaPatch = { observar: () => { patches.push("terminal"); return () => {}; } };
    const e = escuta(t, c, { tui, conferenciaPatch, extras: ["--ensaio", "true"], montarPortas: null, comHistorico: true, limiteMs: 15_000,
      iniciarObservacaoPatch: (opcoes) => { patches.push(opcoes); return () => async () => {}; } });
    await e.pronto();
    assert.equal(e.linhas()[0].ensaio, true);
    assert.equal((await documento(c)).cadastros.sessaoServico ?? null, null);
    e.falar("usb", 1000);
    assert.equal(await e.execucao, 0);
    assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
    assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").estado, "aplicado_simulado");
    assert.deepEqual(patches, []);
    assert.deepEqual([e.abertos.size, e.sessoes.size], [0, 0]);
    // O terminal guarda o histórico ao lado do banco; a CLI, onde o ambiente diz.
    const local = tui ? "cadastro.json.registro.jsonl" : "historico.jsonl";
    const historico = await desfechos({ arquivo: () => c.arquivo(local) });
    const linhas = (await readFile(c.arquivo(local), "utf8")).trim().split("\n").map((linha) => JSON.parse(linha));
    assert.equal(linhas.find(({ tipo }) => tipo === "comando_voz").sinal.ensaio, true);
    assert.equal(linhas.find(({ tipo }) => tipo === "sessao_voz").escuta.ensaio, true);
    assert.deepEqual(historico.map(({ pessoa_id, origem }) => [pessoa_id, origem]), [["bia", "simulacao"]]);
  }
});

test("VOZ-ENSAIO: endereço de rede, simulador desligado e cadastro são recusados antes de abrir o microfone", async (t) => {
  const recusar = async (c, motivo, extras = []) => {
    const e = escuta(t, c, { extras: ["--ensaio", "true", ...extras], montarPortas: null });
    assert.equal(await e.execucao, 1);
    assert.deepEqual(e.linhas(), [{ estado: "recusado", motivo }]);
    assert.deepEqual([e.chamadas, e.pedidos, c.simulador.comandos], [[], [], []]);
  };
  const c = await prepararEscuta(t);
  await recusar(c, "cadastro_no_ensaio", ["--cadastro", "true"]);
  const trocar = (endereco) => c.banco.conexaoMesa.salvar({ mesa: MESA, endereco, adapter: "fork-fixado",
    revisao: c.banco.conexaoMesa.consultar(MESA).revisao });
  for (const endereco of ["192.0.2.10", "192.0.2.10:8080", "127.0.0.1", "localhost:8080"]) {
    trocar(endereco);
    await recusar(c, "mesa_fora_da_simulacao");
  }
  trocar(c.conexao);
  await c.simulador.close();
  await recusar(c, "simulador_desligado");
});

test("VOZ-ENSAIO: cancelar com o simulador desligado é cancelamento, não recusa", async (t) => {
  const c = await prepararEscuta(t);
  await c.simulador.close();
  const e = escuta(t, c, { extras: ["--ensaio", "true"], montarPortas: ({ endereco }) => {
    // A parada chega depois da montagem, com a consulta ao simulador em curso.
    setImmediate(() => e.terminar());
    return { mesaOperacoes: {}, processamentos: {}, endereco, encerrar: async () => {} };
  } });
  assert.equal(await e.execucao, 0);
  assert.deepEqual(e.linhas(), [{ estado: "cancelado" }]);
});

test("VOZ-ENSAIO: a linha legível começa dizendo que é ensaio", async (t) => {
  const c = await prepararEscuta(t);
  const e = escuta(t, c, { extras: ["--ensaio", "true"], montarPortas: null, json: false, aoAbrir: (parar) => parar() });
  assert.equal(await e.execucao, 0);
  assert.match(e.linhas()[0], /^ENSAIO na mesa simulada: nenhum som real muda\. Escuta de/);
});

function redirecionarMesa(t, c, aoConectar) {
  const endereco = "127.ui24r.invalid";
  c.banco.conexaoMesa.salvar({ mesa: MESA, endereco, adapter: "fork-fixado", revisao: 1 });
  const destinos = [];
  const Socket = globalThis.WebSocket;
  // Apenas o transporte é substituído. A composição escolhe o endereço antes de chegar ao simulador.
  t.mock.method(globalThis, "WebSocket", class extends Socket {
    constructor(url) {
      destinos.push(url);
      super("ws://" + c.conexao);
      if (destinos.length === 1) aoConectar?.();
    }
  });
  return { endereco, destinos };
}

test("VOZ-ESCUTA-REAL: observa a mesa cadastrada e recusa o ajuste sem capacidade verificada", async (t) => {
  const c = await prepararEscuta(t, { sobrescritas: { "a.8.matrix": 1 } });
  const { endereco, destinos } = redirecionarMesa(t, c);
  const alvos = [];
  const aplicar = t.mock.fn();
  const montarPortas = (opcoes) => {
    const portas = criarPortasDaEscuta(opcoes);
    const { mesaOperacoes } = portas;
    return { ...portas, mesaOperacoes: {
      observar(alvo) { alvos.push(alvo); return mesaOperacoes.observar(alvo); },
      aplicarNivel: aplicar,
      aplicarMute: aplicar,
    } };
  };
  const e = escuta(t, c, { montarPortas });
  await e.pronto();
  assert.equal(e.linhas()[0].endereco, endereco);
  assert.deepEqual(destinos, []);
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  assert.deepEqual(destinos, ["ws://" + endereco, "ws://" + endereco]);
  assert.deepEqual(e.linhas().find(({ tipo }) => tipo === "pedido"), {
    tipo: "pedido", pessoa: "bia", via: 29, estado: "escopo_negado", motivo: "capacidade_nao_confirmada",
    acoes: [{ posicao: 1, operacao_id: "ajustar_nivel", estado: "escopo_negado", motivo: "capacidade_nao_confirmada" }],
  });
  // A desconexão local precede a entrega dos eventos de fechamento ao servidor.
  for (let i = 0; i < 500 && c.simulador.clientes; i += 1) await esperar(2);
  assert.deepEqual(c.simulador.comandos, []);
  assert.equal(c.simulador.clientes, 0);
  assert.deepEqual(alvos, [{ mesa: MESA, canal: "canal-4", saida: "aux-10" }]);
  assert.equal(aplicar.mock.callCount(), 0);
});

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: a escuta avisa o patch divergente e segue atendendo", async (t) => {
  const c = await prepararEscuta(t);
  const mesa = c.banco.relacoesCadastro.ler(({ mesa: id }) => id);
  let conexao = c.banco.conexaoMesa.consultar(mesa);
  if (!conexao) {
    c.banco.conexaoMesa.salvar({ mesa, endereco: "127.0.0.1:9", adapter: "fork-fixado", revisao: 0 });
    conexao = c.banco.conexaoMesa.consultar(mesa);
  }
  c.banco.patchMesa.salvar({ mesa, revisao: c.banco.patchMesa.consultar(mesa).revisao, revisaoConexao: conexao.revisao,
    rotas: [{ tipo: "entrada", destino: 5, origem: 5 }] });
  const abertas = [];
  let encerradas = 0;
  const e = escuta(t, c, { limiteMs: 20_000, iniciarObservacaoPatch: ({ publicar }) => (recebida) => {
    abertas.push(recebida.mesa);
    publicar({ tipo: "geracao_aberta", geracao: "g1" });
    publicar({ tipo: "rota", geracao: "g1", classe: "entrada", destino: 5, origem: 7, recebidoEm: 1 });
    return async () => { encerradas += 1; };
  } });
  await e.pronto();
  const avisos = () => e.linhas().filter(({ tipo }) => tipo === "patch_mesa");
  for (let i = 0; i < 500 && !avisos().length; i += 1) await esperar(10);
  assert.deepEqual(avisos().map(({ estado, mudancas }) => [estado, mudancas]), [["divergente", [{
    anterior: { tipo: "entrada", destino: 5, origem: 5 }, nova: { tipo: "entrada", destino: 5, origem: 7 } }]]]);
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").pessoa, "bia");
  assert.equal(e.linhas().at(-1).estado, "cancelado");
  assert.deepEqual([abertas, encerradas], [[mesa], 1]);
});

test("PATCH-CONFERENCIA-NAO-BLOQUEIA: a escuta atende com a mesa muda e com o observador em falha", async (t) => {
  for (const [iniciarObservacaoPatch, motivo] of [
    [() => { throw new Error("x"); }, "falha_consulta"],
    [({ aoFalhar }) => () => { aoFalhar(); return async () => { throw new Error("x"); }; }, "falha_consulta"],
    [() => () => async () => {}, undefined],
  ]) {
    const c = await prepararEscuta(t);
    const e = escuta(t, c, { limiteMs: 20_000, iniciarObservacaoPatch });
    await e.pronto();
    e.falar("usb", 1000);
    assert.equal(await e.execucao, 0);
    assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").pessoa, "bia");
    assert.deepEqual(e.linhas().filter(({ tipo }) => tipo === "patch_mesa").map((linha) => linha.motivo), motivo ? [motivo] : []);
  }
});

test("VOZ-ESCUTA-REAL: mudança do endereço durante a leitura invalida o alvo sem redirecionar o pedido", async (t) => {
  const c = await prepararEscuta(t);
  const { endereco, destinos } = redirecionarMesa(t, c, () => {
    c.banco.conexaoMesa.salvar({ mesa: MESA, endereco: "outra.invalid", adapter: "fork-fixado", revisao: 2 });
  });
  const e = escuta(t, c, { montarPortas: null });
  await e.pronto();
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  assert.deepEqual(destinos, ["ws://" + endereco, "ws://" + endereco]);
  assert.equal(c.banco.conexaoMesa.consultar(MESA).endereco, "outra.invalid");
  assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").motivo, "conexao_alterada");
  assert.deepEqual(c.simulador.comandos, []);
});

/** Pergunta na escuta com as portas da mesa real; só o transporte vai ao simulador. Provedor sem roteiro falharia. */
async function perguntarNaEscuta(t, frase, { papelBia = "administrador", aoConectar, antesDeFalar } = {}) {
  const c = await prepararEscuta(t, { papelBia, sobrescritas: {
    ...NIVEIS_LEITURA, mgmask: 2, "i.3.dyn.threshold": 0.5, "hw.3.gain": 0.5,
  } });
  const { destinos, endereco } = redirecionarMesa(t, c, aoConectar && (() => aoConectar(c)));
  const e = escuta(t, c, { montarPortas: null, limiteMs: 20_000, roteiro: [], frases: { 1000: `mesa de som ${frase}` } });
  await e.pronto();
  assert.deepEqual(destinos, []);
  antesDeFalar?.(c);
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  const pedido = e.linhas().find(({ tipo }) => tipo === "pedido");
  for (let i = 0; i < 500 && c.simulador.clientes; i += 1) await esperar(2);
  assert.deepEqual([c.simulador.comandos, c.simulador.clientes, e.pedidos], [[], 0, []]);
  return { pedido, destinos, endereco, frase: pedido?.acoes?.[0].consulta?.frase };
}

test("LEITURA-MESA-REAL: na escuta cada família de pergunta lê a mesa cadastrada sem emitir comando", async (t) => {
  for (const [frase, esperado, papelBia] of [
    ["como está o canal 4", /^Canal 4, na principal: nível 62 pontos, mute desligado\.$/, "dirigente"],
    ["o violão está mutado no aux 10", /^Canal 4 \(Violão\), no aux 10: mute ligado\.$/, "dirigente"],
    ["como está o compressor do canal 4", /^Compressor do canal 4: .*limiar −42 dB,/],
    ["qual é o ganho do canal 4", /^Ganho do canal 4: 25,5 dB\.$/],
    ["quais grupos de mute estão ligados", /^Grupos de mute ligados: 2\.$/],
  ]) {
    const { pedido, destinos, endereco, frase: resposta } = await perguntarNaEscuta(t, frase, { papelBia });
    assert.equal(pedido.estado, "consultado", JSON.stringify(pedido));
    assert.match(resposta, esperado);
    assert.deepEqual(destinos, Array(2).fill("ws://" + endereco));
    t.mock.restoreAll();
  }
});

const trocarConexao = (c) => c.banco.conexaoMesa
  .salvar({ mesa: MESA, endereco: "outra.invalid", adapter: "fork-fixado", revisao: 2 });

test("LEITURA-MESA-REAL: conexão alterada antes da pergunta recusa sem abrir a mesa", async (t) => {
  const { pedido, destinos } = await perguntarNaEscuta(t, "como está o canal 4", { antesDeFalar: trocarConexao });
  assert.deepEqual([pedido.estado, pedido.motivo, pedido.acoes, destinos], ["recusado", "conexao_alterada", undefined, []]);
});

test("LEITURA-MESA-REAL: conexão alterada durante a leitura suprime os valores", async (t) => {
  for (const frase of ["como está o canal 4", "como está o compressor do canal 4", "qual é o ganho do canal 4"]) {
    const { pedido, frase: resposta } = await perguntarNaEscuta(t, frase, { aoConectar: trocarConexao });
    assert.deepEqual([pedido.estado, pedido.motivo], ["indisponivel", "conexao_alterada"], JSON.stringify(pedido));
    assert.match(resposta, /^Não consegui ler/);
    t.mock.restoreAll();
  }
});

test("LEITURA-MESA-REAL: sem permissão a escuta não abre conexão com a mesa", async (t) => {
  for (const [papelBia, frase] of [["dirigente", "como está o compressor do canal 4"], ["musico", "como está o canal 4"]]) {
    const { pedido, destinos } = await perguntarNaEscuta(t, frase, { papelBia });
    assert.deepEqual([pedido.estado, destinos], ["negado", []]);
    t.mock.restoreAll();
  }
});

test("VOZ-ESCUTA-REAL: falha no meio da abertura mostra a via recusada e não deixa nada aberto", async (t) => {
  const c = await prepararEscuta(t);
  const livre = async (e) => assert.deepEqual(
    [e.abertos.size, e.sessoes.size, c.simulador.clientes, (await documento(c)).cadastros.sessaoServico ?? null], [0, 0, 0, null]);

  const semModelo = escuta(t, c, { carga: { estado: "falha", motivo: "modelo_ausente" } });
  assert.equal(await semModelo.execucao, 1);
  assert.deepEqual(semModelo.linhas(), [{ estado: "falha", motivo: "modelo_ausente" }]);
  await livre(semModelo);

  // Quem não chegou a escutar conserva o evento escolhido; encerrar a escuta de verdade o descarta (PU-44).
  const nenhuma = escuta(t, c, { falharAbertura: ["mic", "usb"] });
  assert.equal(await nenhuma.execucao, 1);
  assert.equal(nenhuma.linhas().at(-1).motivo, "nenhuma_via_escutada");
  await livre(nenhuma);
  const selecionado = async () => (await documento(c)).cadastros.selecaoEvento?.evento;
  assert.equal(await selecionado(), "ev");

  // A primeira captura abre e a segunda falha: a escuta segue só com a primeira.
  const parcial = escuta(t, c, { falharAbertura: ["usb"], aoAbrir: (parar) => setImmediate(parar), json: false });
  assert.equal(await parcial.execucao, 0);
  assert.deepEqual(parcial.linhas().slice(1, -1), ["via_recusada · bia · permissao_negada",
    "Escutando. Diga “mesa de som” e o pedido. Se fizer uma pausa, comece o pedido em até 5 segundos."]);
  assert.match(parcial.linhas().at(-1), /^cancelado · .*pedidos=0/);
  await livre(parcial);

  assert.equal(await selecionado(), undefined);
});

test("VOZ-ESCUTA-REAL: recusa a segunda instância e cancela a interpretação antes do efeito", async (t) => {
  const c = await prepararEscuta(t);
  const iniciou = Promise.withResolvers();
  const e = escuta(t, c, { aoInterpretar: (signal) => new Promise((resolver) => {
    iniciou.resolve(signal);
    signal.addEventListener("abort", resolver, { once: true });
  }) });
  await e.pronto();
  const outra = escuta(t, c);
  assert.equal(await outra.execucao, 1);
  assert.deepEqual(outra.linhas(), [{ estado: "recusado", motivo: "residente_ja_iniciado" }]);
  assert.deepEqual(outra.chamadas, []);
  e.falar("usb", 1000);
  const sinal = await iniciou.promise;
  e.terminar();
  assert.equal(await e.execucao, 0);
  assert.equal(sinal.aborted, true);
  assert.deepEqual([c.simulador.comandos, e.abertos.size, e.sessoes.size, (await documento(c)).cadastros.sessaoServico],
    [[], 0, 0, null]);
  const seguinte = escuta(t, c, { aoAbrir: (parar) => parar() });
  assert.equal(await seguinte.execucao, 0);
});

test("VOZ-ESCUTA-REAL: a simulação usa a chave do cofre e recusa quando o cofre falha", async (t) => {
  const c = await preparar(t);
  const ambiente = { get TYPESAFE_API_KEY() { throw Error("leu o ambiente"); } };
  const autorizacoes = [];
  const rodar = async (segredos) => {
    let saida = "";
    const codigo = await executarCli(["voz", "residente", "simular", "--config", c.arquivo("piloto.json"),
      "--audios", `bia=${c.arquivo("bia.wav")}`, "--prazo-ms", "5000", "--autorizar-local", "true",
      "--autorizar-jev", "true", "--json"], {
      cadastros: c.banco, terminal: TERMINAL, segredos,
      ambiente: Object.defineProperties({ SOUNDCRAFT_PYTHON: "p", SOUNDCRAFT_PARAKEET_MODELO: "m",
        SOUNDCRAFT_VOZ_MAXIMO_ACOES: "3", SOUNDCRAFT_VOZ_CONFIANCA_MINIMA: "0" }, Object.getOwnPropertyDescriptors(ambiente)),
      stdout: { write: (parte) => { saida += parte; } }, stderr: { write() {} },
      async fetchJev(_url, { body, headers }) {
        autorizacoes.push(headers.Authorization);
        return Response.json(responder(JSON.parse(body), "fim"));
      },
      vozResidente: { intervaloMs: 1, criarSessao: () => ({
        iniciar: async () => ({ estado: "pronto" }), encerrar: async () => {},
        motor: async () => ({ estado: "transcrito", texto: FRASES[1000] }),
      }) },
    });
    return { codigo, saida };
  };
  const comCofre = await rodar(COFRE);
  assert.equal(comCofre.codigo, 0, comCofre.saida);
  assert.deepEqual(autorizacoes, ["Bearer chave-ficticia"]);
  const semCofre = await rodar({ ...COFRE, ler() { throw Error("segredo"); } });
  assert.deepEqual([semCofre.codigo, JSON.parse(semCofre.saida)], [1, { estado: "recusado", motivo: "cofre_indisponivel" }]);
  assert.equal(autorizacoes.length, 1);
});

test("VOZ-ADMIN: exclusão espera confirmação falada na via de origem", async (t) => {
  const c = await prepararEscuta(t, { papelBia: "administrador" });
  c.banco.equipes.criarEquipe({ id: "apoio", codigo: "apoio", nome: "Apoio" });
  descartarTrocasPreparo(c.banco);
  const e = escuta(t, c, { extras: COM_CADASTRO, comHistorico: true,
    frases: { 1000: "mesa de som exclui a equipe Apoio", 2000: "confirmo" },
    roteiro: ["cadastro", "equipe_excluir", { id: "Apoio" }, "fim"] });
  await e.pronto();
  e.falar("usb", 1000);
  for (let i = 0; i < 1000 && !e.linhas().some(({ tipo }) => tipo === "confirmacao_solicitada"); i += 1) await esperar(2);
  const desafio = e.linhas().find(({ tipo }) => tipo === "confirmacao_solicitada");
  assert.ok(desafio, JSON.stringify(e.linhas()));
  assert.deepEqual([desafio.via, desafio.posicao, desafio.operacao, desafio.parametros],
    [29, 1, "equipe_excluir", { id: "apoio" }]);
  assert.ok(c.banco.equipes.consultarEquipe("apoio"));
  e.falar("mic", 2000);
  await esperar(50);
  assert.ok(c.banco.equipes.consultarEquipe("apoio"));
  e.falar("usb", 2000);
  assert.equal(await e.execucao, 0);
  assert.equal(c.banco.equipes.consultarEquipe("apoio"), undefined);
  assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").estado, "concluido");
  assert.deepEqual(c.simulador.comandos, []);
});

test("LIMITES-VOZ: a escuta confirma na via a mudança grande, recusa acima do máximo e exige os limites", async (t) => {
  for (const [limites, confirma, comandos, motivo] of [
    [{ passoAuxiliares: 4 }, true, [`3:::SETD^${NIVEL_BIA}^0.55`]],
    [{ nivelAuxiliares: 52 }, false, [], "nivel_acima_do_maximo"],
    [{ limpar: ["passoAuxiliares"] }, false, [], "limites_de_nivel_ausentes"],
  ]) {
    const c = await prepararEscuta(t);
    c.banco.servicoVoz.definir({ revisao: 1, ...limites });
    const e = escuta(t, c, { frases: { ...FRASES, 3000: "confirmo" } });
    await e.pronto();
    e.falar("usb", 1000);
    if (confirma) {
      for (let i = 0; i < 1000 && !e.linhas().some(({ tipo }) => tipo === "confirmacao_solicitada"); i += 1) await esperar(2);
      const desafio = e.linhas().find(({ tipo }) => tipo === "confirmacao_solicitada");
      assert.deepEqual([desafio?.via, desafio?.operacao, desafio?.parametros],
        [29, "ajustar_nivel", { canal: "canal-4", destino: "aux-10", de: 50, para: 55 }]);
      assert.deepEqual(c.simulador.comandos, []);
      e.falar("usb", 3000);
    }
    assert.equal(await e.execucao, 0);
    assert.deepEqual(c.simulador.comandos, comandos);
    const pedido = e.linhas().find(({ tipo }) => tipo === "pedido");
    assert.deepEqual([pedido.estado, pedido.motivo, pedido.acoes[0].maximo],
      [confirma ? "aplicado_simulado" : "negado", motivo, motivo === "nivel_acima_do_maximo" ? 52 : undefined]);
  }
});

test("LIMITES-VOZ: os tempos gravados chegam à escuta: o pedido de som interpretado tarde não escreve", async (t) => {
  const c = await prepararEscuta(t);
  c.banco.servicoVoz.definir({ revisao: 1, atrasoMaximoS: 3 });
  let chamadas = 0;
  const e = escuta(t, c, { json: false, limiteMs: 15_000,
    aoInterpretar: async () => { chamadas += 1; if (chamadas === 1) await esperar(3200); } });
  await e.pronto();
  e.falar("usb", 1000);
  for (let i = 0; i < 3000 && !e.linhas().some((linha) => linha.startsWith("pedido · ")); i += 1) await esperar(2);
  e.terminar();
  assert.equal(await e.execucao, 0);
  assert.ok(e.linhas().some((linha) => /^pedido · bia · recusado · pedido_atrasado/.test(linha)), e.linhas().join("\n"));
  assert.ok(chamadas > 0);
  assert.deepEqual(c.simulador.comandos, []);
});

test("LIMITES-VOZ: o silêncio gravado vale na escuta e no teste do microfone, e a CLI mostra o máximo", async (t) => {
  for (const comando of ["escutar", "testar"]) {
    const c = await prepararEscuta(t);
    c.banco.servicoVoz.definir({ revisao: 1, silencioMaximoS: 5 });
    const e = escuta(t, c, { comando, json: false, extras: ["--encerramento", "explicito"],
      frases: { 1000: "mesa de som aumenta cinco no violão" } });
    await e.pronto();
    e.falar("usb", 1000);
    for (let i = 0; i < 500 && e.transcritos.length < 1; i += 1) await esperar(2);
    e.falar("usb", 0, 6000);
    for (let i = 0; i < 500 && !e.linhas().some((linha) => linha.startsWith("Descartado")); i += 1) await esperar(2);
    e.terminar();
    await e.execucao;
    assert.match(e.linhas().join("\n"), /Descartado: [^\n]*fim/, comando);
    assert.deepEqual(e.pedidos, []);
  }
  const c = await prepararEscuta(t);
  c.banco.servicoVoz.definir({ revisao: 1, nivelAuxiliares: 52 });
  const e = escuta(t, c, { json: false });
  await e.pronto();
  e.falar("usb", 1000);
  for (let i = 0; i < 500 && !e.linhas().some((linha) => linha.startsWith("pedido · ")); i += 1) await esperar(2);
  e.terminar();
  await e.execucao;
  assert.match(e.linhas().join("\n"), /ajustar_nivel: negado \(nivel_acima_do_maximo: 52\)/);
});

test("LIMITES-VOZ: a simulação por arquivos respeita o máximo gravado", async (t) => {
  const c = await preparar(t);
  c.banco.servicoVoz.definir({ revisao: 0, nivelAuxiliares: 52 });
  await c.rodar();
  assert.deepEqual(c.simulador.comandos, []);
});

test("VOZ-CONEXAO: escuta confirma endereço e revisão antes de salvar a conexão", async (t) => {
  const c = await prepararEscuta(t, { papelBia: "administrador" });
  const endereco = "127.0.0.1:9999";
  const anterior = c.banco.conexaoMesa.consultar(MESA);
  const e = escuta(t, c, { extras: COM_CADASTRO, comHistorico: true,
    frases: { 1000: `mesa de som altera a conexão da Ui24R para ${endereco}`, 2000: "confirmo" },
    roteiro: ["cadastro", "conexao_mesa_salvar", { mesa: "Ui24R", endereco }, "fim"] });
  await e.pronto();
  e.falar("usb", 1000);
  for (let i = 0; i < 1000 && !e.linhas().some(({ tipo }) => tipo === "confirmacao_solicitada"); i += 1) await esperar(2);
  const desafio = e.linhas().find(({ tipo }) => tipo === "confirmacao_solicitada");
  assert.ok(desafio, JSON.stringify(e.linhas()));
  assert.deepEqual(desafio.parametros, { mesa: MESA, endereco, adapter: "fork-fixado", revisao: anterior.revisao });
  assert.deepEqual(c.banco.conexaoMesa.consultar(MESA), anterior);
  e.falar("usb", 2000);
  assert.equal(await e.execucao, 0);
  assert.deepEqual(c.banco.conexaoMesa.consultar(MESA), { mesa: MESA, endereco, adapter: "fork-fixado", revisao: anterior.revisao + 1 });
  assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").estado, "concluido");
  assert.deepEqual(c.simulador.comandos, []);
});

test("VOZ-CONEXAO: saída legível orienta reiniciar a escuta após salvar", async (t) => {
  const c = await prepararEscuta(t, { papelBia: "administrador" });
  const endereco = "127.0.0.1:9999";
  const e = escuta(t, c, { extras: COM_CADASTRO, comHistorico: true, json: false,
    frases: { 1000: `mesa de som altera a conexão da Ui24R para ${endereco}`, 2000: "confirmo" },
    roteiro: ["cadastro", "conexao_mesa_salvar", { mesa: "Ui24R", endereco }, "fim"] });
  await e.pronto();
  e.falar("usb", 1000);
  for (let i = 0; i < 1000 && !e.linhas().some((linha) => linha.startsWith("Confirme a ação")); i += 1) await esperar(2);
  assert.ok(e.linhas().some((linha) => linha.includes(endereco)), e.linhas().join("\n"));
  e.falar("usb", 2000);
  for (let i = 0; i < 1000 && !e.linhas().some((linha) => linha.includes("Reinicie a escuta")); i += 1) await esperar(2);
  assert.ok(e.linhas().some((linha) => linha.includes("Conexão alterada. Reinicie a escuta")), e.linhas().join("\n"));
  e.terminar();
  assert.equal(await e.execucao, 0);
});

test("VOZ-CONSULTA: a escuta apresenta o resultado autorizado sem enviá-lo ao intérprete", async (t) => {
  const c = await prepararEscuta(t, { papelBia: "administrador" });
  const e = escuta(t, c, { extras: COM_CADASTRO, comHistorico: true,
    frases: { 1000: "mesa de som lista as pessoas" }, roteiro: ["cadastro", "pessoa_listar", "fim"] });
  await e.pronto();
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  const pedido = e.linhas().find(({ tipo }) => tipo === "pedido");
  assert.equal(pedido.estado, "concluido");
  assert.ok(pedido.acoes[0].consulta.pessoas.some(({ nome }) => nome === "Bia Fictícia"));
  assert.ok(e.pedidos.every((texto) => texto === "lista as pessoas"));
  assert.doesNotMatch(JSON.stringify(await desfechos(c)), /Bia Fictícia|"consulta"/);
  assert.deepEqual(c.simulador.comandos, []);
});

test("VOZ-ESCUTA-REAL: cadastro opt-in usa o histórico local e a credencial do ambiente só sem entrada no cofre", async (t) => {
  const c = await prepararEscuta(t, { papelBia: "administrador" });
  const e = escuta(t, c, { extras: COM_CADASTRO, frases: frases("cadastra a Maria Souza"),
    roteiro: ["cadastro", ...PESSOA, "fim"], segredos: { presente: () => false, ler: () => null },
    ambiente: { TYPESAFE_API_KEY: "ficticia" },
  });
  await e.pronto();
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0);
  assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").estado, "concluido");
  assert.ok((await documento(c)).cadastros.pessoas.some(({ nome }) => nome === "Maria Souza"));
  assert.equal(e.autorizacoes[0], "Bearer ficticia");
  const historico = await readFile(c.arquivo("cadastro.json.registro.jsonl"), "utf8");
  assert.match(historico, /"cadastro_voz"/);
  assert.doesNotMatch(historico, /cadastra a Maria Souza|ficticia/);
});

const NIVEIS_LEITURA = { "i.3.mix": 0.62, "i.3.mute": 0, "i.3.aux.9.mute": 1 };
/** Uma pergunta na via da Bia, sem roteiro: qualquer chamada ao provedor falharia. */
async function perguntar(t, frase, { opcoes, ...extras } = {}) {
  const c = await preparar(t, { papelBia: "dirigente", sobrescritas: NIVEIS_LEITURA, ...opcoes });
  const rodada = await c.rodar({ frases: { 1000: `Mesa de som, ${frase}` }, roteiro: [], ...extras });
  const pedido = rodada.linhas.find(({ tipo }) => tipo === "pedido");
  return { ...c, ...rodada, pedido, frase: pedido?.acoes?.[0].consulta?.frase };
}
const historicoDe = async (c) => (await readFile(c.arquivo("historico.jsonl"), "utf8")).trim();

test("LEITURA-MESA-FORMAS: a pergunta é respondida com a leitura atual, sem provedor e sem escrever", async (t) => {
  for (const [frase, resposta] of [
    ["como está o canal 4?", "Canal 4, na principal: nível 62 pontos, mute desligado."],
    ["como está o violão no meu retorno?", "Canal 4 (violão), no seu retorno: nível 50 pontos, mute ligado."],
    ["o violão está mutado no aux 10", "Canal 4 (violão), no aux 10: mute ligado."],
  ]) {
    const c = await perguntar(t, frase);
    assert.deepEqual([c.codigo, c.pedido?.estado, c.frase], [0, "consultado", resposta], c.saida.stdout + c.saida.stderr);
    assert.deepEqual([c.corpos, c.simulador.comandos], [[], []]);
  }
});

test("LEITURA-MESA-FORMAS: o administrador lê processamento, controle e grupos de mute", async (t) => {
  for (const [frase, esperado] of [
    ["como está o compressor do canal 4", /^Compressor do canal 4: (?:ligado|desligado), .*limiar −?[\d,]+ dB.*razão/],
    ["o phantom do canal 4 está ligado?", /^Phantom do canal 4: desligado\.$/],
    ["qual é o ganho do canal 4", /^Ganho do canal 4: −?[\d,]+ dB\.$/],
    ["quais grupos de mute estão ligados", /^Grupos de mute ligados: 2\.$/],
  ]) {
    const c = await perguntar(t, frase, { opcoes: { papelBia: "administrador", sobrescritas: { ...NIVEIS_LEITURA, "mgmask": 2 } } });
    assert.match(c.frase ?? "", esperado, c.saida.stdout);
    assert.deepEqual([c.corpos, c.simulador.comandos], [[], []]);
  }
});

test("LEITURA-MESA-SEM-AJUSTE: pergunta fora das formas, mista ou com dois alvos termina em dúvida sem ler", async (t) => {
  for (const [frase, motivo] of [
    ["como está o som", "pergunta_nao_reconhecida"], ["como está o canal 4 e aumenta ele", "pergunta_nao_reconhecida"],
    ["como está o canal 4 e o canal 5", "alvo_indefinido"],
  ]) {
    const c = await perguntar(t, frase, { opcoes: { papelBia: "administrador" } });
    assert.deepEqual([c.pedido?.estado, c.pedido?.motivo], ["duvida", motivo], c.saida.stdout);
    assert.deepEqual([c.corpos, c.simulador.comandos, c.simulador.clientes], [[], [], 0]);
  }
});

test("LEITURA-MESA-SEM-AJUSTE: com cadastro, a não reconhecida só pode seguir para o cadastro", async (t) => {
  const opcoes = { papelBia: "administrador" };
  const extras = { extras: ["--cadastro", "true"], ambiente: LIMITES_NOUL, opcoes };
  const som = await perguntar(t, "como está o som", { ...extras, roteiro: ["som"] });
  assert.deepEqual([som.pedido.estado, som.pedido.motivo, som.corpos.length], ["duvida", "pergunta_nao_reconhecida", 1], som.saida.stdout);
  assert.deepEqual(som.simulador.comandos, []);
  const cadastro = await perguntar(t, "qual é o evento atual", { ...extras, roteiro: ["cadastro", "evento_atual", "fim"] });
  assert.equal(cadastro.pedido.estado, "concluido", cadastro.saida.stdout);
  const direta = await perguntar(t, "como está o canal 4", { ...extras });
  assert.deepEqual([direta.pedido.estado, direta.corpos], ["consultado", []], direta.saida.stdout);
});

test("LEITURA-MESA-SEM-AJUSTE: a leitura não muda o que o desfazer alcança", async (t) => {
  const c = await preparar(t, { papelBia: "dirigente", sobrescritas: NIVEIS_LEITURA });
  await writeFile(c.arquivo("bia.wav"), wav(Buffer.concat([fala(1000), fala(3000), fala(4000)])));
  const { linhas, saida } = await c.rodar({
    frases: { 1000: "Mesa de som, aumenta cinco no violão no meu retorno", 3000: "Mesa de som, como está o canal 4", 4000: "Mesa de som, desfaz" },
    roteiro: [operacao("ajustar_nivel"), ajuste(), operacao("fim"), operacao("desfazer_ajuste"), operacao("fim")],
  });
  assert.deepEqual(linhas.filter(({ tipo }) => tipo === "pedido").map(({ estado }) => estado),
    ["aplicado_simulado", "consultado", "aplicado_simulado"], saida.stdout);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`, `3:::SETD^${NIVEL_BIA}^0.5`]);
});

test("LEITURA-MESA-PEDIDO-COM-INTERROGACAO: o ajuste com interrogação continua chegando à mesa", async (t) => {
  const c = await perguntar(t, "aumenta cinco no violão no meu retorno?", { roteiro: [operacao("ajustar_nivel"), ajuste(), operacao("fim")] });
  assert.equal(c.pedido.estado, "aplicado_simulado", c.saida.stdout);
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
});

test("LEITURA-MESA-PERFIS: o dirigente não lê o compressor e o músico não lê nem o próprio retorno", async (t) => {
  for (const [papelBia, frase] of [["dirigente", "como está o compressor do canal 4"], ["musico", "como está o violão no meu retorno"],
    ["dirigente", "quais grupos de mute estão ligados"], ["musico", "como está o canal 99"]]) {
    const c = await perguntar(t, frase, { opcoes: { papelBia } });
    assert.deepEqual([c.pedido?.estado, c.frase, c.simulador.clientes], ["negado", undefined, 0], c.saida.stdout);
  }
});

test("LEITURA-MESA-HISTORICO: o histórico guarda o desfecho e o alvo, sem os valores lidos", async (t) => {
  const c = await perguntar(t, "como está o violão no meu retorno");
  const texto = await historicoDe(c);
  const [desfecho, comando] = texto.split("\n");
  const registro = JSON.parse(desfecho);
  assert.deepEqual([registro.resultado, registro.intencao, registro.alvo], ["consultado", "consultar", { canal: 4, aux: 10 }]);
  assert.doesNotMatch(desfecho, /pontos|n[ií]vel|mute|viol[aã]o/i);
  assert.doesNotMatch(texto, /pontos|mute|viol[aã]o/i);
  assert.deepEqual(JSON.parse(comando).acoes, [{ posicao: 1, operacao: "consultar_nivel", origem: "local", resultado: "concluida",
    parametros: { canal: "canal-4", destino: "aux-10" } }]);
});

const linhasDe = async (c, tipo) => (await historicoDe(c)).split("\n").map((linha) => JSON.parse(linha))
  .filter((linha) => linha.tipo === tipo);
/** Uma frase na via da Bia; devolve também a única linha de comando gravada. */
async function comandar(t, frase, roteiro, { opcoes, ...extras } = {}) {
  const c = await preparar(t, opcoes);
  const rodada = await c.rodar({ audios: `bia=${c.arquivo("bia.wav")}`, frases: { 1000: `Mesa de som, ${frase}` }, roteiro, ...extras });
  const comandos = await linhasDe(c, "comando_voz");
  assert.equal(comandos.length, 1, rodada.saida.stdout);
  return { ...c, ...rodada, comando: comandos[0] };
}
const AUMENTA = "aumenta cinco no violão no meu retorno";

test("COMANDO-VOZ-REGISTRO: o ajuste atendido guarda alvo, valor, tempos e chamadas, e a escuta encerra com os contadores", async (t) => {
  const c = await comandar(t, AUMENTA, [operacao("ajustar_nivel"), ajuste(), operacao("fim")]);
  const { comando, linhas } = c;
  assert.equal(comando.pedido_id, linhas[1].pedido_id);
  assert.deepEqual([comando.pessoa_id, comando.tipo_pedido, comando.etapa_final, comando.resultado],
    ["bia", "som", "execucao", "aplicado_simulado"]);
  assert.deepEqual(comando.acoes, [{ posicao: 1, operacao: "ajustar_nivel", origem: "interprete", resultado: "concluida",
    parametros: { destino: "aux-10", canal: "canal-4", variacao: 5 } }]);
  assert.deepEqual(comando.chamadas.map(({ provedor, resultado }) => [provedor, resultado]), Array(3).fill(["jev", "interpretado"]));
  assert.deepEqual(Object.keys(comando.tempos_ms),
    ["fala", "fila", "transcricao", "espera_continuacao", "interpretacao", "execucao", "total"]);
  assert.ok(comando.tempos_ms.total >= comando.tempos_ms.interpretacao + comando.tempos_ms.execucao);
  assert.deepEqual([comando.sinal.perfil_audio, comando.sinal.limiar, comando.sinal.filtro_detector], ["original", -45, "nenhum"]);
  const [sessao] = await linhasDe(c, "sessao_voz");
  assert.deepEqual(sessao.contadores, linhas.at(-1).contadores);
  assert.doesNotMatch(await historicoDe(c), /violão|retorno|Bia|127\.0\.0\.1/);
});

test("COMANDO-VOZ-PLANO-RECUSADO: o plano errado do intérprete fica como dúvida, sem escrita", async (t) => {
  const { comando, simulador } = await comandar(t, "aumenta sete no violão no meu retorno",
    [operacao("ajustar_nivel"), ajuste(), operacao("fim")]);
  assert.deepEqual([comando.resultado, comando.etapa_final], ["duvida", "conferencia"]);
  assert.deepEqual(comando.acoes.map(({ resultado, parametros }) => [resultado, parametros.variacao]), [["duvida", 5]]);
  assert.deepEqual(simulador.comandos, []);
});

test("COMANDO-VOZ-REGISTRO: leitura, cadastro, recusa e falha do provedor dizem o tipo e a etapa em que pararam", async (t) => {
  const administrador = { opcoes: { papelBia: "administrador" } };
  const comCadastro = { ...administrador, extras: ["--cadastro", "true"], ambiente: LIMITES_NOUL };
  for (const [frase, roteiro, extras, esperado] of [
    ["como está o canal 4", [], administrador, ["leitura", "execucao", "consultado", [["consultar_nivel", "local", "concluida"]]]],
    ["como está o canal 4", [], {}, ["leitura", "autorizacao", "negado", [["consultar_nivel", "local", "recusada"]]]],
    ["como está o som", [], administrador, ["leitura", "analise_local", "duvida", []]],
    [AUMENTA, [], { opcoes: { perfilRestrito: true } }, ["som", "autorizacao", "recusado", []]],
    [AUMENTA, [], {}, ["som", "interpretacao", "falha", []]],
    ["cadastra a Maria Souza", ["cadastro", ...PESSOA, "fim"], comCadastro,
      ["cadastro", "execucao", "concluido", [["pessoa_cadastrar", "interprete", "concluida"]]]],
    ["cadastra a Maria Souza na entrada 5", ["cadastro", ...PESSOA, "fim"], comCadastro,
      ["cadastro", "conferencia", "duvida", [["pessoa_cadastrar", "interprete", "duvida"]]]],
    ["cadastra a Maria Souza", ["duvida"], comCadastro, ["indefinido", "tipo", "duvida", []]],
  ]) {
    const { comando } = await comandar(t, frase, roteiro, extras);
    const acoes = comando.acoes.map(({ operacao: id, origem, resultado }) => [id, origem, resultado]);
    assert.deepEqual([comando.tipo_pedido, comando.etapa_final, comando.resultado, acoes], esperado, `${frase} ${JSON.stringify(comando)}`);
    assert.doesNotMatch(JSON.stringify(comando), /Maria|canal 4|nivel":/);
  }
});

test("COMANDO-VOZ-COMPATIVEL: a consulta do histórico não muda, e a dos comandos só responde ao terminal", async (t) => {
  const c = await comandar(t, AUMENTA, [operacao("ajustar_nivel"), ajuste(), operacao("fim")]);
  async function consultar(argumentos, terminal = TERMINAL) {
    let saida = "";
    const codigo = await executarCli([...argumentos, "--json"], { cadastros: c.banco, terminal,
      stdout: { write: (parte) => { saida += parte; } }, stderr: { write: (parte) => { saida += parte; } },
      ambiente: { SOUNDCRAFT_REGISTRO: c.arquivo("historico.jsonl") } });
    return { codigo, resposta: codigo ? saida : JSON.parse(saida) };
  }
  const antes = await historicoDe(c);
  assert.deepEqual((await consultar(["registro", "consultar"])).resposta.registros.map(({ tipo }) => tipo), [undefined]);
  const { resposta } = await consultar(["registro", "comandos", "consultar", "--grupo", "atendido"]);
  assert.deepEqual(resposta.registros.map(({ pedido_id, grupo }) => [pedido_id, grupo]), [[c.comando.pedido_id, "atendido"]]);
  assert.deepEqual((await consultar(["registro", "comandos", "consultar", "--grupo", "falhou"])).resposta.registros, []);
  const { resumo } = (await consultar(["registro", "comandos", "resumir"])).resposta;
  assert.deepEqual([resumo.pedidos, resumo.grupos.atendido, resumo.chamadas.total, resumo.escutas.total], [1, 1, 3, 1]);
  const negada = await consultar(["registro", "comandos", "resumir"], { ator: "terminal-local" });
  assert.notEqual(negada.codigo, 0);
  assert.match(negada.resposta, /^Operação negada\./);
  assert.equal(await historicoDe(c), antes);
});

/** Escuta com a pasta de gravações do teste e as escolhas dadas. */
async function prepararGravacao(t, { escolhas = {}, consentem = {} } = {}) {
  const c = await prepararEscuta(t);
  if (Object.keys(escolhas).length) c.banco.registroVoz.definir({ revisao: 0, ...escolhas });
  for (const [pessoa, modos] of Object.entries(consentem)) {
    c.banco.registroVoz.consentir({ pessoa, modos, maiorDeIdade: true, registradoPor: "terminal_local" });
  }
  const armazem = criarArmazemGravacoes({ pasta: c.arquivo("gravacoes"), conferirPasta: () => undefined });
  return { ...c, armazem, ambienteGravacao: { SOUNDCRAFT_GRAVACOES: c.arquivo("gravacoes") } };
}
const gravacoesDe = async (c) => (await c.armazem.listar()).gravacoes;
const FALADO = "aumenta cinco no violão no meu retorno";

test("GRAVACAO-TEXTO: frase e contexto de quem concordou vão para a gravação, e a linha do resultado só cita o ID", async (t) => {
  const c = await prepararGravacao(t, { escolhas: { frase: true, contexto: true }, consentem: { bia: ["texto"] } });
  const e = escuta(t, c, { comHistorico: true, ambiente: { ...c.ambienteGravacao } });
  await e.pronto();
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0, JSON.stringify(e.linhas()));
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  const [{ dados, audio }, ...outras] = await gravacoesDe(c);
  assert.deepEqual([outras.length, audio, dados.modo, dados.situacao, dados.pessoa_id], [0, null, "texto", "completa", "bia"]);
  const [pedido] = dados.pedidos;
  assert.equal(pedido.frase.transcricao, FRASES[1000]);
  assert.equal(pedido.frase.texto, FALADO);
  assert.equal(pedido.desfecho.estado, "aplicado_simulado");
  assert.equal(pedido.contexto.envios.length, 3);
  assert.doesNotMatch(JSON.stringify(dados), /chave-ficticia|127\.0\.0\.1/);
  const [linha] = await linhasDe(c, "comando_voz");
  assert.equal(linha.gravacao_id, dados.gravacao_id);
  assert.equal(linha.pedido_id, pedido.pedido_id);
  assert.doesNotMatch(await historicoDe(c) + JSON.stringify(e.linhas()), /violão|aumenta cinco|mesa de som, /i);
});

test("COMANDO-VOZ-ETAPAS-JEV: a linha guarda envio, respostas e conferência sem a frase nem os nomes", async (t) => {
  const { comando } = await comandar(t, AUMENTA, [operacao("ajustar_nivel"), ajuste(), operacao("fim")]);
  assert.ok(comando.contexto.canais >= 1 && comando.contexto.destinos >= 1 && comando.contexto.operacoes >= 1, JSON.stringify(comando));
  assert.equal(comando.chamadas.length, 3);
  for (const chamada of comando.chamadas) {
    assert.ok(chamada.bytes_enviados > 0 && chamada.instrucao && chamada.respostas.length, JSON.stringify(chamada));
  }
  assert.equal(comando.conferencia.resultado, "aceita");
  assert.doesNotMatch(JSON.stringify(comando), /violão|retorno|Bia Fict|aumenta cinco/i);
  const recusado = await comandar(t, "aumenta sete no violão no meu retorno", [operacao("ajustar_nivel"), ajuste(), operacao("fim")]);
  assert.equal(recusado.comando.conferencia.resultado, "recusada");
  assert.match(recusado.comando.conferencia.regra, /^[a-z_]+$/);
  assert.deepEqual(recusado.simulador.comandos, []);
});

test("COMANDO-VOZ-MEMORIA: a linha da escuta guarda o pico de memória do programa", async (t) => {
  const c = await comandar(t, AUMENTA, [operacao("ajustar_nivel"), ajuste(), operacao("fim")]);
  const [sessao] = await linhasDe(c, "sessao_voz");
  assert.ok(Number.isInteger(sessao.memoria_mb) && sessao.memoria_mb > 10 && sessao.memoria_mb < 10_000, String(sessao.memoria_mb));
});

test("GRAVACAO-DESLIGADA: sem escolha ou sem consentimento nada é criado, e o áudio sem quem gravar recusa antes do microfone", async (t) => {
  for (const [escolhas, consentem] of [[{}, { bia: ["texto", "pedidos", "sessao"] }], [{ frase: true, contexto: true }, {}],
    [{ frase: true }, { caio: ["texto"] }]]) {
    const c = await prepararGravacao(t, { escolhas, consentem });
    const e = escuta(t, c, { comHistorico: true, ambiente: { ...c.ambienteGravacao } });
    await e.pronto();
    e.falar("usb", 1000);
    assert.equal(await e.execucao, 0);
    assert.deepEqual(await gravacoesDe(c), []);
    assert.equal((await linhasDe(c, "comando_voz"))[0].gravacao_id, undefined);
    assert.equal(c.simulador.comandos.length, 1);
  }
  const c = await prepararGravacao(t, { consentem: { bia: ["texto"] } });
  const e = escuta(t, c, { extras: ["--gravar", "pedidos"], ambiente: { ...c.ambienteGravacao } });
  assert.equal(await e.execucao, 1);
  assert.match(JSON.stringify(e.linhas()), /nenhuma_via_gravavel/);
  assert.ok(!e.chamadas.some((chamada) => chamada[0] === "abrir"));
});

test("GRAVACAO-PEDIDOS: só o áudio do pedido de quem concordou vai para o disco", async (t) => {
  const c = await prepararGravacao(t, { consentem: { bia: ["pedidos"] } });
  const e = escuta(t, c, { extras: ["--gravar", "pedidos"], comHistorico: true, ambiente: { ...c.ambienteGravacao } });
  await e.pronto();
  // Nem a fala de quem não concordou nem a de quem concordou, sem a palavra, é pedido.
  e.falar("mic", 2000);
  e.falar("usb", 2000);
  for (let i = 0; i < 500 && e.transcritos.length < 2; i += 1) await esperar(2);
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0, JSON.stringify(e.linhas()));
  const [{ dados, audio, pasta }, ...outras] = await gravacoesDe(c);
  assert.deepEqual([outras.length, dados.modo, dados.situacao, dados.pessoa_id, dados.taxa], [0, "pedidos", "completa", "bia", 16_000]);
  assert.ok(audio.bytes > 44);
  assert.equal(amplitudeDe((await readFile(join(pasta, "audio.wav"))).subarray(44)), 1000);
  assert.ok(e.linhas().some(({ tipo, modo, vias }) => tipo === "gravacao" && modo === "pedidos" && vias.join() === "29"));
  assert.ok(e.linhas().some(({ tipo, motivo }) => tipo === "gravacao_encerrada" && motivo === "escuta_encerrada"));
});

test("GRAVACAO-SESSAO: guarda tudo o que a via de quem concordou captou e onde cada pedido está", async (t) => {
  const c = await prepararGravacao(t, { consentem: { bia: ["texto", "pedidos", "sessao"] } });
  const e = escuta(t, c, { extras: ["--gravar", "sessao", "--gravar-minutos", "5"], limiteMs: 15_000,
    frases: { 1000: FRASES[1000], 3000: "conversa sem a palavra" }, comHistorico: true, ambiente: { ...c.ambienteGravacao } });
  await e.pronto();
  e.falar("mic", 2000);
  e.falar("usb", 3000);
  for (let i = 0; i < 1000 && !(await gravacoesDe(c)).length; i += 1) await esperar(10);
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0, JSON.stringify(e.linhas()));
  const [{ dados, pasta }, ...outras] = await gravacoesDe(c);
  assert.deepEqual([outras.length, dados.modo, dados.situacao, dados.via], [0, "sessao", "completa", 29]);
  const audio = (await readFile(join(pasta, "audio.wav"))).subarray(44);
  assert.equal(amplitudeDe(audio), 3000);
  const [pedido] = dados.pedidos;
  const trecho = audio.subarray(Math.round(pedido.inicio_ms * 32 / 2) * 2, Math.round(pedido.fim_ms * 32 / 2) * 2);
  assert.equal(amplitudeDe(trecho), 1000, JSON.stringify(pedido));
});

test("GRAVACAO-PEDIDOS: o pedido dito em partes guarda o áudio de todas elas", async (t) => {
  const c = await prepararGravacao(t, { consentem: { bia: ["pedidos"] } });
  const e = escuta(t, c, { extras: ["--gravar", "pedidos"], ambiente: { ...c.ambienteGravacao },
    frases: { 1000: "Mesa de som, aumenta cinco", 3000: "no violão", 4000: "no meu retorno" } });
  await e.pronto();
  e.enviar("usb", Buffer.concat([fala(1000), fala(3000), fala(4000), pcm(900)]));
  assert.equal(await e.execucao, 0, JSON.stringify(e.linhas()));
  assert.equal(e.pedidos[0], FALADO);
  const [{ pasta }, ...outras] = await gravacoesDe(c);
  const audio = (await readFile(join(pasta, "audio.wav"))).subarray(44);
  const amplitudes = new Set();
  for (let i = 0; i + 1 < audio.length; i += 2) amplitudes.add(Math.abs(audio.readInt16LE(i)));
  assert.deepEqual([outras.length, ...[1000, 3000, 4000].map((valor) => amplitudes.has(valor))], [0, true, true, true]);
});

test("GRAVACAO-NAO-ATRAPALHA: disco com erro não muda destino, valor nem resultado na mesa simulada", async (t) => {
  const c = await prepararGravacao(t, { escolhas: { frase: true }, consentem: { bia: ["pedidos"] } });
  const e = escuta(t, c, { extras: ["--gravar", "pedidos"], comHistorico: true, ambiente: { ...c.ambienteGravacao },
    aoEscutar: async () => { await rm(c.arquivo("gravacoes"), { recursive: true, force: true }); await writeFile(c.arquivo("gravacoes"), "ocupado"); } });
  await e.pronto();
  for (let i = 0; i < 500 && !await readFile(c.arquivo("gravacoes")).then(() => true, () => false); i += 1) await esperar(2);
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0, JSON.stringify(e.linhas()));
  assert.deepEqual(c.simulador.comandos, [`3:::SETD^${NIVEL_BIA}^0.55`]);
  assert.equal(e.linhas().find(({ tipo }) => tipo === "pedido").estado, "aplicado_simulado");
  assert.ok(e.linhas().some(({ tipo, motivo }) => tipo === "gravacao_encerrada" && motivo !== "escuta_encerrada"), JSON.stringify(e.linhas()));
  assert.equal((await linhasDe(c, "comando_voz")).length, 1);
});

test("REGISTRO-ESCOLHAS: com o resultado desligado o pedido de som não deixa linha nem arquivo", async (t) => {
  const c = await prepararGravacao(t, { escolhas: { resultado: false } });
  const e = escuta(t, c, { comHistorico: true, ambiente: { ...c.ambienteGravacao } });
  await e.pronto();
  e.falar("usb", 1000);
  assert.equal(await e.execucao, 0, JSON.stringify(e.linhas()));
  assert.equal(c.simulador.comandos.length, 1);
  assert.doesNotMatch(await readFile(c.arquivo("historico.jsonl"), "utf8").catch(() => ""), /comando_voz|sessao_voz|aplicado_simulado/);
});
