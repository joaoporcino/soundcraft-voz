import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as esperar } from "node:timers/promises";
import { escutarPalavraDeAviso } from "../../../../src/aplicacao/casos-de-uso/voz/index.js";
import { criarDetectorDeFala } from "../../../../src/dominio/voz/detector-de-fala.js";
import { criarCapturadorAudio } from "../../../../src/integracoes/captura-porta.js";
import { amplitudeDe, fala, pcm } from "../../../fixtures/audio-sintetico.js";

const BLOCO = 3200;
const FRASES = {
  1000: "mesa de som, aumenta meu retorno", 2000: "Mesa de som! abaixa o violão", 3000: "o violão está alto demais",
  4000: "atenção equipe, muta o baixo", 5000: "mesa de som",
  6000: "Aumentar o volume.", 6100: "do meu auxiliar", 6200: "do microfone verde",
  6300: "fim do pedido", 6400: "do microfone verde, fim do pedido", 6500: "finalizar agora",
  6600: "mesa de som, cadastrar João. Fim", 6700: "do", 6800: "pedido.",
  9000: "confirmo", 9100: "cancelo", 9200: "não confirmo",
};
const ENTRADAS = [
  { identificador: "d1", nome: "Interface", api: "ASIO", canais: 2 },
  { identificador: "d2", nome: "Headset", api: "WASAPI", canais: 1 },
];
const VINCULOS = [
  { pessoa: "bia", dispositivo: "Interface", api: "ASIO", via: 1, pessoaAtiva: true },
  { pessoa: "caio", dispositivo: "Interface", api: "ASIO", via: 2, pessoaAtiva: true },
  { pessoa: "duda", dispositivo: "Headset", api: "WASAPI", via: 1, pessoaAtiva: true },
  { pessoa: "inativa", dispositivo: "Headset", api: "WASAPI", via: 1, pessoaAtiva: false },
];

/** Capturador real sobre um backend em que o teste entrega os blocos à mão. */
function preparar({ ajustes, portas, vinculos = VINCULOS, entradas = ENTRADAS } = {}) {
  const estado = {
    vinculos: structuredClone(vinculos), palavra: "mesa de som", evento: "culto", relogio: 0,
    transcricoes: [], interpretados: [], executados: [], historico: [], comandos: [], eventos: [], marcas: 0,
    abertos: [], fechados: [], simultaneos: 0, maximoSimultaneo: 0,
  };
  const fluxos = new Map();
  const backend = {
    async listar() { return entradas; },
    async abrir({ entrada, canais, formato }, { aoQuadros, aoFalha }) {
      estado.abertos.push([entrada, canais]);
      fluxos.set(entrada, { canais, aoQuadros, aoFalha, sequencia: 0 });
      return {
        formato: { ...formato, canais: canais.length }, iniciar() {},
        async fechar() { estado.fechados.push(entrada); },
      };
    },
  };
  const residente = escutarPalavraDeAviso(
    { autorizarLocal: true, autorizarJev: true, maximoNaFila: 8, esperaMaximaMs: 1000, origem: "simulacao", ...ajustes },
    {
      vinculos: { consultar: () => ({ revisao: 1, palavraFim: estado.palavraFim, vinculos: structuredClone(estado.vinculos) }) },
      descoberta: { listar: () => criarCapturadorAudio({ backend }).listarEntradas() },
      criarCapturador: () => criarCapturadorAudio({ backend }),
      criarDetector: criarDetectorDeFala,
      declarado: () => ({}),
      palavra: () => estado.palavra,
      eventoAtual: () => estado.evento,
      async transcrever({ pcm: audio }) {
        if (amplitudeDe(audio) === 8000) return { estado: "falha" };
        const texto = FRASES[amplitudeDe(audio)];
        estado.transcricoes.push(texto);
        return texto ? { estado: "transcrito", texto } : { estado: "sem_fala" };
      },
      async interpretar({ pessoa, texto }) {
        estado.maximoSimultaneo = Math.max(estado.maximoSimultaneo, estado.simultaneos += 1);
        await esperar(5);
        estado.interpretados.push([pessoa, texto]);
        return { estado: "comando", comando: { pessoa, texto } };
      },
      async executar(comando) {
        estado.executados.push([comando.pessoa, comando.texto]);
        estado.simultaneos -= 1;
        return { estado: "aplicado_simulado" };
      },
      abrirHistorico: async () => (dados) => {
        // O registro de comandos fica à parte do desfecho do pedido.
        (["comando_voz", "sessao_voz"].includes(dados.tipo) ? estado.comandos : estado.historico).push(dados);
      },
      marcarPedido: () => ({ confirmar: () => { estado.marcas += 1; } }),
      novoId: () => `pedido-${estado.eventos.length + 1}`,
      agora: () => estado.relogio,
      aoEvento: (evento) => { estado.eventos.push(evento); return true; },
      ...portas,
    },
  );

  /** `audios`: `{via: pcm}` do dispositivo; as vias são entregues intercaladas, ao mesmo tempo. */
  function falar(entrada, audios, bloco = BLOCO) {
    const fluxo = fluxos.get(entrada);
    const total = Math.max(...Object.values(audios).map((audio) => audio.length));
    for (let inicio = 0; inicio < total; inicio += bloco) {
      const dados = Buffer.alloc(bloco * fluxo.canais.length);
      fluxo.canais.forEach((via, posicao) => {
        for (let i = 0; i < bloco; i += 2) {
          const amostra = (audios[via]?.length ?? 0) > inicio + i ? audios[via].readInt16LE(inicio + i) : 0;
          dados.writeInt16LE(amostra, i * fluxo.canais.length + posicao * 2);
        }
      });
      fluxo.aoQuadros({ sequencia: fluxo.sequencia += 1, perda: false, dados });
    }
  }

  /** Silêncio que passa do prazo da continuação e fecha o pedido em montagem; depois espera o intérprete. */
  async function fechar(entrada, via = 1) {
    falar(entrada, { [via]: pcm(900) });
    await residente.ocioso();
  }

  const capturador = () => criarCapturadorAudio({ backend });
  return { estado, residente, falar, fechar, capturador, derrubar: (entrada) => fluxos.get(entrada).aoFalha("desconexao") };
}

async function escutando(t, opcoes) {
  const c = preparar(opcoes);
  t.after(() => c.residente.encerrar());
  assert.equal((await c.residente.iniciar()).estado, "escutando");
  return c;
}

/** Começo de uma fala sem o silêncio que a encerra, e o restante. */
const partida = (amplitude) => [pcm(400, amplitude), pcm(800)];

/** Silêncio, fala e o silêncio que fecha o trecho: a pausa até a próxima fala é 800 ms mais `antes`. */
const dito = (amplitude, antes = 200) => Buffer.concat([pcm(antes), pcm(400, amplitude), pcm(800)]);
const PEDIDO = 3000;
const CINCO = 5000;

async function esperarConfirmacao(c, quantidade = 1) {
  for (let i = 0; i < 500; i += 1) {
    const eventos = c.estado.eventos.filter(({ tipo }) => tipo === "confirmacao_solicitada");
    if (eventos.length >= quantidade) return eventos;
    await esperar(2);
  }
  assert.fail("desafio de confirmação não anunciado");
}

test("VOZ-CONFIRMACAO: desafio não publicado impede a ação", async (t) => {
  for (const aoEvento of [undefined, () => false, () => { throw new Error("saida_indisponivel"); }]) {
    const efeitos = [];
    const c = await escutando(t, { portas: {
      aoEvento,
      async executar(_comando, _sinal, _pedidoId, confirmar) {
        if (await confirmar({ posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } })) efeitos.push("coral");
        return { estado: "recusado" };
      },
    } });
    c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
    await c.residente.ocioso();
    c.falar("d1", { 1: dito(9000) });
    await c.residente.ocioso();
    assert.deepEqual(efeitos, []);
  }
});

test("VOZ-CONFIRMACAO: fala da mesma via aprova uma ação, sem interromper a transcrição", async (t) => {
  const efeitos = [];
  const c = await escutando(t, { portas: {
    async executar(_comando, _sinal, _pedidoId, confirmar) {
      if (await confirmar({ posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } })) efeitos.push("coral");
      return { estado: efeitos.length ? "concluido" : "recusado" };
    },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  const [desafio] = await esperarConfirmacao(c);
  assert.deepEqual({ pessoa: desafio.pessoa, via: desafio.via, posicao: desafio.posicao,
    operacao: desafio.operacao, parametros: desafio.parametros },
  { pessoa: "bia", via: 1, posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } });
  c.falar("d1", { 2: dito(9000) });
  for (let i = 0; i < 500 && !c.estado.transcricoes.includes("confirmo"); i += 1) await esperar(2);
  assert.deepEqual(efeitos, []);
  c.falar("d1", { 1: dito(9000) });
  await c.residente.ocioso();
  assert.deepEqual(efeitos, ["coral"]);
  assert.deepEqual(c.estado.interpretados, [["bia", "aumenta meu retorno"]]);
});

test("VOZ-CONFIRMACAO: apresentação assíncrona exige painel ainda visível ao confirmar", async (t) => {
  for (const visivelAoConfirmar of [true, false]) {
    const exibido = Promise.withResolvers();
    const pediu = Promise.withResolvers();
    const efeitos = [];
    let visivel = true;
    const c = await escutando(t, { portas: {
      apresentarConfirmacao: () => { pediu.resolve(); return exibido.promise; },
      async executar(_comando, _sinal, _pedidoId, confirmar) {
        if (await confirmar({ posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } })) efeitos.push("coral");
        return { estado: efeitos.length ? "concluido" : "recusado" };
      },
    } });
    c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
    await pediu.promise;
    exibido.resolve({ exibido: true, vigente: () => visivel });
    await esperar(20);
    visivel = visivelAoConfirmar;
    c.falar("d1", { 1: dito(9000) });
    await c.residente.ocioso();
    assert.deepEqual(efeitos, visivelAoConfirmar ? ["coral"] : []);
  }
});

test("VOZ-CONFIRMACAO: sem resposta em 20 s de áudio a ação é negada e os outros pedidos seguem", async (t) => {
  for (const portas of [{}, { apresentarConfirmacao: async () => true }, { apresentarConfirmacao: () => new Promise(() => {}) }]) {
    const efeitos = [];
    const c = await escutando(t, { portas: {
      ...portas,
      async executar({ pessoa }, _sinal, _pedidoId, confirmar) {
        if (pessoa !== "bia") { efeitos.push(pessoa); return { estado: "concluido" }; }
        if (await confirmar({ posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } })) efeitos.push("coral");
        return { estado: "recusado" };
      },
    } });
    c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
    for (let i = 0; i < 500 && !c.estado.interpretados.length; i += 1) await esperar(2);
    await esperar(20);
    c.falar("d1", { 2: Buffer.concat([dito(1000), pcm(900)]) });
    await esperar(50);
    assert.deepEqual(efeitos, []);
    c.falar("d1", { 1: pcm(21_000) });
    await c.residente.ocioso();
    assert.deepEqual(efeitos, ["caio"]);
    c.falar("d1", { 1: dito(9000) });
    await c.residente.ocioso();
    assert.deepEqual(efeitos, ["caio"]);
  }
});

/** Cada pedido pede uma confirmação e deixa o texto em `efeitos` quando ela é dada. */
async function comConfirmacao(t) {
  const efeitos = [];
  const c = await escutando(t, { portas: {
    async executar({ texto }, _sinal, _pedidoId, confirmar) {
      if (await confirmar({ posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } })) efeitos.push(texto);
      return { estado: "recusado" };
    },
  } });
  return { ...c, efeitos };
}

test("VOZ-CONFIRMACAO: resposta começada no prazo vale, mesmo que termine depois dele", async (t) => {
  const c = await comConfirmacao(t);
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await esperarConfirmacao(c);
  c.falar("d1", { 1: dito(9000, 19_500) });
  await c.residente.ocioso();
  assert.deepEqual(c.efeitos, ["aumenta meu retorno"]);
});

test("VOZ-CONFIRMACAO: resposta atrasada não aprova o pedido seguinte da mesma via", async (t) => {
  const c = await comConfirmacao(t);
  c.falar("d1", { 1: Buffer.concat([dito(1000), dito(2000), pcm(3000)]) });
  await esperarConfirmacao(c);
  c.falar("d1", { 1: pcm(20_200) });
  await esperar(30);
  c.falar("d1", { 1: dito(9000) });
  await c.residente.ocioso();
  assert.equal(c.estado.interpretados.length, 2);
  assert.equal((await esperarConfirmacao(c)).length, 1);
  assert.deepEqual(c.efeitos, []);

  // Um pedido feito depois do vencimento volta a receber desafio.
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await esperarConfirmacao(c, 2);
  c.falar("d1", { 1: dito(9000) });
  await c.residente.ocioso();
  assert.deepEqual(c.efeitos, ["aumenta meu retorno"]);
});

test("VOZ-CONFIRMACAO: som contínuo na via não segura o prazo", async (t) => {
  let desfecho;
  const c = await escutando(t, { portas: {
    async executar(_comando, _sinal, _pedidoId, confirmar) {
      desfecho = await confirmar({ posicao: 1, operacao: "equipe_excluir", parametros: { id: "coral" } });
      return { estado: "recusado" };
    },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await esperarConfirmacao(c);
  c.falar("d1", { 1: pcm(31_000, 9000) });
  for (let i = 0; i < 500 && desfecho === undefined; i += 1) await esperar(2);
  assert.equal(desfecho, false);
});

test("VOZ-CONFIRMACAO: uma resposta anterior ao desafio não autoriza nem vira pedido", async (t) => {
  let liberar;
  let entrou;
  const aguardando = new Promise((resolve) => { liberar = resolve; });
  const iniciou = new Promise((resolve) => { entrou = resolve; });
  const efeitos = [];
  const c = await escutando(t, { portas: {
    async interpretar() { entrou(); await aguardando; return { estado: "comando", comando: {} }; },
    async executar(_comando, _sinal, _pedidoId, confirmar) {
      if (await confirmar({ posicao: 1, operacao: "evento_excluir", parametros: { id: "culto" } })) efeitos.push("culto");
      return { estado: "concluido" };
    },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await iniciou;
  c.falar("d1", { 1: dito(9000) });
  liberar();
  await esperarConfirmacao(c);
  await esperar(20);
  assert.deepEqual(efeitos, []);
  c.falar("d1", { 1: dito(9000) });
  await c.residente.ocioso();
  assert.deepEqual(efeitos, ["culto"]);
});

test("VOZ-CONFIRMACAO: cada ação exige nova resposta e o cancelamento não produz efeito", async (t) => {
  const efeitos = [];
  const c = await escutando(t, { portas: {
    async executar(_comando, _sinal, _pedidoId, confirmar) {
      for (const [posicao, id] of [[1, "coral"], [2, "louvor"]]) {
        if (await confirmar({ posicao, operacao: "equipe_excluir", parametros: { id } })) efeitos.push(id);
        else break;
      }
      return { estado: "recusado" };
    },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await esperarConfirmacao(c);
  c.falar("d1", { 1: dito(9000) });
  await esperarConfirmacao(c, 2);
  assert.deepEqual(efeitos, ["coral"]);
  c.falar("d1", { 1: dito(9100) });
  await c.residente.ocioso();
  assert.deepEqual(efeitos, ["coral"]);
});

test("VOZ-CONFIRMACAO: outro pedido é transcrito, mas aguarda a execução em curso", async (t) => {
  const efeitos = [];
  const c = await escutando(t, { portas: {
    async executar(comando, _sinal, _pedidoId, confirmar) {
      if (comando.pessoa === "bia"
        && !await confirmar({ posicao: 1, operacao: "evento_excluir", parametros: { id: "culto" } })) {
        return { estado: "recusado" };
      }
      efeitos.push(comando.pessoa);
      return { estado: "concluido" };
    },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await esperarConfirmacao(c);
  c.falar("d1", { 2: Buffer.concat([dito(2000), pcm(900)]) });
  for (let i = 0; i < 500 && !c.estado.transcricoes.includes(FRASES[2000]); i += 1) await esperar(2);
  assert.deepEqual(efeitos, []);
  assert.deepEqual(c.estado.interpretados, [["bia", "aumenta meu retorno"]]);
  c.falar("d1", { 1: dito(9000) });
  await c.residente.ocioso();
  assert.deepEqual(efeitos, ["bia", "caio"]);
});

test("VOZ-CONFIRMACAO: negação explícita não é interpretada como confirmação", async (t) => {
  const efeitos = [];
  const c = await escutando(t, { portas: {
    async executar(_comando, _sinal, _pedidoId, confirmar) {
      if (await confirmar({ posicao: 1, operacao: "evento_excluir", parametros: { id: "culto" } })) efeitos.push("culto");
      return { estado: "recusado" };
    },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await esperarConfirmacao(c);
  c.falar("d1", { 1: dito(9200) });
  await c.residente.ocioso();
  assert.deepEqual(efeitos, []);
  assert.deepEqual(c.estado.interpretados, [["bia", "aumenta meu retorno"]]);
});

test("VOZ-CONFIRMACAO: troca de vínculo, queda e encerramento recusam sem efeito", async (t) => {
  for (const modo of ["origem", "queda", "encerramento"]) {
    const efeitos = [];
    const c = await escutando(t, { portas: {
      async executar(_comando, _sinal, _pedidoId, confirmar) {
        if (await confirmar({ posicao: 1, operacao: "evento_excluir", parametros: { id: "culto" } })) efeitos.push("culto");
        return { estado: "recusado" };
      },
    } });
    c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
    await esperarConfirmacao(c);
    if (modo === "origem") {
      c.estado.vinculos[0].canalMesa = 8;
      c.falar("d1", { 1: pcm(100) });
      await c.residente.ocioso();
    } else if (modo === "queda") {
      c.derrubar("d1");
      await c.residente.ocioso();
    } else await c.residente.encerrar();
    assert.deepEqual(efeitos, [], modo);
  }
});

test("PALAVRA-PAUSA: a fala seguinte da mesma via é o pedido, uma vez, se começar em até 5 s", async (t) => {
  const c = await escutando(t);
  const ouvir = async (amplitude, antes) => {
    c.falar("d1", { 1: dito(amplitude, antes) });
    // A palavra sozinha não abre montagem, e o silêncio a mais contaria na espera dela.
    if (amplitude === CINCO) await c.residente.ocioso();
    else await c.fechar("d1");
  };
  await ouvir(CINCO);
  assert.deepEqual(c.estado.eventos, [{ tipo: "palavra_ouvida", pessoa: "bia", via: 1, palavra: "mesa de som" }]);
  c.estado.relogio += 900;
  await ouvir(PEDIDO);
  await ouvir(PEDIDO);
  assert.deepEqual(c.estado.executados, [["bia", "o violão está alto demais"]]);
  // 800 ms do trecho anterior mais 4200 é o limite; 20 ms além já está fora.
  await ouvir(CINCO);
  await ouvir(PEDIDO, 4200);
  await ouvir(CINCO);
  await ouvir(PEDIDO, 4220);
  assert.equal(c.estado.interpretados.length, 2);
  // Palavra repetida recomeça a espera; a palavra com pedido vale pela regra normal e a encerra.
  await ouvir(CINCO);
  await ouvir(CINCO, 3000);
  await ouvir(PEDIDO, 3000);
  await ouvir(CINCO);
  await ouvir(1000);
  await ouvir(PEDIDO);
  assert.deepEqual(c.estado.interpretados.slice(2).map(([, texto]) => texto),
    ["o violão está alto demais", "aumenta meu retorno"]);
  const { contadores } = await c.residente.encerrar();
  assert.deepEqual([contadores.pedidos, contadores.palavra_sem_pedido, contadores.sem_palavra], [4, 1, 3]);
});

test("PALAVRA-PAUSA: trecho curto e sem fala não consomem nem prolongam a espera, que vence sem outra fala", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: dito(CINCO) });
  c.falar("d1", { 1: Buffer.concat([pcm(100, PEDIDO), pcm(800)]) });
  c.falar("d1", { 1: dito(7000) });
  await c.residente.ocioso();
  c.falar("d1", { 1: dito(PEDIDO) });
  await c.fechar("d1");
  assert.equal(c.estado.executados.length, 1);
  c.falar("d1", { 1: dito(CINCO) });
  await c.residente.ocioso();
  c.falar("d1", { 1: pcm(4500) });
  assert.equal(c.residente.contadores().palavra_sem_pedido, 1);
  assert.equal(c.estado.interpretados.length, 1);
});

test("PALAVRA-PAUSA: a espera não passa de via e cai com troca de evento, vínculo, palavra ou conexão", async (t) => {
  let conectado = true;
  const c = await escutando(t, { portas: { conferirConexao: () => conectado } });
  const ouvir = async (via, amplitude) => {
    c.falar("d1", { [via]: dito(amplitude) });
    await c.residente.ocioso();
  };
  await ouvir(1, CINCO);
  await ouvir(2, PEDIDO);
  for (const [trocar, desfazer] of [
    [() => { c.estado.evento = "ensaio"; }, () => { c.estado.evento = "culto"; }],
    [() => { c.estado.palavra = "atenção equipe"; }, () => { c.estado.palavra = "mesa de som"; }],
    [() => { c.estado.vinculos[0].canalMesa = 9; }, () => { delete c.estado.vinculos[0].canalMesa; }],
    [() => { conectado = false; }, () => { conectado = true; }],
  ]) {
    await ouvir(1, CINCO);
    trocar();
    await ouvir(1, PEDIDO);
    desfazer();
  }
  assert.deepEqual([c.estado.interpretados, c.estado.historico], [[], []]);
});

test("ORIGEM-SEM-PESSOA: vias ociosas e ambíguas são descartadas antes da transcrição", async (t) => {
  const origens = [
    { microfone: "verde", via: 11, situacao: "sem_pessoa" },
    { microfone: "azul", via: 12, situacao: "sem_pessoa" },
    { microfone: "rosa", via: 13, situacao: "pessoa_ambigua" },
    { microfone: "preto", situacao: "entrada_fisica_nao_definida" },
  ];
  const entradaUsbMesa = { mesa: "ui", dispositivo: "Interface", api: "ASIO" };
  const c = await escutando(t, {
    entradas: [{ ...ENTRADAS[0], canais: 30 }],
    portas: { vinculos: { consultar: () => ({ vinculos: [], entradaUsbMesa, origens }) } },
  });
  assert.deepEqual(c.estado.abertos, [["d1", [11, 12, 13]]]);
  c.falar("d1", { 11: fala(1000), 12: fala(1000), 13: fala(1000) });
  await c.residente.ocioso();
  assert.equal(c.residente.contadores().sem_pessoa, 3);
  assert.deepEqual([c.estado.transcricoes, c.estado.interpretados, c.estado.historico, c.estado.eventos], [[], [], [], []]);
});

test("ORIGEM-SEM-PESSOA: política no padrão entrega ator da via sem inventar pessoa", async (t) => {
  const entradaUsbMesa = { mesa: "ui", dispositivo: "Interface", api: "ASIO" };
  const origem = { microfone: "verde", via: 11, situacao: "sem_pessoa" };
  let evento = "evento-padrao";
  const recebidos = [];
  const c = await escutando(t, { entradas: [{ ...ENTRADAS[0], canais: 30 }], portas: {
    vinculos: { consultar: () => ({ vinculos: [], entradaUsbMesa, origens: [origem], evento, revisoes: [1] }) },
    autorizarEntradaPadrao: () => ({ habilitada: true, revisao: "politica-1",
      entradas: [{ dispositivo: "Interface", api: "ASIO", via: 11 }] }),
    async interpretar({ pessoa, vinculo, conferirEntrada }) {
      recebidos.push({ pessoa, ator: vinculo.ator, confirmada: conferirEntrada(vinculo.ator) });
      return { estado: "comando", comando: {} };
    },
    async executar() { return { estado: "concluido" }; },
  } });
  c.falar("d1", { 11: Buffer.concat([dito(1000), pcm(900)]) });
  await c.residente.ocioso();
  assert.equal(recebidos.length, 1);
  assert.equal(recebidos[0].pessoa, undefined);
  assert.deepEqual(recebidos[0].ator, { tipo: "entrada", dispositivo: "Interface", api: "ASIO", via: 11 });
  assert.equal(recebidos[0].confirmada.situacao, "sem_pessoa");
  evento = "evento-real";
  c.falar("d1", { 11: Buffer.concat([dito(1000), pcm(900)]) });
  await c.residente.ocioso();
  assert.equal(recebidos.length, 2);
});

test("ORIGEM-SEM-PESSOA: renovar origem não mantém ator anterior quando pessoa da via muda", async (t) => {
  const entradaUsbMesa = { mesa: "ui", dispositivo: "Interface", api: "ASIO" };
  const origem = { microfone: "verde", via: 11, situacao: "sem_pessoa" };
  let depois;
  let interpretacoes = 0;
  const c = await escutando(t, { entradas: [{ ...ENTRADAS[0], canais: 30 }], portas: {
    vinculos: { consultar: () => ({ vinculos: [], entradaUsbMesa, origens: [origem], evento: "evento-padrao", revisoes: [1] }) },
    autorizarEntradaPadrao: () => ({ habilitada: true, revisao: "politica-1",
      entradas: [{ dispositivo: "Interface", api: "ASIO", via: 11 }] }),
    async interpretar({ vinculo, conferirEntrada, renovarOrigem }) {
      interpretacoes += 1;
      origem.pessoa = "caio";
      origem.situacao = "disponivel";
      renovarOrigem();
      depois = conferirEntrada(vinculo.ator);
      return { estado: "recusado" };
    },
  } });
  c.falar("d1", { 11: Buffer.concat([dito(1000), pcm(900)]) });
  await c.residente.ocioso();
  assert.equal(interpretacoes, 1);
  assert.equal(depois, undefined);
  assert.deepEqual(c.estado.executados, []);
});

test("ORIGEM-SEM-PESSOA: no padrão a via vinculada não depende da lista de pessoas do piloto", async (t) => {
  let recebido;
  const c = await escutando(t, { portas: {
    vinculos: { consultar: () => ({ revisao: 1, vinculos: structuredClone(VINCULOS), evento: "evento-padrao" }) },
    autorizarEntradaPadrao: () => ({ habilitada: true, revisao: "politica-1",
      entradas: [{ dispositivo: "Interface", api: "ASIO", via: 1 }] }),
    declarado: () => null,
    async interpretar({ pessoa, vinculo, conferirEntrada }) {
      recebido = { pessoa, ator: vinculo.ator, validada: conferirEntrada(vinculo.ator) };
      return { estado: "comando", comando: {} };
    },
    async executar() { return { estado: "concluido" }; },
  } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await c.residente.ocioso();
  assert.equal(recebido.pessoa, undefined);
  assert.equal(recebido.ator.pessoa, undefined);
  assert.equal(recebido.validada.situacao, "sem_pessoa");
});

test("ORIGEM-SEM-PESSOA: a captura exclui todas as identidades da via repetida mesmo sem marcação prévia", async (t) => {
  const entradaUsbMesa = { mesa: "ui", dispositivo: "Interface", api: "ASIO" };
  const origens = [
    { microfone: "verde", pessoa: "bia", via: 1 }, { microfone: "azul", pessoa: "caio", via: 1 },
    { microfone: "rosa", pessoa: "duda", via: 2 }, { microfone: "preto", via: 3 },
  ];
  const vinculos = [{ ...entradaUsbMesa, pessoa: "eva", via: 2, pessoaAtiva: true }];
  const c = preparar({
    entradas: [{ ...ENTRADAS[0], canais: 3 }],
    portas: { vinculos: { consultar: () => ({ vinculos, entradaUsbMesa, origens }) } },
  });
  t.after(() => c.residente.encerrar());
  const { vias } = await c.residente.iniciar();
  assert.deepEqual(c.estado.abertos, [["d1", [3]]]);
  assert.deepEqual(vias.map(({ microfone, pessoa, via, motivo }) => [microfone ?? pessoa, via, motivo]), [
    ["eva", 2, "via_repetida"], ["verde", 1, "via_repetida"], ["azul", 1, "via_repetida"],
    ["rosa", 2, "via_repetida"], ["preto", 3, undefined],
  ]);
  c.falar("d1", { 1: fala(1000), 2: fala(1000), 3: fala(1000) });
  await c.residente.ocioso();
  assert.deepEqual([c.estado.transcricoes, c.estado.interpretados, c.estado.executados], [[], [], []]);
});

test("ORIGEM-FIXA: microfone do evento, notebook e headset coexistem e a troca de evento vale no trecho seguinte", async (t) => {
  const entradaUsbMesa = { mesa: "ui", dispositivo: "Mesa", api: "ASIO" };
  const origens = [{ microfone: "verde", via: 29, pessoa: "bia" }, { microfone: "azul", via: 30 }];
  const vinculos = [...structuredClone(VINCULOS), { ...entradaUsbMesa, pessoa: "outro", via: 1, pessoaAtiva: true,
    situacao: "substituido_pelo_microfone" }];
  const c = await escutando(t, {
    entradas: [...ENTRADAS, { identificador: "usb", nome: "Mesa", api: "ASIO", canais: 30 }],
    portas: { vinculos: { consultar: () => ({ vinculos, entradaUsbMesa, origens }) } },
  });
  assert.deepEqual(c.estado.abertos, [["d1", [1, 2]], ["d2", [1]], ["usb", [29, 30]]]);
  c.falar("d1", { 1: fala(1000) });
  c.falar("d2", { 1: fala(1000) });
  c.falar("usb", { 29: fala(1000) });
  await c.fechar("d1");
  await c.fechar("d2");
  await c.fechar("usb", 29);
  assert.deepEqual(c.estado.executados.map(([pessoa]) => pessoa), ["bia", "duda", "bia"]);
  const [inicio, fim] = partida(1000);
  c.falar("usb", { 29: inicio });
  c.estado.evento = "ensaio";
  origens[0].pessoa = "caio";
  c.falar("usb", { 29: fim });
  c.falar("usb", { 29: fala(1000) });
  await c.fechar("usb", 29);
  assert.equal(c.residente.contadores().invalidado, 1);
  assert.deepEqual(c.estado.executados.map(([pessoa]) => pessoa), ["bia", "duda", "bia", "caio"]);
  assert.equal(c.estado.transcricoes.length, 4);
  vinculos[0].situacao = "substituido_pelo_microfone";
  c.falar("d1", { 1: fala(1000) });
  await c.residente.ocioso();
  assert.equal(c.estado.transcricoes.length, 4);
  assert.equal(c.residente.contadores().invalidado, 2);
});

test("ORIGEM-SEGUE-MICROFONE: a via aberta não muda de microfone nem reaproveita um pedido antigo", async (t) => {
  const entradaUsbMesa = { mesa: "ui", dispositivo: "Interface", api: "ASIO" };
  const origem = { microfone: "verde", via: 29, pessoa: "bia" };
  const executados = [];
  const c = await escutando(t, {
    entradas: [{ ...ENTRADAS[0], canais: 30 }],
    portas: {
      vinculos: { consultar: () => ({ vinculos: [], entradaUsbMesa, origens: [origem] }) },
      declarado: pessoa => pessoa === "duda" ? null : { via: 29 },
      async interpretar({ pessoa }) {
        origem.pessoa = "caio";
        return { estado: "comando", comando: { pessoa } };
      },
      async executar({ pessoa }) {
        executados.push(pessoa);
        return { estado: "aplicado_simulado" };
      },
    },
  });
  c.falar("d1", { 29: fala(1000) });
  await c.fechar("d1", 29);
  assert.deepEqual(executados, []);
  assert.equal(c.estado.eventos[0].motivo, "origem_alterada");
  c.falar("d1", { 29: fala(1000) });
  await c.fechar("d1", 29);
  assert.deepEqual(executados, ["caio"]);
  origem.pessoa = "duda";
  c.falar("d1", { 29: fala(1000) });
  await c.residente.ocioso();
  assert.deepEqual(c.estado.eventos.at(-1), {
    tipo: "via_recusada", microfone: "verde", via: 29, motivo: "pessoa_fora_do_piloto",
  });
  assert.deepEqual(executados, ["caio"]);
  origem.via = 30;
  c.falar("d1", { 29: fala(1000) });
  await c.residente.ocioso();
  assert.equal(c.estado.transcricoes.length, 2);
  assert.deepEqual(c.estado.abertos, [["d1", [29]]]);
});

test("PALAVRA-RESIDENTE: escuta as entradas de pessoas ativas e não mistura vias simultâneas", async (t) => {
  const c = preparar();
  t.after(() => c.residente.encerrar());
  assert.deepEqual(await c.residente.iniciar(), { estado: "escutando", vias: [
    { pessoa: "bia", via: 1, estado: "escutando" }, { pessoa: "caio", via: 2, estado: "escutando" },
    { pessoa: "duda", via: 1, estado: "escutando" },
  ] });
  assert.deepEqual(c.estado.abertos, [["d1", [1, 2]], ["d2", [1]]]);

  c.falar("d1", { 1: fala(1000), 2: fala(2000) });
  await c.fechar("d1");
  assert.deepEqual(c.estado.executados, [["bia", "aumenta meu retorno"], ["caio", "abaixa o violão"]]);
  assert.equal(c.estado.maximoSimultaneo, 1);
  assert.deepEqual(c.estado.historico.map(({ pessoa_id, resultado, origem }) => [pessoa_id, resultado, origem]),
    [["bia", "aplicado_simulado", "simulacao"], ["caio", "aplicado_simulado", "simulacao"]]);
  assert.equal(c.estado.marcas, 2);
  assert.deepEqual(await c.residente.encerrar(), { estado: "encerrado", contadores: c.residente.contadores() });
  assert.deepEqual(c.estado.fechados.sort(), ["d1", "d2"]);
});

test("PALAVRA-DESCARTE: sem a palavra nada chega ao intérprete, ao histórico nem aos eventos", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: fala(3000), 2: fala(5000) });
  c.falar("d2", { 1: fala(4000) });
  await c.residente.ocioso();
  assert.equal(c.estado.transcricoes.length, 3);
  // A palavra sozinha só avisa que a via espera o pedido.
  assert.deepEqual([c.estado.interpretados, c.estado.historico, c.estado.eventos.map(({ tipo }) => tipo), c.estado.marcas],
    [[], [], ["palavra_ouvida"], 0]);
  const encerrado = await c.residente.encerrar();
  assert.equal(encerrado.contadores.sem_palavra, 2);
  assert.doesNotMatch(JSON.stringify(encerrado), /violão|baixo/);
});

test("PALAVRA-RESIDENTE: a palavra alterada durante a escuta vale do trecho seguinte em diante", async (t) => {
  const c = await escutando(t);
  const [comeco, fim] = partida(4000);
  c.falar("d2", { 1: comeco });
  c.estado.palavra = "atenção equipe";
  c.falar("d2", { 1: fim });
  c.falar("d2", { 1: fala(4000) });
  await c.fechar("d2");
  c.falar("d2", { 1: fala(1000) });
  await c.residente.ocioso();
  assert.deepEqual(c.estado.executados, [["duda", "muta o baixo"]]);
  assert.equal(c.residente.contadores().invalidado, 1);
  assert.equal(c.residente.contadores().sem_palavra, 1);
});

test("PALAVRA-INVALIDACAO: vínculo, pessoa ou evento mudado no meio do trecho o invalida antes da transcrição", async (t) => {
  for (const mudar of [
    (estado) => { estado.vinculos = estado.vinculos.filter(({ pessoa }) => pessoa !== "duda"); },
    (estado) => { estado.vinculos[2].via = 2; },
    (estado) => { estado.vinculos[2].pessoaAtiva = false; },
    (estado) => { estado.evento = "ensaio"; },
  ]) {
    const c = await escutando(t);
    const [comeco, fim] = partida(1000);
    c.falar("d2", { 1: comeco });
    mudar(c.estado);
    c.falar("d2", { 1: fim });
    await c.residente.ocioso();
    assert.deepEqual([c.estado.transcricoes, c.estado.executados, c.residente.contadores().invalidado], [[], [], 1]);
  }
});

test("PALAVRA-INVALIDACAO: mudança durante a transcrição ou a interpretação impede a entrega e o efeito", async (t) => {
  let c;
  c = await escutando(t, { portas: { async transcrever() {
    c.estado.vinculos = [];
    return { estado: "transcrito", texto: FRASES[1000] };
  } } });
  c.falar("d2", { 1: fala(1000) });
  await c.residente.ocioso();
  assert.deepEqual([c.estado.interpretados, c.residente.contadores().invalidado], [[], 1]);

  let d;
  d = await escutando(t, { portas: { async interpretar() {
    d.estado.evento = "ensaio";
    return { estado: "comando", comando: {} };
  } } });
  d.falar("d2", { 1: fala(1000) });
  await d.fechar("d2");
  assert.deepEqual(d.estado.executados, []);
  assert.deepEqual(d.estado.eventos.map(({ estado, motivo }) => [estado, motivo]), [["recusado", "origem_alterada"]]);
  assert.equal(d.estado.marcas, 0);
});

test("PALAVRA-INVALIDACAO: só a escrita do próprio pedido renova a origem conferida entre as ações", async (t) => {
  const conferidas = [];
  const c = await escutando(t, { portas: {
    interpretar: async ({ conferirOrigem, renovarOrigem }) => ({ estado: "comando", comando: { conferirOrigem, renovarOrigem } }),
    async executar({ conferirOrigem, renovarOrigem }) {
      const conferir = () => conferidas.push(conferirOrigem());
      conferir();
      c.estado.evento = "ensaio";
      conferir();
      renovarOrigem();
      conferir();
      c.estado.evento = "culto";
      conferir();
      return { estado: "concluido" };
    },
  } });
  c.falar("d2", { 1: fala(1000) });
  await c.fechar("d2");
  assert.deepEqual(conferidas, [true, false, true, false]);
});

test("PALAVRA-FILA: fila cheia e espera excedida descartam com contagem e sem conteúdo", async (t) => {
  let liberar;
  const presa = new Promise((resolver) => { liberar = resolver; });
  const transcritos = [];
  const c = await escutando(t, { ajustes: { maximoNaFila: 1 }, portas: { async transcrever({ pcm: audio }) {
    transcritos.push(amplitudeDe(audio));
    await presa;
    return { estado: "transcrito", texto: FRASES[amplitudeDe(audio)] };
  } } });
  c.falar("d2", { 1: fala(1000) });
  // Fora do prazo da continuação: os descartados são outras falas, não partes do primeiro pedido.
  c.falar("d2", { 1: Buffer.concat([pcm(2000), fala(2000)]) });
  c.falar("d2", { 1: fala(4000) });
  assert.equal(c.residente.contadores().fila_cheia, 1);
  c.estado.relogio = 1001;
  liberar();
  await c.residente.ocioso();
  assert.deepEqual(transcritos, [1000]);
  assert.equal(c.residente.contadores().espera_excedida, 1);
  assert.deepEqual(c.estado.executados, [["duda", "aumenta meu retorno"]]);
});

test("PALAVRA-RESIDENTE: a queda de uma entrada não derruba as outras e o encerramento fecha as capturas", async (t) => {
  const c = await escutando(t);
  c.derrubar("d1");
  await esperar(5);
  c.falar("d2", { 1: fala(1000) });
  await c.fechar("d2");
  assert.deepEqual(c.estado.executados, [["duda", "aumenta meu retorno"]]);
  assert.deepEqual(c.estado.eventos.filter(({ tipo }) => tipo === "via_encerrada").map(({ pessoa, motivo }) =>
    [pessoa, motivo]), [["bia", "desconexao"], ["caio", "desconexao"]]);
  await c.residente.encerrar();
  assert.deepEqual(c.estado.fechados.sort(), ["d1", "d2"]);
});

test("PALAVRA-RESIDENTE: sem autorização ou sem via disponível nenhuma captura é aberta", async (t) => {
  for (const [opcoes, motivo] of [
    [{ ajustes: { autorizarLocal: false } }, "consentimento_local_obrigatorio"],
    [{ ajustes: { autorizarJev: false } }, "provedor_nao_autorizado"],
    [{ vinculos: [VINCULOS[3]] }, "nenhuma_via_escutada"],
    [{ portas: { declarado: () => null } }, "nenhuma_via_escutada"],
  ]) {
    const c = preparar(opcoes);
    t.after(() => c.residente.encerrar());
    assert.equal((await c.residente.iniciar()).motivo, motivo);
    assert.deepEqual(c.estado.abertos, []);
  }
});

test("CAPTURA-TAXA: cada via abre na primeira taxa aceita e a transcrição recebe essa taxa", async (t) => {
  for (const [taxas, taxa] of [[null, 16_000], [[16_000, 48_000], 16_000], [[48_000, 44_100], 48_000], [[44_100], 44_100]]) {
    const pedidos = [];
    const recebidas = [];
    const c = preparar({
      entradas: [{ ...ENTRADAS[1], taxas }],
      portas: { async transcrever({ pcm: audio, taxa: informada }) {
        recebidas.push([informada, audio.length]);
        return { estado: "sem_fala" };
      }, criarCapturador: () => {
        const real = c.capturador();
        return { ...real, iniciarCaptura: (pedido, opcoes) => {
          pedidos.push(pedido.formato);
          return real.iniciarCaptura(pedido, opcoes);
        } };
      } },
    });
    t.after(() => c.residente.encerrar());
    assert.equal((await c.residente.iniciar()).estado, "escutando");
    assert.deepEqual(pedidos, [{ taxa, representacao: "int16", quadrosPorBloco: taxa / 10 }]);
    // Meio segundo de fala entre silêncios, em amostras da taxa aberta.
    const audio = Buffer.alloc(taxa * 2 * 2);
    for (let i = taxa * 0.6; i < taxa * 1.6; i += 2) audio.writeInt16LE(1000, i);
    for (let i = 0; i < audio.length; i += taxa / 5) {
      c.falar("d2", { 1: audio.subarray(i, i + taxa / 5) }, taxa / 5);
    }
    await c.residente.ocioso();
    // Trecho: 300 ms de margem, 500 ms de fala e 700 ms de silêncio.
    assert.deepEqual(recebidas, [[taxa, taxa * 1.5 * 2]], String(taxa));
  }
});

test("CAPTURA-TAXA: dispositivo sem taxa aceita é recusado sem abrir e os demais seguem", async (t) => {
  const c = preparar({ entradas: [ENTRADAS[0], { ...ENTRADAS[1], taxas: [] }] });
  t.after(() => c.residente.encerrar());
  const inicio = await c.residente.iniciar();
  assert.deepEqual(inicio.vias.find(({ pessoa }) => pessoa === "duda"),
    { pessoa: "duda", via: 1, estado: "recusada", motivo: "taxa_nao_suportada" });
  assert.deepEqual(c.estado.abertos, [["d1", [1, 2]]]);
});

/** Parte seguinte: a pausa é medida do fim da fala anterior, que já deixou 800 ms de silêncio. */
const parte = (amplitude, pausa = 1200, ms = 400) => Buffer.concat([pcm(pausa - 800), pcm(ms, amplitude), pcm(800)]);
const EM_PARTES = "Aumentar o volume do meu auxiliar do microfone verde";
const textos = (c) => c.estado.interpretados.map(([, texto]) => texto);

/** Transcrição que só responde depois de `liberar`. */
function transcricaoPresa() {
  const { promise, resolve } = Promise.withResolvers();
  return {
    liberar: resolve,
    async transcrever({ pcm: audio }) {
      await promise;
      return { estado: "transcrito", texto: FRASES[amplitudeDe(audio)] };
    },
  };
}

test("PALAVRA-CONTINUACAO: o pedido dito com pausas vai ao intérprete uma vez, com o texto completo", async (t) => {
  const c = await escutando(t);
  for (const audio of [dito(CINCO), parte(6000, 2000), parte(6100, 1400), parte(6200, 1400)]) {
    c.falar("d1", { 1: audio });
    // O relógio anda entre as partes: a espera pela continuação não conta na fila nem no prazo.
    c.estado.relogio += 60_000;
    await c.residente.ocioso();
  }
  assert.deepEqual(c.estado.interpretados, []);
  await c.fechar("d1");
  await c.fechar("d1");
  assert.deepEqual(c.estado.interpretados, [["bia", EM_PARTES]]);
  assert.deepEqual([c.estado.historico.length, c.residente.contadores().pedidos, c.residente.contadores().sem_palavra], [1, 1, 0]);
});

test("PALAVRA-CONTINUACAO: a pausa de até 1,5 s no áudio junta e a maior separa", async (t) => {
  for (const [pausa, esperados, semPalavra] of [
    [1400, ["Aumentar o volume do meu auxiliar"], 0], [1500, ["Aumentar o volume do meu auxiliar"], 0],
    [1520, ["Aumentar o volume."], 1], [1600, ["Aumentar o volume."], 1],
  ]) {
    const c = await escutando(t);
    c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000), parte(6100, pausa)]) });
    await c.fechar("d1");
    assert.deepEqual([textos(c), c.residente.contadores().sem_palavra], [esperados, semPalavra], String(pausa));
  }
});

test("PALAVRA-CONTINUACAO: sem continuação o pedido sai uma vez, quando o áudio passa do prazo", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: dito(1000) });
  c.falar("d1", { 1: pcm(700) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), []);
  c.falar("d1", { 1: pcm(100) });
  await c.residente.ocioso();
  c.falar("d1", { 1: pcm(3000) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), ["aumenta meu retorno"]);
});

test("PALAVRA-CONTINUACAO: a parte com a palavra fecha o pedido anterior e segue a regra normal", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: Buffer.concat([dito(1000), parte(2000), parte(CINCO), parte(6000, 3000), parte(6100)]) });
  await c.fechar("d1");
  assert.deepEqual(textos(c), ["aumenta meu retorno", "abaixa o violão", "Aumentar o volume do meu auxiliar"]);
  assert.equal(c.residente.contadores().palavra_sem_pedido, 0);
});

test("PALAVRA-CONTINUACAO: som curto e sem fala não prolongam o prazo", async (t) => {
  // Um som curto e um sem fala entendida, ambos começados no prazo.
  for (const ruido of [parte(PEDIDO, 900, 100), parte(7000, 900)]) {
    // O ruído começa no prazo; a fala depois dele já está fora, contada do fim do pedido.
    const c = await escutando(t);
    c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000), ruido, dito(6100, 200)]) });
    await c.fechar("d1");
    assert.deepEqual(textos(c), ["Aumentar o volume."]);
  }
  const c = await escutando(t);
  // O ruído não impede a fala que ainda começa no prazo, a 1,5 s do fim do pedido.
  c.falar("d1", { 1: Buffer.concat([
    dito(CINCO), pcm(200), pcm(400, 6000), pcm(700), pcm(100, PEDIDO), pcm(700), pcm(400, 6100), pcm(800),
  ]) });
  await c.fechar("d1");
  assert.deepEqual([textos(c), c.residente.contadores().trecho_curto], [["Aumentar o volume do meu auxiliar"], 1]);
});

test("PALAVRA-CONTINUACAO: a primeira parte perdida encerra a espera, e o fim da frase não vira pedido", async (t) => {
  const avisos = [];
  const c = await escutando(t, { portas: { aoDescarte: (motivo) => avisos.push(motivo) } });
  for (let vez = 1; vez <= 2; vez += 1) {
    c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(8000), parte(6100)]) });
    await c.fechar("d1");
    const contadores = c.residente.contadores();
    assert.deepEqual([textos(c), contadores.falha_transcricao, contadores.pedido_incompleto, contadores.sem_palavra],
      [[], vez, vez, vez]);
  }
  // A perda do pedido é avisada todas as vezes; os outros descartes, só na primeira.
  assert.deepEqual(avisos.toSorted(), ["falha_transcricao", "pedido_incompleto", "pedido_incompleto", "sem_palavra"].toSorted());
  // Depois da perda, a palavra vale de novo.
  c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6100)]) });
  await c.fechar("d1");
  assert.equal(textos(c).length, 1);
});

test("PALAVRA-CONTINUACAO: a falha de uma parte descarta o pedido inteiro sem chamar o intérprete", async (t) => {
  const falha = await escutando(t);
  falha.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000), parte(8000)]) });
  await falha.fechar("d1");
  const contadores = falha.residente.contadores();
  assert.deepEqual([textos(falha), falha.estado.historico, contadores.falha_transcricao, contadores.pedido_incompleto, contadores.pedidos],
    [[], [], 1, 1, 0]);
  // Fila cheia: a perda é conhecida antes de a primeira parte ser transcrita.
  const cheia = transcricaoPresa();
  const c = await escutando(t, { ajustes: { maximoNaFila: 1 }, portas: { transcrever: cheia.transcrever } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), parte(6100), parte(6200), pcm(3000)]) });
  cheia.liberar();
  await c.residente.ocioso();
  assert.deepEqual([textos(c), c.residente.contadores().fila_cheia, c.residente.contadores().pedido_incompleto], [[], 1, 1]);
  const lenta = transcricaoPresa();
  const d = await escutando(t, { portas: { transcrever: lenta.transcrever } });
  d.falar("d1", { 1: Buffer.concat([dito(1000), parte(6100), pcm(3000)]) });
  d.estado.relogio = 1001;
  lenta.liberar();
  await d.residente.ocioso();
  assert.deepEqual([textos(d), d.residente.contadores().espera_excedida, d.residente.contadores().pedido_incompleto], [[], 1, 1]);
});

test("PALAVRA-CONTINUACAO: o pedido em partes pode passar de 15 s", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000, 1200, 7000), parte(6100, 1200, 9000)]) });
  await c.fechar("d1");
  assert.deepEqual(textos(c), ["Aumentar o volume do meu auxiliar"]);
  assert.equal(c.estado.executados.length, 1);
});

test("PALAVRA-CONTINUACAO: fala contínua longa é transcrita em blocos e vira um único pedido", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: Buffer.concat([pcm(300), pcm(14_700, 1000), pcm(15_000, 6100)]) });
  await c.residente.ocioso();
  assert.deepEqual(c.estado.transcricoes, [FRASES[1000], FRASES[6100]]);
  assert.deepEqual(textos(c), []);
  c.falar("d1", { 1: pcm(800) });
  await c.fechar("d1");
  assert.deepEqual(textos(c), ["aumenta meu retorno do meu auxiliar"]);
  assert.equal(c.estado.executados.length, 1);
  assert.equal(c.estado.historico.length, 1);
  assert.equal(c.estado.transcricoes.length, 2);
});

test("PALAVRA-CONTINUACAO: o fim entre blocos só fecha o pedido depois do silêncio", async (t) => {
  const c = await escutando(t, {
    ajustes: { encerramento: "explicito" },
    portas: {
      async transcrever({ pcm: audio }) {
        const texto = amplitudeDe(audio) === 1000 ? "mesa de som, aumenta meu retorno. Fim do" : "pedido.";
        return { estado: "transcrito", texto };
      },
    },
  });
  c.falar("d1", { 1: Buffer.concat([pcm(300), pcm(14_700, 1000), pcm(15_000, 6100)]) });
  await c.residente.ocioso();
  assert.deepEqual([textos(c), c.estado.executados, c.estado.historico], [[], [], []]);
  c.falar("d1", { 1: pcm(700) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), ["aumenta meu retorno"]);
  assert.deepEqual(c.estado.executados, [["bia", "aumenta meu retorno"]]);
  assert.equal(c.estado.historico.length, 1);
});

test("PALAVRA-CONTINUACAO: falha de um bloco descarta a fala inteira sem enviar o restante", async (t) => {
  for (const amplitude of [8000, 7000]) {
    const c = await escutando(t);
    c.falar("d1", { 1: Buffer.concat([
      dito(CINCO), parte(6000), pcm(200), pcm(14_700, 6100), pcm(15_000, amplitude), pcm(1000, 2000), pcm(800),
    ]) });
    await c.fechar("d1");
    assert.deepEqual([textos(c), c.estado.executados, c.estado.historico], [[], [], []]);
    assert.equal(c.residente.contadores().pedido_incompleto, 1);
    assert.ok(!c.estado.transcricoes.includes(FRASES[2000]));
    c.falar("d1", { 1: dito(2000) });
    await c.fechar("d1");
    assert.deepEqual(textos(c), ["abaixa o violão"]);
  }
  const lenta = transcricaoPresa();
  const cheia = await escutando(t, { ajustes: { maximoNaFila: 1 }, portas: { transcrever: lenta.transcrever } });
  cheia.falar("d1", { 1: Buffer.concat([pcm(300), pcm(14_700, 1000), pcm(15_000, 6100), pcm(1000, 2000), pcm(3000)]) });
  lenta.liberar();
  await cheia.residente.ocioso();
  assert.equal(cheia.residente.contadores().fila_cheia, 1);
  assert.deepEqual([textos(cheia), cheia.estado.executados], [[], []]);

  const trocada = await escutando(t);
  trocada.falar("d1", { 1: Buffer.concat([pcm(300), pcm(14_700, 1000)]) });
  await trocada.residente.ocioso();
  trocada.estado.evento = "ensaio";
  trocada.falar("d1", { 1: Buffer.concat([pcm(1000, 2000), pcm(800)]) });
  await trocada.fechar("d1");
  assert.deepEqual([textos(trocada), trocada.estado.executados, trocada.estado.historico], [[], [], []]);
  assert.equal(trocada.residente.contadores().invalidado, 1);
});

test("PALAVRA-CONTINUACAO: o fim dividido por pausas só conclui o pedido da mesma via", async (t) => {
  const c = await escutando(t, { ajustes: { encerramento: "explicito" } });
  c.falar("d1", { 1: dito(6600) });
  await c.residente.ocioso();
  assert.deepEqual([textos(c), c.estado.executados, c.estado.historico], [[], [], []]);
  c.falar("d1", { 1: parte(6700, 9000), 2: dito(6800) });
  await c.residente.ocioso();
  assert.deepEqual([textos(c), c.estado.executados, c.estado.historico], [[], [], []]);
  c.falar("d1", { 1: parte(6800, 6000) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), ["cadastrar João"]);
  assert.deepEqual(c.estado.executados, [["bia", "cadastrar João"]]);
  assert.equal(c.estado.historico.length, 1);
});

test("PALAVRA-CONTINUACAO: o fim sem conteúdo ou com nova palavra de aviso não executa a montagem antiga", async (t) => {
  const c = await escutando(t, { ajustes: { encerramento: "explicito" } });
  c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6300), dito(6600), dito(CINCO), parte(6700), parte(6800)]) });
  await c.residente.ocioso();
  assert.deepEqual([textos(c), c.estado.executados, c.estado.historico], [[], [], []]);
  assert.equal(c.residente.contadores().pedido_incompleto, 2);
});

test("LIMITES-VOZ: o pedido com palavra de fim cai pelo silêncio ou pela duração, sem enviar nada", async (t) => {
  const ajustes = { encerramento: "explicito", silencioMaximoMs: 5000, duracaoMaximaMs: 20_000 };
  const avisos = [];
  const calado = await escutando(t, { ajustes, portas: { aoDescarte: (motivo) => avisos.push(motivo) } });
  for (let vez = 1; vez <= 2; vez += 1) {
    calado.falar("d1", { 1: Buffer.concat([dito(6600), pcm(6000)]) });
    await calado.residente.ocioso();
    assert.equal(calado.residente.contadores().pedido_sem_fim, vez);
  }
  assert.deepEqual(avisos, ["pedido_sem_fim", "pedido_sem_fim"]);
  calado.falar("d1", { 1: parte(6400) });
  await calado.residente.ocioso();
  assert.deepEqual([textos(calado), calado.estado.executados], [[], []]);

  const longo = await escutando(t, { ajustes });
  for (let i = 0; i < 8; i += 1) {
    longo.falar("d1", { 1: i ? parte(6100, 3000) : dito(CINCO) });
    await longo.residente.ocioso();
  }
  assert.equal(longo.residente.contadores().pedido_longo, 1);
  longo.falar("d1", { 1: parte(6400) });
  await longo.residente.ocioso();
  assert.deepEqual([textos(longo), longo.estado.executados], [[], []]);

  const noPrazo = await escutando(t, { ajustes });
  noPrazo.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000, 3000), parte(6400, 3000)]) });
  await noPrazo.residente.ocioso();
  assert.equal(textos(noPrazo).length, 1);
});

test("LIMITES-VOZ: a duração conta da palavra de aviso e a fala começada no limite tem 10 s para terminar", async (t) => {
  const ajustes = { encerramento: "explicito", silencioMaximoMs: 5000, duracaoMaximaMs: 20_000 };
  // A palavra sozinha começa em 200 ms; o limite cai em 20,2 s e a última fala começa em 18,7 s ou, no último caso, em 20,9 s.
  for (const [pausa, ms, enviados, longos] of [[1100, 3000, 1, 0], [1100, 13_000, 0, 1], [3300, 3000, 0, 1]]) {
    const avisos = [];
    const c = await escutando(t, { ajustes, portas: { aoDescarte: (motivo) => avisos.push(motivo) } });
    for (const audio of [dito(CINCO), ...Array.from({ length: 5 }, () => parte(6000, 1200, 2200)), parte(6400, pausa, ms)]) {
      c.falar("d1", { 1: audio });
      await c.residente.ocioso();
    }
    assert.deepEqual([textos(c).length, c.residente.contadores().pedido_longo], [enviados, longos], `${pausa}/${ms}`);
    assert.deepEqual(avisos.filter((motivo) => motivo === "pedido_longo").length, longos);
  }
  const sozinha = await escutando(t, { ajustes });
  sozinha.falar("d1", { 1: Buffer.concat([dito(CINCO), pcm(6000)]) });
  await sozinha.residente.ocioso();
  assert.equal(sozinha.residente.contadores().palavra_sem_pedido, 1);
});

test("LIMITES-VOZ: o atraso conta a espera na fila, do fim da última fala, e recomeça na resposta do canal", async (t) => {
  for (const [atrasoDaTranscricao, entreAsFalas, executou] of [[1100, 0, 0], [0, 1100, 1]]) {
    const c = await escutando(t, { ajustes: { atrasoMaximoMs: 1000 }, portas: {
      async transcrever({ pcm: audio }) {
        c.estado.relogio += atrasoDaTranscricao;
        return { estado: "transcrito", texto: FRASES[amplitudeDe(audio)] };
      },
    } });
    c.falar("d1", { 1: dito(1000) });
    await c.residente.ocioso();
    c.estado.relogio += entreAsFalas;
    c.falar("d1", { 1: dito(6100) });
    await c.fechar("d1");
    assert.equal(c.estado.executados.length, executou, `${atrasoDaTranscricao}/${entreAsFalas}`);
  }
  const c = await comPergunta(t, {}, { atrasoMaximoMs: 1000 });
  c.estado.relogio += 5000;
  c.pergunta.responder(1);
  await c.ate(() => c.estado.historico.length === 1);
  assert.deepEqual(c.desfechos(), [["aplicado_simulado", undefined]]);
});

test("LIMITES-VOZ: a dúvida que chega atrasada mantém o próprio desfecho", async (t) => {
  const c = await escutando(t, { ajustes: { atrasoMaximoMs: 1000 }, portas: {
    async interpretar() { c.estado.relogio += 1100; return { estado: "duvida", motivo: "sem_valor", perecivel: true }; },
  } });
  c.falar("d1", { 1: dito(1000) });
  await c.fechar("d1");
  assert.equal(c.estado.eventos.find(({ tipo }) => tipo === "pedido").estado, "duvida");
});

test("LIMITES-VOZ: o pedido de som atrasado não executa e o de cadastro segue depois de interpretado", async (t) => {
  for (const [antes, durante, perecivel, chamou, executou] of [
    [0, 1000, true, 1, 1], [1100, 0, true, 0, 0], [0, 1100, true, 1, 0], [0, 1100, false, 1, 1], [1100, 0, false, 0, 0],
  ]) {
    let chamadas = 0;
    const c = await escutando(t, { ajustes: { atrasoMaximoMs: 1000 }, portas: {
      abrirHistorico: async () => { c.estado.relogio += antes; return () => {}; },
      async interpretar({ pessoa, texto }) {
        chamadas += 1;
        c.estado.relogio += durante;
        return { estado: "comando", perecivel, comando: { pessoa, texto } };
      },
    } });
    c.falar("d1", { 1: dito(1000) });
    await c.fechar("d1");
    const { estado, motivo } = c.estado.eventos.find(({ tipo }) => tipo === "pedido");
    assert.deepEqual([chamadas, c.estado.executados.length, estado, motivo],
      [chamou, executou, executou ? "aplicado_simulado" : "recusado", executou ? undefined : "pedido_atrasado"]);
  }
});

test("PALAVRA-CONTINUACAO: encerramento explícito admite pausas livres e exige fim do pedido", async (t) => {
  const c = await escutando(t, { ajustes: { encerramento: "explicito" } });
  c.falar("d1", { 1: dito(CINCO) });
  await c.residente.ocioso();
  c.falar("d1", { 1: parte(6000, 12_000) });
  await c.residente.ocioso();
  c.falar("d1", { 1: parte(6100, 18_000), 2: dito(6300) });
  await c.fechar("d1");
  assert.deepEqual(textos(c), []);
  c.falar("d1", { 1: parte(6400, 10_000) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), [EM_PARTES]);
  c.falar("d1", { 1: Buffer.concat([dito(1000), parte(2000), parte(6300)]) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), [EM_PARTES, "abaixa o violão"]);
  assert.equal(c.residente.contadores().pedido_incompleto, 1);
  c.estado.palavraFim = "finalizar agora";
  c.falar("d1", { 1: Buffer.concat([dito(1000), parte(6500)]) });
  await c.residente.ocioso();
  assert.deepEqual(textos(c), [EM_PARTES, "abaixa o violão", "aumenta meu retorno"]);
  c.falar("d1", { 1: dito(1000) });
  await c.residente.ocioso();
  c.estado.palavraFim = "fim do pedido";
  c.falar("d1", { 1: dito(6300) });
  await c.residente.ocioso();
  assert.equal(c.residente.contadores().invalidado, 1);
  assert.equal(c.estado.executados.length, 3);
});

test("PALAVRA-CONTINUACAO: troca de origem ou de conexão entre as partes cancela o pedido", async (t) => {
  let conectado = true;
  const c = await escutando(t, { portas: { conferirConexao: () => conectado } });
  const trocas = [
    [() => { c.estado.evento = "ensaio"; }, () => { c.estado.evento = "culto"; }],
    [() => { c.estado.palavra = "atenção equipe"; }, () => { c.estado.palavra = "mesa de som"; }],
    [() => { c.estado.vinculos[0].canalMesa = 9; }, () => { delete c.estado.vinculos[0].canalMesa; }],
    [() => { conectado = false; }, () => { conectado = true; }],
  ];
  for (const [trocar, desfazer] of trocas) {
    c.falar("d1", { 1: dito(1000) });
    await c.residente.ocioso();
    trocar();
    c.falar("d1", { 1: parte(6100) });
    await c.residente.ocioso();
    desfazer();
    await c.fechar("d1");
  }
  // Troca desfeita antes de a segunda parte terminar: ela se perde, e o pedido junto.
  c.falar("d1", { 1: dito(1000) });
  await c.residente.ocioso();
  c.estado.evento = "ensaio";
  c.falar("d1", { 1: pcm(400, 6100) });
  c.estado.evento = "culto";
  c.falar("d1", { 1: pcm(800) });
  await c.fechar("d1");
  // Troca depois da última parte, antes de o pedido fechar.
  c.falar("d1", { 1: dito(1000) });
  await c.residente.ocioso();
  c.estado.evento = "ensaio";
  await c.fechar("d1");
  assert.deepEqual([c.estado.interpretados, c.estado.historico], [[], []]);
  assert.ok(c.residente.contadores().invalidado >= 6);
});

test("PALAVRA-CONTINUACAO: queda da via e encerramento descartam a montagem sem enviar", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: dito(1000) });
  await c.residente.ocioso();
  c.derrubar("d1");
  await esperar(5);
  await c.residente.ocioso();
  c.falar("d2", { 1: dito(1000) });
  await c.residente.ocioso();
  await c.residente.encerrar();
  assert.deepEqual([textos(c), c.estado.historico, c.residente.contadores().pedidos], [[], [], 0]);
});

test("PALAVRA-CONTINUACAO: a transcrição lenta não perde a continuação", async (t) => {
  const lenta = transcricaoPresa();
  const c = await escutando(t, { portas: { transcrever: lenta.transcrever } });
  c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000), parte(6100), parte(6200), pcm(5000)]) });
  lenta.liberar();
  await c.residente.ocioso();
  assert.deepEqual(textos(c), [EM_PARTES]);
});

test("PALAVRA-CONTINUACAO: a montagem de uma via não bloqueia a outra e o intérprete é chamado em série", async (t) => {
  const c = await escutando(t);
  c.falar("d1", {
    1: Buffer.concat([dito(CINCO), parte(6000), parte(6100), parte(6200)]), 2: dito(2000),
  });
  await c.fechar("d1");
  assert.deepEqual(c.estado.interpretados, [["caio", "abaixa o violão"], ["bia", EM_PARTES]]);
  assert.equal(c.estado.maximoSimultaneo, 1);
});

test("PALAVRA-CONTINUACAO: o teste do microfone marca as partes e mostra o pedido completo uma vez", async (t) => {
  const trechos = [];
  const c = await escutando(t, { portas: { aoTrecho: (trecho) => trechos.push(trecho) } });
  c.falar("d1", { 1: Buffer.concat([dito(CINCO), parte(6000), parte(6100), parte(6200)]) });
  await c.fechar("d1");
  assert.deepEqual(trechos.map(({ transcrito, pedido, continuacao, completo }) => [transcrito, pedido, continuacao, completo]), [
    ["mesa de som", undefined, undefined, undefined],
    ["Aumentar o volume.", "Aumentar o volume.", undefined, undefined],
    ["do meu auxiliar", undefined, true, undefined], ["do microfone verde", undefined, true, undefined],
    [undefined, undefined, undefined, EM_PARTES],
  ]);
  assert.deepEqual([c.residente.contadores().pedidos, textos(c), c.estado.historico], [1, [], []]);
});

test("COMANDO-VOZ-REGISTRO: o pedido em partes soma as falas, e a escuta encerrada guarda uma só linha de contagem", async (t) => {
  const c = await escutando(t);
  c.falar("d1", { 1: dito(1000) });
  c.falar("d1", { 1: dito(6100) });
  await c.fechar("d1");
  assert.equal(c.estado.comandos.length, 1);
  const [{ tempos_ms: tempos, pessoa_id: pessoa, tipo_pedido: tipo }] = c.estado.comandos;
  const umaParte = await escutando(t);
  umaParte.falar("d1", { 1: dito(1000) });
  await umaParte.fechar("d1");
  assert.ok(tempos.fala > umaParte.estado.comandos[0].tempos_ms.fala, JSON.stringify(tempos));
  assert.deepEqual([pessoa, tipo], ["bia", "indefinido"]);
  await c.residente.encerrar();
  await c.residente.encerrar();
  assert.deepEqual(c.estado.comandos.map((linha) => linha.tipo), ["comando_voz", "sessao_voz"]);
  assert.deepEqual([c.estado.comandos[1].vias, c.estado.comandos[1].contadores.pedidos], [[1, 2], 1]);
});

test("COMANDO-VOZ-FALHA: a linha que não grava avisa, mantém o resultado e não repete a execução", async (t) => {
  const historico = [];
  const c = await escutando(t, { portas: { abrirHistorico: async () => (dados) => {
    if (dados.tipo) throw new Error("disco cheio");
    historico.push(dados);
  } } });
  c.falar("d1", { 1: dito(1000) });
  await c.fechar("d1");
  const pedido = c.estado.eventos.find(({ tipo }) => tipo === "pedido");
  assert.deepEqual([pedido.estado, pedido.registro, c.estado.executados.length, historico.length],
    ["aplicado_simulado", "falha_registro", 1, 1]);
  assert.equal((await c.residente.encerrar()).estado, "encerrado");
});

test("COMANDO-VOZ-FALHA: gravação presa não esconde o pedido executado nem impede encerrar", async (t) => {
  const c = await escutando(t, { ajustes: { prazoRegistroMs: 30 }, portas: { abrirHistorico: async () => (dados) => (
    dados.tipo ? new Promise(() => {}) : undefined) } });
  c.falar("d1", { 1: dito(1000) });
  await c.fechar("d1");
  const pedido = c.estado.eventos.find(({ tipo }) => tipo === "pedido");
  assert.deepEqual([pedido.estado, pedido.registro, c.estado.executados.length], ["aplicado_simulado", "falha_registro", 1]);
  assert.equal((await c.residente.encerrar()).estado, "encerrado");
});

test("COMANDO-VOZ-FALHA: disco preso no desfecho ou na fila do histórico não esconde o pedido nem impede encerrar", async (t) => {
  const executadoSemRegistro = ["aplicado_simulado", "falha_registro"];
  const desfecho = await escutando(t, { ajustes: { prazoRegistroMs: 30 }, portas: { abrirHistorico: async () => () => new Promise(() => {}) } });
  desfecho.falar("d1", { 1: dito(1000) });
  await desfecho.fechar("d1");
  const publicados = (c) => c.estado.eventos.filter(({ tipo }) => tipo === "pedido").map(({ estado, registro, motivo }) => [estado, registro ?? motivo]);
  assert.deepEqual(publicados(desfecho), [executadoSemRegistro]);
  assert.equal((await desfecho.residente.encerrar()).estado, "encerrado");

  // A fila serial do arquivo: a linha presa segura quem vem depois, inclusive a abertura.
  let filaDoArquivo = Promise.resolve();
  const naFila = (trabalho) => (filaDoArquivo = filaDoArquivo.then(trabalho));
  const presa = await escutando(t, { ajustes: { prazoRegistroMs: 30 }, portas: { abrirHistorico: async () => {
    await naFila(() => {});
    return (dados) => naFila(() => (dados.tipo ? new Promise(() => {}) : undefined));
  } } });
  for (let vez = 0; vez < 2; vez += 1) {
    presa.falar("d1", { 1: dito(1000) });
    await presa.fechar("d1");
  }
  assert.deepEqual(publicados(presa), [executadoSemRegistro, ["recusado", "registro_indisponivel"]]);
  assert.equal(presa.estado.executados.length, 1);
  assert.equal((await presa.residente.encerrar()).estado, "encerrado");
});

const ALVOS = { trecho: "voz", dito: "Voz", opcoes: [{ id: "canal-5", rotulo: "Voz guia" }, { id: "canal-6", rotulo: "Voz apoio" }] };

/** Escuta em que "aumenta meu retorno" só tem o canal em dúvida; a pergunta fica aberta até o teste responder. */
async function comPergunta(t, portas, ajustes) {
  const perguntas = [];
  const chamadas = [];
  const executados = [];
  const c = await escutando(t, { ajustes, portas: {
    perguntarAlvo(evento, { sinal }) {
      const { promise, resolve, reject } = Promise.withResolvers();
      perguntas.push({ evento, sinal, responder: resolve, falhar: reject });
      return promise;
    },
    async interpretar({ pessoa, texto, perguntarAlvo, alvoEscolhido }) {
      chamadas.push({ texto, perguntarAlvo, alvoEscolhido });
      return texto === "aumenta meu retorno" && !alvoEscolhido
        ? { estado: "duvida", motivo: "alvo_indefinido", alvos: ALVOS }
        : { estado: "comando", comando: { pessoa, texto, canal: alvoEscolhido?.id } };
    },
    async executar(comando) {
      executados.push(comando);
      return { estado: "aplicado_simulado" };
    },
    ...portas,
  } });
  const ate = async (condicao) => {
    for (let i = 0; i < 500 && !condicao(); i += 1) await esperar(2);
    assert.ok(condicao(), "condição não alcançada");
  };
  const desfechos = () => c.estado.historico.map(({ resultado, motivo }) => [resultado, motivo]);
  /** Um tempo para qualquer efeito indevido aparecer. */
  const assentar = async () => { await esperar(20); await c.residente.ocioso(); };
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await c.residente.ocioso();
  await ate(() => perguntas.length === 1);
  return { ...c, perguntas, chamadas, executados, ate, desfechos, assentar, pergunta: perguntas[0] };
}
const DUVIDA = ["duvida", "alvo_indefinido"];

test("VOZ-RESPONDE-DUVIDA: a resposta refaz o pedido com o canal escolhido, uma vez e com um só desfecho", async (t) => {
  const c = await comPergunta(t);
  assert.deepEqual({ ...c.pergunta.evento, pedido_id: undefined }, { tipo: "canal_perguntado", pessoa: "bia", via: 1,
    pedido_id: undefined, dito: "Voz", opcoes: [{ numero: 1, rotulo: "Voz guia" }, { numero: 2, rotulo: "Voz apoio" }] });
  assert.deepEqual([c.estado.historico, c.executados], [[], []]);
  c.pergunta.responder(2);
  c.pergunta.responder(1);
  await c.ate(() => c.estado.historico.length === 1);
  await c.assentar();
  assert.deepEqual(c.chamadas, [
    { texto: "aumenta meu retorno", perguntarAlvo: true, alvoEscolhido: undefined },
    { texto: "aumenta meu retorno", perguntarAlvo: undefined, alvoEscolhido: { id: "canal-6", trecho: "voz" } },
  ]);
  assert.deepEqual(c.executados, [{ pessoa: "bia", texto: "aumenta meu retorno", canal: "canal-6" }]);
  assert.deepEqual(c.desfechos(), [["aplicado_simulado", undefined]]);
  assert.equal(c.estado.comandos.length, 1);
  assert.equal(c.estado.eventos.filter(({ tipo }) => tipo === "pedido").length, 1);
  assert.doesNotMatch(JSON.stringify([c.estado.historico, c.estado.comandos]), /voz guia|voz apoio|aumenta/i);
});

test("VOZ-RESPONDE-DUVIDA: resposta inválida, ausente ou com falha termina em dúvida, sem efeito", async (t) => {
  for (const responder of [(p) => p.responder(3), (p) => p.responder(0), (p) => p.responder("1"),
    (p) => p.responder(), (p) => p.falhar(new Error("teclado"))]) {
    const c = await comPergunta(t);
    responder(c.pergunta);
    await c.ate(() => c.estado.historico.length === 1);
    await c.assentar();
    assert.deepEqual([c.chamadas.length, c.executados, c.desfechos()], [1, [], [DUVIDA]]);
  }
});

test("VOZ-RESPONDE-DUVIDA: o prazo vencido encerra a pergunta e a resposta tardia não vale", async (t) => {
  const c = await comPergunta(t);
  c.falar("d1", { 1: pcm(19_000) });
  await c.assentar();
  assert.equal(c.pergunta.sinal.aborted, false);
  c.falar("d1", { 1: pcm(1_500) });
  await c.assentar();
  assert.equal(c.pergunta.sinal.aborted, true);
  c.pergunta.responder(1);
  await c.ate(() => c.estado.historico.length === 1);
  await c.assentar();
  assert.deepEqual([c.chamadas.length, c.executados, c.desfechos()], [1, [], [DUVIDA]]);
});

test("VOZ-RESPONDE-DUVIDA: um novo pedido, de qualquer via, encerra a pergunta e segue normalmente", async (t) => {
  for (const [via, pessoa] of [[1, "bia"], [2, "caio"]]) {
    const c = await comPergunta(t);
    c.falar("d1", { [via]: Buffer.concat([dito(2000), pcm(900)]) });
    await c.ate(() => c.executados.length === 1);
    c.pergunta.responder(1);
    await c.assentar();
    assert.equal(c.pergunta.sinal.aborted, true);
    assert.deepEqual(c.executados, [{ pessoa, texto: "abaixa o violão", canal: undefined }]);
    assert.deepEqual(c.desfechos(), [DUVIDA, ["aplicado_simulado", undefined]]);
  }
});

test("VOZ-RESPONDE-DUVIDA: troca de pessoa ou de conexão entre a pergunta e a resposta recusa sem interpretar", async (t) => {
  let conectada = true;
  for (const [mudar, motivo] of [
    [(c) => { c.estado.vinculos[0].pessoaAtiva = false; }, "origem_alterada"],
    [() => { conectada = false; }, "conexao_alterada"],
  ]) {
    for (const responde of [true, false]) {
      conectada = true;
      const c = await comPergunta(t, { conferirConexao: () => conectada });
      mudar(c);
      if (responde) c.pergunta.responder(1);
      else c.falar("d1", { 1: pcm(200) });
      await c.ate(() => c.estado.historico.length === 1);
      await c.assentar();
      assert.equal(c.pergunta.sinal.aborted, true);
      assert.deepEqual([c.chamadas.length, c.executados, c.desfechos()],
        [1, [], [responde ? ["recusado", motivo] : DUVIDA]]);
    }
  }
});

test("VOZ-RESPONDE-DUVIDA: queda da entrada ou encerramento da escuta gravam a dúvida uma vez, sem efeito", async (t) => {
  for (const encerrar of [(c) => c.derrubar("d1"), (c) => c.residente.encerrar()]) {
    const c = await comPergunta(t);
    await encerrar(c);
    await c.ate(() => c.estado.historico.length === 1);
    c.pergunta.responder(1);
    await c.assentar();
    assert.equal(c.pergunta.sinal.aborted, true);
    assert.deepEqual([c.chamadas.length, c.executados, c.desfechos()], [1, [], [DUVIDA]]);
    assert.equal(c.residente.contadores().pedidos, 1);
  }
});

test("VOZ-RESPONDE-DUVIDA: a pergunta aberta não segura a transcrição das vias", async (t) => {
  const c = await comPergunta(t);
  c.falar("d1", { 2: dito(3000) });
  await c.residente.ocioso();
  assert.ok(c.estado.transcricoes.includes("o violão está alto demais"));
  assert.equal(c.pergunta.sinal.aborted, false);
  c.pergunta.responder(1);
  await c.ate(() => c.executados.length === 1);
  assert.equal(c.executados[0].canal, "canal-5");
});

test("VOZ-RESPONDE-DUVIDA: sem a porta da pergunta o pedido termina em dúvida comum", async (t) => {
  const pedidos = [];
  const c = await escutando(t, { portas: { async interpretar(pedido) {
    pedidos.push(pedido);
    return { estado: "duvida", motivo: "alvo_indefinido", alvos: ALVOS };
  } } });
  c.falar("d1", { 1: Buffer.concat([dito(1000), pcm(900)]) });
  await c.residente.ocioso();
  assert.equal(pedidos.length, 1);
  assert.equal(Object.hasOwn(pedidos[0], "perguntarAlvo"), false);
  assert.deepEqual(c.estado.historico.map(({ resultado, motivo }) => [resultado, motivo]), [DUVIDA]);
});

test("GRAVACAO-CONSENTIMENTO: a fala perdida de quem assumiu o microfone não entra no pedido da pessoa anterior", async (t) => {
  const origem = { microfone: "mic", via: 1, situacao: "disponivel", pessoa: "bia" };
  const guardados = [];
  const c = await escutando(t, { portas: {
    vinculos: { consultar: () => ({ vinculos: [], evento: "culto", revisoes: [1], origens: [{ ...origem }],
      entradaUsbMesa: { mesa: "ui", dispositivo: "Interface", api: "ASIO" } }) },
    gravador: { iniciar: async () => ({ estado: "pronto" }), comecar() {}, bloco() {}, cair() {}, encerrar: async () => {},
      guardaFala: () => true, pedido: (dados) => { guardados.push(dados); } },
  } });
  c.falar("d1", { 1: dito(5000) });
  await c.residente.ocioso();
  origem.pessoa = "caio";
  c.falar("d1", { 1: Buffer.concat([dito(8000), pcm(6000)]) });
  await c.residente.ocioso();
  assert.deepEqual(guardados.map(({ pessoa, partes }) => [pessoa, partes.map(({ pcm: audio }) => amplitudeDe(audio))]), [["bia", [5000]]]);
});
